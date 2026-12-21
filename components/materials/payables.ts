import {received,type Stock,type Jobs} from "./model";
import {calculate} from "../estimating/estimate";
export type BillLine={po:string;quantity:number;amount:number};
export type Bill={id:string;vendor:string;invoice:string;date:string;due:string;lines:BillLine[];freight:number;tax:number;reason:string};
export const methods=["Check","Debit card","Credit card","ACH","Other"] as const;
export type Payment={id:string;bill:string;date:string;account:string;method:typeof methods[number];reference:string;amount:number};
export type AP={accounts:string[];bills:Bill[];payments:Payment[]};
export const emptyAP:AP={accounts:[],bills:[],payments:[]};
export function total(b:Bill){return b.lines.reduce((s,l)=>s+l.amount,b.freight+b.tax)}
export function due(ap:AP,b:Bill){return total(b)-ap.payments.filter(p=>p.bill===b.id).reduce((s,p)=>s+p.amount,0)}
export function billed(ap:AP,po:string){return ap.bills.flatMap(b=>b.lines).filter(l=>l.po===po).reduce((s,l)=>s+l.quantity,0)}
export function source(jobs:Jobs,key:string){
 const [job,doc,id]=JSON.parse(key);
 const docs=jobs[job]?.book.docs;
 const line=docs?.find(d=>d.id===doc)?.lines.find(l=>l.id===id);
 const removed=docs?.some(d=>d.source===doc&&d.credit&&d.lines.some(l=>l.id===id));
 return {job:jobs[job]?.name,line,removed};
}
export function expected(jobs:Jobs,key:string,quantity:number){
 const {line}=source(jobs,key);
 if(!line)return null;
 if(line.basis==="total")return Number((BigInt(calculate([line]).direct)*BigInt(quantity)+BigInt(Math.round(Number(line.quantity)*1000/2)))/BigInt(Math.round(Number(line.quantity)*1000)));
 return calculate([{...line,quantity:(quantity/1000).toFixed(3)}]).direct;
}
export function matched(b:Bill,ap:AP,stock:Stock,jobs:Jobs){
 return b.lines.every(l=>{
   const order=stock.orders.find(o=>o.id===l.po);
   return order&&!source(jobs,order.key).removed&&received(order)>=billed(ap,l.po);
 });
}
const norm=(s:string)=>s.trim().toLowerCase();
function unique(values:string[]){
 const keys=values.map(norm);
 if(keys.includes("")||new Set(keys).size!==keys.length)throw Error("Duplicate or missing account, invoice, PO line or payment reference.");
}
export function checkAP(ap:AP,stock:Stock,jobs:Jobs,previous:AP=emptyAP){
 unique(ap.accounts);unique(ap.bills.map(b=>b.id));unique(ap.payments.map(p=>p.id));
 unique(ap.bills.map(b=>JSON.stringify([norm(b.vendor),norm(b.invoice)])));
 unique(ap.payments.map(p=>JSON.stringify([norm(p.account),p.method,norm(p.reference)])));
 for(const b of ap.bills){
   unique(b.lines.map(l=>l.po));
   if(!b.invoice.trim()||!b.lines.length||b.due<b.date||!Number.isSafeInteger(total(b))||total(b)<=0||due(ap,b)<0)
     throw Error("Check the invoice number, dates, total and unpaid balance.");
   for(const l of b.lines){
     const order=stock.orders.find(o=>o.id===l.po);
     if(!order||order.vendor!==b.vendor||billed(ap,l.po)>order.quantity||l.quantity<=0||l.amount<0)
       throw Error("Bill quantity exceeds the remaining PO or vendor does not match.");
     if(expected(jobs,order.key,l.quantity)!==l.amount&&!b.reason.trim())throw Error("Enter a reason to accept a price variance.");
   }
 }
 for(const p of ap.payments){
   const b=ap.bills.find(b=>b.id===p.bill);
   if(!b||!ap.accounts.includes(p.account)||!p.reference.trim()||p.amount<=0||p.date<b.date)
     throw Error("Check payment date, amount, account and reference.");
   if(!previous.payments.some(x=>x.id===p.id)&&!matched(b,ap,stock,jobs))
     throw Error("Payment held until billed quantities are received and scope is active.");
 }
}
