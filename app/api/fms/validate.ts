import {checkAP,emptyAP,methods} from "@/components/materials/payables";
import {z} from "zod";
import {isDeepStrictEqual as same} from "node:util";
import {calculate,kinds} from "@/components/estimating/estimate";
import {financials} from "@/components/estimating/book";
import {needs,received,balance} from "@/components/materials/model";
import type {Data} from "@/components/materials/data";
const text=z.string().max(4000),id=z.string().min(1).max(120),qty=z.int().positive(),map=z.record(id,qty);
const line=z.strictObject({id,description:text,kind:z.enum(kinds),sku:text.optional(),brand:text.optional(),unit:text,quantity:text,sell:text,cost:text,basis:z.enum(["unit","total"]),crew:text,phase:text,start:text,end:text});
const doc=z.strictObject({planned:z.literal(true).optional(),id,kind:z.enum(["EST","SO","CO","INV"]),status:z.enum(["Approved","Issued","Superseded","Declined","Draft"]),source:id.optional(),origin:id.optional(),title:text,notes:text,lines:z.array(line),credit:z.boolean().optional(),charges:map.optional(),created:text});
const price=z.string().regex(/^\d{1,7}(\.\d{1,2})?$/);
const product=z.strictObject({sku:id,brand:text,qf:z.array(text).length(33).optional(),heading:z.boolean().optional(),dropped:z.boolean().optional(),productType:text.optional(),kind:z.enum(["Material","Labor"]),description:id,unit:id,sell:price,cost:price,vendor:text.optional(),color:text.optional(),pack:text.optional(),waste:text.optional(),freight:text.optional(),accessories:text.optional()});
const work=z.strictObject({site:text.optional(),instructions:text.optional(),materials:z.array(id).optional(),id,job:z.uuid(),source:id,crew:id,phase:id,start:id,end:id,pickup:text,reference:text,lines:z.array(line).min(1)});
const order=z.strictObject({id,key:text,sku:id,vendor:id,quantity:qty,reference:text.optional(),eta:text.optional(),receipts:z.array(z.strictObject({ref:id,quantity:qty}))});
const apSchema=z.strictObject({
 accounts:z.array(id.max(80).refine(x=>!/[0-9]{5}/.test(x))),
 bills:z.array(z.strictObject({id,vendor:id,invoice:id,date:z.iso.date(),due:z.iso.date(),reason:text,
   lines:z.array(z.strictObject({po:id,quantity:qty,amount:z.int().nonnegative()})).min(1),tax:z.int().nonnegative(),freight:z.int().nonnegative()})),
 payments:z.array(z.strictObject({id,bill:id,account:id,date:z.iso.date(),method:z.enum(methods),reference:id,amount:qty}))
});
export const schema=z.strictObject({revision:z.int().nonnegative(),data:z.strictObject({
 jobs:z.record(z.uuid(),z.strictObject({name:text,book:z.strictObject({active:id,docs:z.array(doc).min(1)})})),
 stock:z.strictObject({reserved:z.record(text,qty),orders:z.array(order)}),
 directory:z.strictObject({verifications:z.array(z.strictObject({job:z.uuid(),name:z.enum(["Signature","Installer bill","Pay installer","Send invoice","Receive payment"]),scope:z.string().min(2).max(100000),reference:z.string().trim().max(160)})).optional(),closures:z.array(z.strictObject({completedOn:z.iso.date().optional(),order:id,status:z.enum(["Cancelled","Completed"]),note:text.trim().min(1)})).optional(),ap:apSchema.optional(),products:z.array(product),vendors:z.array(id),rates:z.array(z.strictObject({installer:id,sku:id,level:id,pay:price})),work:z.array(work),accounts:z.record(id,text)})
})});
function check(ok:unknown){if(!ok)throw Error("Invalid revision")}
function unique(keys:string[]){check(new Set(keys).size===keys.length)}
export function validate(data:Data,prev:Data){
 const {stock,jobs,directory}=data;
 const prior=prev.directory.verifications??[],refs=directory.verifications??[];
 check(same(prior,refs.slice(0,prior.length)));
 for(const v of refs.slice(prior.length))check(!!jobs[v.job]);
 const before=prev.directory.ap??emptyAP,after=directory.ap??emptyAP;
 for(const key of ["accounts","bills","payments"] as const)check(same(before[key],after[key].slice(0,before[key].length)));
 checkAP(after,stock,jobs,before);
 unique(directory.products.map(p=>p.sku));unique(directory.vendors);
 for(const p of prev.directory.products)check(directory.products.some(n=>n.sku===p.sku&&n.unit===p.unit&&n.kind===p.kind));
 for(const key of Object.keys(prev.jobs))check(jobs[key]);
 for(const [key,{book}] of Object.entries(jobs)){
  const docs=book.docs;
  unique(docs.map(d=>d.id));check(docs.some(d=>d.id===book.active));
  for(const old of prev.jobs[key]?.book.docs??[]){
   const next=docs.find(d=>d.id===old.id);
   check(next&&next.kind===old.kind&&(old.status==="Draft"||same(old,next)));
  }
  for(const d of docs){
   if(d.planned)check(d.status==="Approved"&&!d.credit&&(d.kind==="SO"||d.kind==="CO"));
   unique(d.lines.map(l=>l.id));
   if(d.status==="Draft"){check(!d.charges&&!d.credit&&d.kind!=="SO");continue}
   if(d.status==="Declined"||d.status==="Superseded"){check(d.kind==="EST");continue}
   check(calculate(d.lines).total>0);
   const parent=docs.find(p=>p.id===d.source);
   if(d.kind==="SO")check(docs.filter(other=>other.kind==="SO"&&other.source===d.source).length===1);
   if(d.kind==="SO")check(parent?.kind==="EST"&&parent.status==="Approved"&&same(parent.lines,d.lines));
   if(d.kind==="CO"||d.kind==="INV")check(parent?.status==="Approved"&&!parent.credit&&(parent.kind==="SO"||parent.kind==="CO"));
   if(d.kind==="INV"){
    check(d.status==="Issued"&&d.charges&&Object.keys(d.charges).length);
    for(const [k,n] of Object.entries(d.charges??{})){
     const l=d.lines.find(x=>x.id===k),src=parent?.lines.find(x=>x.id===k);
     check(l&&src&&l.kind===src.kind&&l.description===src.description&&n<=calculate([l]).total);
    }
   }else check(!d.charges&&d.status==="Approved");
   if(d.credit)check(d.kind==="CO"&&d.lines.every(l=>parent?.lines.some(x=>same(x,l))));
   if((d.kind==="SO"||d.kind==="CO")&&!d.credit){
    const children=docs.filter(x=>x.source===d.id);
    for(const l of d.lines){
     const used=children.reduce((n,x)=>n+(x.charges?.[l.id]??0)+(x.credit&&x.lines.some(y=>y.id===l.id)?calculate([l]).total:0),0);
     check(used<=calculate([l]).total);
    }
   }
  }
  check(financials(docs).remaining>=0);
 }
 const all=needs(jobs);
 unique(stock.orders.map(o=>o.id));
 for(const [i,old] of prev.stock.orders.entries()){
  const next=stock.orders[i];check(next&&same({...next,reference:old.reference,eta:old.eta,receipts:old.receipts},{...old,reference:old.reference,eta:old.eta}));
  if(old.reference)check(next.reference===old.reference&&next.eta===old.eta);
  check(same(old.receipts,next.receipts.slice(0,old.receipts.length)));
 }
 for(const o of stock.orders){
  unique(o.receipts.map(r=>r.ref.trim().toLowerCase()));
  check(received(o)<=o.quantity&&(!o.receipts.length||o.reference&&o.eta));
  check(all.some(n=>n.key===o.key&&n.sku===o.sku)||prev.stock.orders.some(x=>same(o,x)));
 }
 for(const n of all){
  const orders=stock.orders.filter(o=>o.key===n.key);
  const held=stock.reserved[n.key]??0;
  check(held>=orders.reduce((a,o)=>a+received(o),0)&&held+orders.reduce((a,o)=>a+o.quantity-received(o),0)<=n.required);
  if(held||orders.length)check(directory.products.some(p=>p.sku===n.sku&&p.unit===n.unit&&p.kind==="Material"));
  check(balance(stock,all,n.sku).free>=0);
 }
 check(same(prev.directory.work,directory.work.slice(0,prev.directory.work.length)));
 unique(directory.work.map(w=>w.id));
 const closed=directory.closures??[],oldClosed=prev.directory.closures??[];
 check(same(oldClosed,closed.slice(0,oldClosed.length)));
 unique(closed.map(c=>c.order));
 for(const c of closed)check(directory.work.some(w=>w.id===c.order)&&((c.status==="Completed")===!!c.completedOn));
 const active=directory.work.filter(w=>!closed.some(c=>c.order===w.id&&c.status==="Cancelled"));
 unique(active.flatMap(w=>w.lines.map(l=>JSON.stringify([w.job,w.source,l.id]))));
 for(const w of directory.work){
  const source=jobs[w.job]?.book.docs.find(x=>x.id===w.source);
  check(source?.status==="Approved"&&!source.credit&&["SO","CO"].includes(source.kind)&&w.start<w.end);
  const added=!prev.directory.work.some(old=>old.id===w.id);
  const credited=(id:string)=>jobs[w.job].book.docs.some(d=>d.credit&&d.source===w.source&&d.lines.some(l=>l.id===id));
  if(added||closed.slice(oldClosed.length).some(c=>c.order===w.id&&c.status==="Completed")){
    check(!w.lines.some(l=>credited(l.id))&&!w.materials?.some(credited));
  }
  if(added){
    check(!!w.crew.trim()&&!!w.phase.trim()&&!!w.pickup.trim()===!!w.reference.trim());
    unique(w.materials??[]);
    for(const id of w.materials??[])check(source?.lines.some(l=>l.id===id&&l.kind==="Material"));
    for(const l of w.lines){
      const original=source?.lines.find(x=>x.id===l.id);
      check(original?.kind==="Labor"&&same({...original,cost:l.cost,basis:l.basis},l));
    }
  }
  for(const l of w.lines)check(l.kind==="Labor"&&source?.lines.some(x=>x.id===l.id&&x.description===l.description&&x.quantity===l.quantity)&&calculate([l]).direct>=0);
 }
}
