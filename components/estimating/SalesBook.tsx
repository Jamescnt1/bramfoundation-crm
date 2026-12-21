"use client";
import {approvalPlan,crews} from "./approval";
import Link from "next/link";
import {liveFms} from "../../lib/features/job-sales";
import {useJobBook,useSession} from "../materials/Session";
import {useState} from "react";
import {startDraft,remainingLines,type Target,amount,paidAmount,available,financials,transition,type Action,type Doc} from "./book";
import EstimateActions, {type EstimateContext} from "./EstimateActions";
import EstimateDemo from "./EstimateDemo";

const money=(cents:number)=>(cents/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
function display(d:Doc){
  try{return money(amount(d))}catch{return "Incomplete"}
}
const labels={EST:"Estimates",SO:"Sales",CO:"Change orders",INV:"Invoices"};

export default function SalesBook({jobId,header,context}:{jobId:string;header:React.ReactNode;context:EstimateContext}){
  const session=useSession();
  const {ready,directory}=session;
  const [notice,notify]=useState("");
  const [verified,verify]=useState(false);
  const [book,setBook]=useJobBook(jobId,context.job);
  const [collapsed,collapse]=useState(false);
  const [costs,showCosts]=useState(true);
  const [whole,setWhole]=useState(false);
  const [error,report]=useState("");
  const [inputs,enter]=useState<Record<string,string>>({});
  const [confirming,confirm]=useState<{action:Action;charges:Record<string,number>;summary:string;plan?:ReturnType<typeof approvalPlan>}|null>(null);
  if(!ready)return <p>Waiting for saved FMS records…</p>;
  const d=book.docs.find(x=>x.id===book.active)!;
  const draft=d.status==="Draft";
  const totals=financials(book.docs);
  const open=available(book.docs,d);
  function reset(){enter({});report("");confirm(null)}
  function patch(fields:Partial<Pick<Doc,"source"|"title"|"notes"|"lines">>){
    if(!draft)return;
    report("");
    setBook(prev=>({...prev,docs:prev.docs.map(x=>x.id===d.id?{...x,...fields}:x)}));
  }
  function perform(action:Action,charges:Record<string,number>={}){
    try{
      const next=transition(book,action,charges);
      if(confirming?.plan){
        if(!verified)return;
        const plan=approvalPlan(jobId,context.job,next,session);
        if(JSON.stringify(plan)!==JSON.stringify(confirming.plan))throw Error("Stock or scope changed. Review approval again.");
        next.docs=next.docs.map(doc=>doc.id===next.active?{...doc,planned:true}:doc);
        session.setStock(plan.stock);
      }
      setBook(next);reset();notify("");
    }
    catch(e){report((e as Error).message);confirm(null)}
  }
  function request(action:Action){
    try{
      const charges:Record<string,number>={};
      for(const [id,v] of Object.entries(inputs)){
        if(!v.trim())continue;
        if(!/^\d+(\.\d{1,2})?$/.test(v))throw Error("Use dollars and up to two decimal places.");
        charges[id]=Math.round(Number(v)*100);
      }
      const result=transition(book,action,charges);
      const target=result.docs.find(x=>x.id===result.active)!;
      verify(false);
      const plan=action==="Approve & convert"||action==="Approve change"?approvalPlan(jobId,context.job,result,session):undefined;
      confirm({action,charges,plan,summary:action==="Simulate payment"?d.id+" · Practice payment of "+money(charges.payment):d.id+" · "+d.title+" → "+target.id+" · "+display(target)});
      report("");
    }catch(e){report((e as Error).message)}
  }
  function menu(convert:boolean){
    const label=convert?"Convert to":"New document";
    return <select aria-label={label} value="" onChange={e=>{
      const target=e.target.value as Target;
      try{
        const next=startDraft(book,target,convert);
        reset();setBook(next);
      }catch(e){report((e as Error).message)}
    }}>
      <option disabled value="">{convert?"Convert "+d.id+" to…":"+ New document"}</option>
      <option value="EST">Estimate</option>
      <option value="CO">Change order (CO)</option>
      <option value="INV">Invoice</option>
    </select>;
  }
  const parents=book.docs.filter(x=>d.kind==="CO"?x.kind==="SO":available(book.docs,x).length>0);
  return <div className="book print:hidden">
    <style>{css}</style>
    <div className="fms"><div className="tools"><div className="bar mast"><strong>Sales · FMS Beta</strong>
      <span>{liveFms?"Internal records · QFloors remains the financial system of record":"Practice only · No posting or payment collection · Reload clears documents"}</span>
      <button onClick={()=>collapse(!collapsed)}>{collapsed?"Show documents":"Hide documents"}</button>
      <button onClick={()=>showCosts(!costs)}>{costs?"Hide job costing":"Show job costing"}</button>
    </div>{header}</div></div>
    <div className="metrics">{Object.entries({"Original sales":totals.original,"Approved changes":totals.changes,"Contracted":totals.total,"Invoiced":totals.billed,...(!liveFms?{"Practice payments":totals.paid,"Outstanding":totals.outstanding}:{}),"Left to invoice":totals.remaining}).map(([k,v])=><div key={k}>{k}<strong>{money(v)}</strong></div>)}</div>
    <div className="commands docMenus">{menu(false)}{menu(true)}
      <span>Conversions create a linked draft and keep the original.</span>
    </div>
    <div className={collapsed?"":"ledger"}>
      {!collapsed&&<nav aria-label="Sales documents">
        <strong>Sales documents</strong>
        {Object.entries(labels).map(([k,label])=>{
          const list=book.docs.filter(x=>x.kind===k);
          return <section key={k}><h3>{label} · {list.length}</h3>
            {list.map(x=><button aria-current={x===d} key={x.id} onClick={()=>{reset();setBook({...book,active:x.id})}}>
              <small>{x.id} · {x.charges&&paidAmount(x)?paidAmount(x)===amount(x)?"Paid":"Part paid":x.status}</small><strong>{x.title}</strong>{display(x)}
            </button>)}</section>})}
      </nav>}
      <div style={{minWidth:0}}>
        <div className="commands"><strong>{d.id} · {d.status}</strong>
          {d.origin&&d.origin!==d.source&&<button onClick={()=>{reset();setBook({...book,active:d.origin!})}}>Copied from {d.origin}</button>}
          {d.source&&<button onClick={()=>{reset();setBook({...book,active:d.source!})}}>From {d.source}</button>}
          {draft?<input aria-label="Document title" value={d.title} onChange={e=>patch({title:e.target.value})}/>:<strong>{d.title}</strong>}
          {costs&&<button onClick={()=>setWhole(!whole)}>{whole?"Current document costs":"Entire job costs"}</button>}
        </div>
        <div className="commands">
          {draft&&d.kind!=="EST"&&<>
            <select aria-label="Approved scope" value={parents.some(x=>x.id===d.source)?d.source:""} onChange={e=>{
              const parent=parents.find(x=>x.id===e.target.value);
              if(!parent)return;
              if(d.kind==="INV"){
                if(d.lines.length&&!window.confirm("Replace this draft’s lines with the unbilled scope from "+parent.id+"?"))return;
                patch({source:parent.id,lines:remainingLines(book.docs,parent)});
              }else patch({source:parent.id});
            }}>
              <option value="" disabled>{d.kind==="CO"?"Choose sale":"Load approved lines"}</option>
              {parents.map(x=><option key={x.id} value={x.id}>{x.id} · {x.title}</option>)}
            </select>
            {!parents.length&&<span>{d.kind==="CO"?"Approve a sale before approving this change.":"No unbilled approved scope. You can still prepare a draft."}</span>}
            {d.kind==="INV"&&<>
              <button className="primary" onClick={()=>request("Issue draft")}>Issue invoice</button>
              <span>For progress billing, reduce the amount or remove lines. PART indicates a partial line.</span>
            </>}
            {d.kind==="CO"&&d.origin&&<span>Review copied lines. Approval adds this scope to the sale.</span>}
            {book.docs.find(x=>x.id===d.origin)?.credit&&<span>Removed lines are copied as positive amounts.</span>}
          </>}
          {d.kind==="EST"&&<EstimateActions key={d.id} doc={d} context={context}/>}
          {d.kind==="EST"&&<button onClick={()=>perform("Duplicate")}>Duplicate</button>}
          {d.kind==="EST"&&draft&&<>
            <button onClick={()=>request("Revise")}>Revise</button>
            <button onClick={()=>request("Decline")}>Decline</button>
            <button className="primary" onClick={()=>request("Approve & convert")}>Approve & convert</button>
          </>}
          {d.kind==="SO"&&<button onClick={()=>perform("New change order")}>+ Change order</button>}
          {d.kind==="CO"&&draft&&<button className="primary" onClick={()=>request("Approve change")}>Approve change</button>}
        </div>
        {error&&<p role="alert" className="text-red-800">{error}</p>}
        {confirming&&<dialog open ref={el=>{if(el&&!el.matches(":modal")){el.close();el.showModal()}}} onCancel={()=>confirm(null)}>
          <h2>{confirming.action}?</h2><p>{confirming.summary}</p>
          <p>{confirming.action==="Simulate payment"?"Simulation only. No money will move.":"This locks the selected scope in this document."}</p>
          {confirming.plan&&<>
            <div className="max-h-52 overflow-auto">{confirming.plan.summary.map((item,i)=><p key={i}>{item}</p>)}</div>
            <p>{confirming.plan.count} scheduling {confirming.plan.count===1?"task":"tasks"} on save · No orders sent or appointments booked.</p>
            <label className="my-4 flex items-center gap-3"><input type="checkbox" checked={verified} onChange={e=>verify(e.target.checked)}/> I verified customer approval and reviewed this scope.</label>
          </>}
          <button onClick={()=>confirm(null)}>Cancel</button>{" "}
          <button className="primary disabled:opacity-50" disabled={!!confirming.plan&&!verified} onClick={()=>perform(confirming.action,confirming.charges)}>Confirm</button>
        </dialog>}
        {d.planned&&<details className="billing">
          <summary>Approved scope · {session.stock.orders.filter(o=>JSON.parse(o.key)[0]===jobId&&JSON.parse(o.key)[1]===d.id).length} internal POs · {crews(d.lines).length} labor groups</summary>
          <p>Save FMS changes, then review Materials, Installer work orders and Tasks. Unmatched products or vendors require manual review.</p>
          {liveFms&&crews(d.lines).length>0&&<button onClick={async()=>{
            try{
              const r=await fetch("/api/fms?"+new URLSearchParams({job:jobId,retrySchedule:d.id}),{method:"POST",headers:{"x-fms-employee":session.employee??""}});
              notify(r.ok?"Scheduling tasks verified.":"Save the sale first or retry scheduling.");
            }catch{notify("Scheduling unavailable. Retry later.")}
          }}>Retry scheduling tasks</button>}
          <p role="status">{notice}</p>
        </details>}
        {costs&&!d.credit&&d.status==="Approved"&&(d.kind==="SO"||d.kind==="CO")&&<div className="flex flex-wrap gap-4 py-2 font-semibold text-primary"><Link href={`/leads/${jobId}?tab=materials`}>Review materials</Link><Link href={`/leads/${jobId}?tab=production`}>Installer work orders</Link><Link href={`/leads/${jobId}?tab=tasks`}>Scheduling tasks</Link></div>}
        {open.length>0&&<details className="billing"><summary>Invoice or remove scope · {money(open.reduce((sum,r)=>sum+r.remaining,0))} available</summary>
          <p>Enter a progress amount or select full lines. Leave unrelated rows blank. Tax is a separate line.</p>
          {[...new Set(open.map(r=>r.line.phase.trim()).filter(Boolean))].map(phase=>
            <button key={phase} onClick={()=>enter(Object.fromEntries(open.filter(r=>r.line.phase.trim()===phase).map(r=>[r.line.id,(r.remaining/100).toFixed(2)])))}>Select phase · {phase}</button>)}
          {open.map(({line,remaining})=><label key={line.id}>{line.description} {line.phase&&" · "+line.phase}
            <button onClick={()=>enter({...inputs,[line.id]:(remaining/100).toFixed(2)})}>Full {money(remaining)}</button>
            <input aria-label={"Bill "+line.description} placeholder="0.00" value={inputs[line.id]??""} onChange={e=>enter({...inputs,[line.id]:e.target.value})}/>
          </label>)}
          <button onClick={()=>enter(Object.fromEntries(open.map(r=>[r.line.id,(r.remaining/100).toFixed(2)])))}>All remaining</button>{" "}
          <button className="primary" onClick={()=>request("Create invoice")}>Create invoice</button>{" "}
          <button onClick={()=>request("Remove scope")}>Remove scope</button>
        </details>}
        {costs&&whole&&<div className="rollup">Entire job · Approved costs {money(totals.direct+totals.overhead)} · Gross profit {money(totals.gross)} · Margin {totals.margin===null?"—":totals.margin.toFixed(2)+"%"}</div>}
        {d.charges||d.credit?<section className="statement">
          <h2>{d.credit?"Scope credit":"Internal invoice"} · {d.id}</h2>
          {d.lines.map(l=><p key={l.id}>{l.description} {l.phase}<b>{money(d.charges?.[l.id]??amount({...d,lines:[l]}))}</b></p>)}
          <p>Total <b>{display(d)}</b></p>
          {d.charges&&!liveFms&&<>
            {d.payments?.map((p,i)=><p key={i}>Practice payment · {new Date(p.time).toLocaleString()}<b>{money(p.cents)}</b></p>)}
            <p>Outstanding <b>{money(amount(d)-paidAmount(d))}</b></p>
            {amount(d)>paidAmount(d)&&<div className="commands">
              <input aria-label="Practice payment" placeholder="Practice payment ($)" value={inputs.payment??""} onChange={e=>enter({payment:e.target.value})}/>
              <button onClick={()=>request("Simulate payment")}>Simulate payment</button>
            </div>}
          </>}
        </section>:<fieldset disabled={!draft} style={{minWidth:0}}>
          <EstimateDemo key={d.id} entry={{items:liveFms?directory.products.filter(p=>!p.dropped&&!p.heading).map(({sku,description,brand,unit,kind,sell,cost,color,qf})=>({sku,description:color?description+" · "+color:description,brand,unit,kind,sell:qf&&!Number(sell)?"":sell,cost})):undefined,lines:d.lines,setLines:lines=>patch({lines}),notes:d.notes,setNotes:notes=>patch({notes}),show:costs&&!whole,locked:!draft}}/>
        </fieldset>}
      </div>
    </div>
  </div>
}
const css=`
.book .commands select{max-width:100%;padding:7px 12px;border:1px solid #a9becb;border-radius:6px;background:white;font-weight:600;cursor:pointer}
.book .docMenus select:first-child{color:white;background:#10645b}
.book .docMenus span{font-size:12px;color:#526778}

.book{color:#193449;font-size:13px;font-variant-numeric:tabular-nums}
.book .metrics{display:flex;flex-wrap:wrap;background:#eef4f8;padding:10px;gap:12px;margin-bottom:12px}
.metrics>div{flex:1;white-space:nowrap;font-size:12px}.metrics strong{display:block;font-size:16px}
.book .ledger{display:grid;grid-template-columns:185px minmax(0,1fr);gap:14px}
.book nav{max-height:70vh;overflow:auto;border-right:1px solid #dae3ea;padding-right:8px}
.book nav h3{font-weight:650;color:#506474;margin:12px 0 5px}
.book :is(nav,.commands,dialog,.billing) button,.book :is(.commands,.billing) input{border:1px solid #cad8e0;background:white;border-radius:5px;padding:6px 9px;min-width:0}
.book button,.book summary{cursor:pointer}.book button:disabled{cursor:default}
.book nav button{width:100%;text-align:left;margin-bottom:4px;overflow-wrap:anywhere}
.book nav :is(small,strong){display:block}.book nav button[aria-current=true]{background:#e2f4ef;border-color:#16776d}
.book button.primary{background:#10645b;color:white}
.book .commands{display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin-bottom:8px}
.book .commands input{flex:1;min-width:125px}
.book dialog{margin:auto;padding:24px;border-radius:10px;max-width:min(92vw,460px);overflow-wrap:anywhere}
.book dialog::backdrop{background:#14293966}
.book dialog p,.book .billing p{margin:10px 0}
.book .billing,.book .statement,.book .rollup{background:#eff6fa;padding:12px;margin:8px 0}
.book .billing summary,.book .statement h2,.book dialog h2{font-weight:bold}
.book .billing label,.book .statement p{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 0;border-bottom:1px solid #cad8e0}
.book .billing label button{margin-left:auto}.book .billing input{width:95px}
.book .rollup{background:#dff3ee;font-weight:600}
@media(max-width:900px){.book .ledger{display:block}.book nav{max-height:190px;margin-bottom:12px}}
`;
