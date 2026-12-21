"use client";
import {useState} from "react";
import {useSession} from "./Session";
import {received} from "./model";
import {emptyAP,methods,total,due,matched,source,billed,expected,checkAP,type AP,type Bill,type Payment} from "./payables";

const money=(n:number)=>(n/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
const today=()=>new Date().toLocaleDateString("sv-SE");
function units(value:string,digits=2){
 if(!new RegExp("^\\d+(\\.\\d{1,"+digits+"})?$").test(value))throw Error("Enter valid quantities and dollar amounts.");
 const result=Math.round(Number(value)*10**digits);
 if(!Number.isSafeInteger(result))throw Error("Value is too large.");
 return result;
}

export default function Payables(){
 const {directory,stock,jobs,update}=useSession();
 const ap=directory.ap??emptyAP;
 const [vendor,pick]=useState("");
 const [billId,select]=useState("");
 const [message,say]=useState("");
 const [items,change]=useState<Record<string,{quantity:string;amount:string}>>({});
 const bill=ap.bills.find(x=>x.id===billId);
 const open=stock.orders.filter(o=>o.quantity>billed(ap,o.id));
 function commit(next:AP,question:string){
   checkAP(next,stock,jobs,ap);
   if(!window.confirm(question))return false;
   update({...directory,ap:next});say("Recorded locally. Save FMS changes to retain this entry.");return true;
 }
 function attempt(fn:()=>void){say("");try{fn()}catch(e){say((e as Error).message)}}
 return <div className="ap">
   <style>{'.ap label{display:grid;gap:3px;font-size:13px}.ap form{align-items:end}.ap fieldset{min-width:0;width:100%;display:flex;gap:12px;align-items:end;flex-wrap:wrap;background:#f1f5f9;padding:10px}.ap input,.ap select{max-width:240px}.ap input[type=checkbox]{width:16px;height:16px}.ap [role=status]{position:sticky;top:5px;z-index:2}.ap button:disabled{opacity:.5;cursor:default}'}</style>
   <div className="stats"><div>Vendor bills<b>{ap.bills.length}</b></div><div>Unpaid balance<b>{money(ap.bills.reduce((s,b)=>s+due(ap,b),0))}</b></div><div>Payment accounts<b>{ap.accounts.length}</b></div></div>
   {message&&<div className="bg-amber-100 p-3" role="status">{message}</div>}
   <section><h2>Payment accounts</h2>
     <p>Use account nicknames only. Never enter card, bank or routing numbers.</p>
     <form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;attempt(()=>{
       const account=String(new FormData(form).get("account")).trim();
       if(!account||/\d{5}/.test(account))throw Error("Enter an account nickname without bank numbers.");
       if(commit({...ap,accounts:[...ap.accounts,account]},"Add payment account "+account+"?"))form.reset();
     })}}>
       <input name="account" placeholder="Operating checking" aria-label="Account nickname" required maxLength={80}/><button>Add account</button>
     </form><p>{ap.accounts.join(" · ")}</p>
   </section>
   <section><h2>Enter vendor bill</h2>
     <p>Choose one vendor and select the PO lines on its invoice. Enter extended line amounts before tax and freight. Bills do not receive stock.</p>
     {!open.length?<p>No unbilled purchase orders. Create a PO from a job’s Materials tab.</p>:
     <form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;attempt(()=>{
       const f=new FormData(form),read=(k:string)=>String(f.get(k)??"").trim();
       const lines=Object.entries(items).map(([po,v])=>({po,quantity:units(v.quantity,3),amount:units(v.amount)}));
       const b:Bill={id:"BILL-"+(ap.bills.length+1),vendor,invoice:read("invoice"),date:read("date"),due:read("due"),lines,freight:units(read("freight")||"0"),tax:units(read("tax")||"0"),reason:read("reason")};
       if(commit({...ap,bills:[...ap.bills,b]},"Confirm "+vendor+" invoice "+b.invoice+" for "+money(total(b))+" against "+lines.map(l=>l.po).join(", ")+"?")){
         select(b.id);change({});pick("");form.reset();
       }
     })}}>
       <label>Vendor<select required value={vendor} onChange={e=>{pick(e.target.value);change({})}}><option value="">Select vendor</option>{[...new Set(open.map(o=>o.vendor))].map(v=><option key={v}>{v}</option>)}</select></label>
       <label>Vendor invoice #<input name="invoice" required maxLength={120}/></label>
       <label>Bill date<input name="date" type="date" required defaultValue={today()}/></label>
       <label>Due date<input name="due" type="date" required defaultValue={today()}/></label>
       {open.filter(o=>o.vendor===vendor).map(o=>{
         const {job,line}=source(jobs,o.key),left=o.quantity-billed(ap,o.id),v=items[o.id];
         const q=v?Math.round(Number(v.quantity)*1000):left;
         const estimate=q>0&&q<=left?expected(jobs,o.key,q):null;
         return <fieldset key={o.id}>
           <label><input type="checkbox" checked={!!v} onChange={e=>{
             const next={...items};if(e.target.checked)next[o.id]={quantity:String(left/1000),amount:estimate===null?"":(estimate/100).toFixed(2)};else delete next[o.id];change(next);
           }}/>{o.id} · {o.sku} · {line?.description} · {job}</label>
           <span>Ordered {o.quantity/1000} · Received {received(o)/1000} · Unbilled {left/1000} {line?.unit}</span>
           {v&&<>
             <label>Bill qty<input type="number" required min=".001" step=".001" max={left/1000} value={v.quantity} onChange={e=>change({...items,[o.id]:{quantity:e.target.value,amount:""}})}/></label>
             <label>Line amount ($)<input required type="number" min="0" step=".01" value={v.amount} onChange={e=>change({...items,[o.id]:{...v,amount:e.target.value}})}/></label>
             {estimate!==null&&<span>Job estimate {money(estimate)} {v.amount&&" · Variance "+money(Math.round(Number(v.amount)*100)-estimate)}</span>}
           </>}
         </fieldset>
       })}
       <label>Freight ($)<input type="number" name="freight" step=".01" min="0"/></label>
       <label>Tax ($)<input type="number" name="tax" step=".01" min="0"/></label>
       <label>Variance reason<input name="reason" maxLength={500}/></label>
       <button disabled={!Object.keys(items).length}>Review bill</button>
     </form>}
   </section>
   <section><h2>Vendor bills</h2>
     {ap.bills.map(b=><details key={b.id}><summary>{b.id} · {b.vendor} #{b.invoice} · Due {b.due} · {money(due(ap,b))} open · {!due(ap,b)?"Paid":matched(b,ap,stock,jobs)?"Matched":"On hold — check receipts or scope"}</summary>
       {b.lines.map(l=><p key={l.po}>{l.po} · {stock.orders.find(o=>o.id===l.po)?.sku} · Qty {l.quantity/1000} · {money(l.amount)}</p>)}
       <p>Freight {money(b.freight)} · Tax {money(b.tax)} · Total {money(total(b))} · {b.reason}</p>
     </details>)}
   </section>
   <section><h2>Write a check / Record payment</h2>
     <p>Record a check or payment made outside Foundation. This register does not move money, print negotiable checks or post to QuickBooks. Only matched bills are eligible.</p>
     <form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;attempt(()=>{
       if(!bill)return;
       const f=new FormData(form),read=(k:string)=>String(f.get(k)??"").trim();
       const p:Payment={id:"PAY-"+(ap.payments.length+1),bill:bill.id,date:read("date"),account:read("account"),method:read("method") as Payment["method"],reference:read("reference"),amount:units(read("amount"))};
       if(commit({...ap,payments:[...ap.payments,p]},"Record "+money(p.amount)+" paid to "+bill.vendor+" for "+bill.invoice+" by "+p.method+" from "+p.account+" · "+p.reference+"? No funds will move.")){form.reset();select("")}
     })}}>
       <label>Bill<select required value={billId} onChange={e=>select(e.target.value)}><option value="">Select bill</option>{ap.bills.filter(b=>due(ap,b)>0).map(b=><option key={b.id} value={b.id}>{b.vendor} · {b.invoice} · {money(due(ap,b))}</option>)}</select></label>
       <label>Pay from<select name="account" required><option value="">Select account</option>{ap.accounts.map(a=><option key={a}>{a}</option>)}</select></label>
       <label>Method<select name="method">{methods.map(m=><option key={m}>{m}</option>)}</select></label>
       <label>Check # / Reference<input name="reference" required maxLength={120}/></label>
       <label>Payment date<input name="date" type="date" min={bill?.date} defaultValue={today()} required/></label>
       <label>Amount ($)<input key={billId} name="amount" type="number" required step=".01" min=".01" max={bill?due(ap,bill)/100:undefined} defaultValue={bill?(due(ap,bill)/100).toFixed(2):""}/></label>
       <button disabled={!bill||!matched(bill,ap,stock,jobs)||!ap.accounts.length}>Review payment</button>
     </form>
     <h2>Payment register</h2>
     {ap.payments.map(p=>{const b=ap.bills.find(x=>x.id===p.bill);return <p key={p.id}>{p.date} · {b?.vendor} #{b?.invoice} · {p.account} · {p.method} {p.reference} · {money(p.amount)}</p>})}
   </section>
 </div>;
}
