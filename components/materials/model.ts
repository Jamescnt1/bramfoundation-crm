import {liveFms} from "../../lib/features/job-sales";
import type {Book} from "../estimating/book";

export type Jobs=Record<string,{name:string;book:Book}>;
export type Need={key:string;job:string;name:string;doc:string;sku:string;unit:string;description:string;required:number};
type Order={id:string;key:string;sku:string;vendor:string;quantity:number;reference?:string;eta?:string;receipts:{ref:string;quantity:number}[]};
export type Stock={reserved:Record<string,number>;orders:Order[]};
export const initial:Stock={reserved:{},orders:[]};
// Practice stock in thousandths of each catalog unit.
export const opening:Record<string,number>={"LVP-401":250000,"TRM-401":6000,"ADH-004":1000};
export function needs(jobs:Jobs){
  const result:Need[]=[];
  for(const [job,{book,name}] of Object.entries(jobs)){
    for(const doc of book.docs){
      if(doc.status!=="Approved"||doc.credit||!["SO","CO"].includes(doc.kind))continue;
      for(const line of doc.lines){
        if(line.kind!=="Material"||book.docs.some(d=>d.credit&&d.source===doc.id&&d.lines.some(l=>l.id===line.id)))continue;
        result.push({key:JSON.stringify([job,doc.id,line.id]),job,name,doc:doc.id,sku:line.sku??"",unit:line.unit,
          description:line.description,required:Math.round(Number(line.quantity)*1000)});
      }
    }
  }
  return result;
}
export function received(order:Order){return order.receipts.reduce((n,r)=>n+r.quantity,0)}
export function balance(stock:Stock,all:Need[],sku:string){
  const physical=(liveFms?0:(opening[sku]??0))+stock.orders.filter(o=>o.sku===sku).reduce((n,o)=>n+received(o),0);
  const held=all.filter(n=>n.sku===sku).reduce((n,r)=>n+(stock.reserved[r.key]??0),0);
  return {physical,held,free:physical-held};
}
export function coverage(stock:Stock,all:Need[],need:Need){
  const held=stock.reserved[need.key]??0;
  const incoming=stock.orders.filter(o=>o.key===need.key).reduce((n,o)=>n+o.quantity-received(o),0);
  const gap=need.required-held-incoming;
  const allocate=Math.min(gap,balance(stock,all,need.sku).free);
  return {held,incoming,allocate,gap};
}
export type Action=
  |{type:"reserve";key:string;quantity:number}
  |{type:"order";key:string;quantity:number;vendor:string}
  |{type:"confirm";id:string;reference:string;eta:string}
  |{type:"receive";id:string;quantity:number;ref:string};
export function apply(stock:Stock,all:Need[],a:Action):Stock{
  const valid=(n:number)=>Number.isSafeInteger(n)&&n>0;
  if(a.type==="reserve"||a.type==="order"){
    const n=all.find(n=>n.key===a.key);
    if(!n?.sku||!valid(a.quantity))throw Error("Select a catalog material and a positive quantity.");
    const {gap,allocate,held}=coverage(stock,all,n);
    if(a.type==="reserve"){
      if(a.quantity>allocate)throw Error("Insufficient available stock.");
      return {...stock,reserved:{...stock.reserved,[n.key]:held+a.quantity}};
    }
    if(!a.vendor.trim()||a.quantity>gap)throw Error("Check the vendor and outstanding quantity.");
    return {...stock,orders:[...stock.orders,{id:"PO-"+(stock.orders.length+1),key:n.key,sku:n.sku,quantity:a.quantity,vendor:a.vendor.trim(),receipts:[]}]};
  }
  const o=stock.orders.find(o=>o.id===a.id);
  if(!o||!all.some(n=>n.key===o.key))throw Error("Scope removed. Review this order before continuing.");
  let updated:Order;
  let reserved=stock.reserved;
  if(a.type==="confirm"){
    if(o.reference||!a.reference.trim()||!a.eta)throw Error("Check vendor confirmation and ETA.");
    updated={...o,reference:a.reference.trim(),eta:a.eta};
  }else{
    const ref=a.ref.trim().toUpperCase();
    if(!o.reference||!ref||!valid(a.quantity)||a.quantity>o.quantity-received(o))throw Error("Check confirmation, receipt ID and quantity outstanding.");
    if(o.receipts.some(r=>r.ref===ref))throw Error("Receipt already recorded for this PO.");
    updated={...o,receipts:[...o.receipts,{ref,quantity:a.quantity}]};
    reserved={...reserved,[o.key]:(reserved[o.key]??0)+a.quantity};
  }
  return {reserved,orders:stock.orders.map(x=>x===o?updated:x)};
}
