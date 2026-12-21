"use client";

import {useState} from "react";
import {createPortal} from "react-dom";
import type {Doc} from "./book";
import {calculate} from "./estimate";

export type EstimateContext={
  customer:string; billing:string; job:string; address:string; reference:string;
  contacts:{label:string;email:string}[];
};

const money=(n:number)=>(n/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
type Mode="Print"|"Email"|"Send for signature";

function customerCopy(doc:Doc,context:EstimateContext){
  try{
    const {rows,revenue,tax,total}=calculate(doc.lines);
    const items=doc.lines.flatMap((line,i)=>line.kind==="Overhead"||line.kind==="Tax"?[]:[{
      description:line.description,sku:line.sku,quantity:line.quantity,unit:line.unit,
      rate:money(Math.round(Number(line.sell)*100)),amount:money(rows[i].sell)
    }]);
    if(!items.length||!doc.title.trim())return null;
    return {items,revenue,tax,total,title:doc.title,notes:doc.notes,id:doc.id,status:doc.status,
      customer:context.customer,billing:context.billing,job:context.job,address:context.address,reference:context.reference};
  }catch{return null}
}

export default function EstimateActions({doc,context}:{doc:Doc;context:EstimateContext}){
  const [mode,setMode]=useState<Mode|null>(null);
  const [to,choose]=useState("");
  const [subject,setSubject]=useState("");
  const [body,setBody]=useState("");
  const [review,setReview]=useState(false);
  const [last,record]=useState("");
  const copy=customerCopy(doc,context);
  const signature=mode==="Send for signature";
  function start(action:Mode){
    choose("");setReview(false);setMode(action);record("");
    setSubject("Bram Flooring · "+doc.id+" · "+context.job+(action==="Send for signature"?" · Signature requested":""));
    setBody("Please review the estimate for "+context.job+"."+(action==="Send for signature"?" If the scope and pricing are correct, please sign the estimate.":" Please contact us with any questions."));
  }
  const sheet=copy&&<article className="estimateSheet">
    <header><strong>Bram Flooring</strong><b>Estimate · {copy.id}</b></header>
    <p>Estimate · {copy.status} · {new Date().toLocaleDateString("en-US")}</p>
    <div className="parties"><div><b>Prepared for</b><br/>{copy.customer}<br/>{copy.billing}</div>
    <div><b>{copy.job}</b><br/>{copy.address}<br/>{copy.reference}</div></div>
    <h2>{copy.title}</h2>
    <table><thead><tr><th>Scope</th><th>Qty</th><th>Unit</th><th>Price</th><th>Amount</th></tr></thead>
    <tbody>{copy.items.map((item,i)=><tr key={i}><td>{item.description}<br/><small>{item.sku}</small></td>
      <td>{item.quantity}</td><td>{item.unit}</td><td>{item.rate}</td><td>{item.amount}</td></tr>)}</tbody></table>
    <div className="sum">Subtotal {money(copy.revenue)}<br/>Tax {money(copy.tax)}<br/><b>Total {money(copy.total)}</b></div>
    <p style={{whiteSpace:"pre-wrap"}}>{copy.notes}</p>
    <footer>Customer signature __________________________ &nbsp; Date ______________</footer>
  </article>;
  const recipient=context.contacts.find(c=>c.label+"|"+c.email===to);
  return <>
    <style>{css}</style>
    {(["Print","Email","Send for signature"] as Mode[]).map(action=>
      <button key={action} type="button" disabled={!copy||action==="Send for signature"&&doc.status!=="Draft"}
        onClick={()=>start(action)}>{action}</button>)}
    {!copy&&<small>Complete an estimate line and title to enable sharing.</small>}
    {last&&<span role="status">{last}</span>}
    {mode&&sheet&&createPortal(<>
      <dialog className="estimateDialog" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>setMode(null)}>
        <div className="delivery">
          <div><strong>{mode} · {doc.id}</strong> <button onClick={()=>setMode(null)}>Close</button></div>
          {mode!=="Print"&&<>
            <p>Local simulation only. No email or signing link will be sent.</p>
            <label>{signature?"Signer":"To"}<select aria-label="Job contact" disabled={review} value={to} onChange={e=>choose(e.target.value)}>
              <option value="">Choose a job contact</option>
              {context.contacts.map(c=><option key={c.label} value={c.label+"|"+c.email}>{c.label} · {c.email}</option>)}
            </select></label>
            {!context.contacts.length&&<p>Add a contact email in Job Info first.</p>}
            <label>Subject<input readOnly={review} value={subject} onChange={e=>setSubject(e.target.value)}/></label>
            <label>Message<textarea rows={3} readOnly={review} value={body} onChange={e=>setBody(e.target.value)}/></label>
            {review&&recipient?<><p>Confirm {recipient.label} · {recipient.email} · {doc.id} · {money(copy.total)}</p>
              <button onClick={()=>setReview(false)}>Edit</button>{" "}
              <button onClick={()=>{record("Simulated "+(signature?"signature request":"email")+" for "+recipient.email+". Nothing sent.");setMode(null)}}>Confirm simulation</button></>:
              <button disabled={!recipient||!subject.trim()||!body.trim()} onClick={()=>setReview(true)}>Review {signature?"signature request":"email"}</button>}
          </>}
          {mode==="Print"&&<button onClick={()=>window.print()}>Print / Save PDF</button>}
        </div>
        {sheet}
      </dialog>
      <div id="estimatePrint">{sheet}</div>
    </>,document.body)}
  </>;
}

const css=`
.estimateDialog{margin:auto;padding:0;width:min(790px,94vw);max-height:90vh;border-radius:12px;background:white;color:#193449}
.estimateDialog::backdrop{background:#132b40aa}
.delivery{padding:16px 24px;background:#edf4f8;font-size:14px}
.delivery>div,.estimateSheet header,.estimateSheet .parties{display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}
.delivery :is(input,textarea,select){display:block;background:white;width:100%;padding:6px;border:1px solid #afc3cc;border-radius:4px;margin-bottom:6px}
.delivery button{background:#126359;color:white;padding:6px 12px;border-radius:5px;cursor:pointer}
.delivery button:disabled,.book .commands button:disabled{opacity:.5;cursor:default}
.estimateSheet{padding:28px;background:white;color:#163449;font:14px/1.55 system-ui;overflow-wrap:anywhere}
.estimateSheet header{font:22px Georgia;border-bottom:2px solid #a77e49;padding-bottom:12px}
.estimateSheet .parties,.estimateSheet .sum,.estimateSheet footer{padding:20px 0;break-inside:avoid}
.estimateSheet table{width:100%;border-collapse:collapse}
.estimateSheet th,.estimateSheet td{text-align:right;border-bottom:1px solid #c7d7df;padding:7px}
.estimateSheet tr{break-inside:avoid}.estimateSheet :is(th,td):first-child{text-align:left;width:43%}
.estimateSheet .sum{text-align:right}.estimateSheet .sum b{font-size:18px}
#estimatePrint{display:none}
@media print{body:has(>#estimatePrint)>:not(#estimatePrint){display:none!important}
body:has(>#estimatePrint){overflow:visible!important;height:auto!important}
.estimateDialog::backdrop{display:none!important}#estimatePrint{display:block!important}.estimateSheet{padding:0}}
`;
