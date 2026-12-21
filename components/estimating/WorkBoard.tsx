"use client";
import Link from "next/link";
import {useState} from "react";
import {useSession} from "../materials/Session";
import {materialsStyles} from "../materials/styles";
import {calculate} from "./estimate";
import WorkOrders from "./WorkOrders";

export default function WorkBoard(){
 const {directory,jobs,stock,ready}=useSession();
 const [query,search]=useState("");
 const [filter,set]=useState("Open");
 if(!ready)return <p>Loading work orders…</p>;
 const matches=(...fields:string[])=>fields.join(" ").toLowerCase().includes(query.trim().toLowerCase());
 const sales=Object.entries(jobs).flatMap(([job,{book,name}])=>book.docs
   .filter(d=>d.status==="Approved"&&!d.credit&&["SO","CO"].includes(d.kind))
   .map(source=>({job,name,source,docs:book.docs,href:"/leads/"+job+"?tab=calendar"})));
 const orders=directory.work.map(w=>{
   const sale=sales.find(s=>s.job===w.job&&s.source.id===w.source)!;
   const status=directory.closures?.find(c=>c.order===w.id)?.status??"Open";
   const materials=sale.source.lines.filter(l=>w.materials?.includes(l.id));
   const missing=materials.filter(l=>(stock.reserved[JSON.stringify([w.job,w.source,l.id])]??0)<Math.round(Number(l.quantity)*1000));
   return {w,sale,status,materials,missing};
 }).sort((a,b)=>a.w.start.localeCompare(b.w.start));
 const unassigned=sales.flatMap(s=>{
   const lines=s.source.lines.filter(l=>l.kind==="Labor"&&!s.docs.some(d=>d.credit&&d.source===s.source.id&&d.lines.some(x=>x.id===l.id))
     &&!orders.some(o=>o.sale===s&&o.status!=="Cancelled"&&o.w.lines.some(x=>x.id===l.id)));
   return lines.length?[{...s,lines}]:[];
 });
 const open=orders.filter(o=>o.status==="Open");
 const shown=orders.filter(({w,sale,status})=>(filter==="All"||status===filter)&&matches(w.id,w.crew,w.phase,w.source,sale.name,w.start));
 return <main className="p-4 sm:p-6"><div className="materials">
   <style>{materialsStyles}</style>
   <header><div><small>FOUNDATION · INSTALLATION</small><h1>Work Orders</h1>
     <p>Prepare from an approved sale or change order in Job → Calendar. Save FMS changes after review.</p></div>
     <Link href="/materials">Materials &amp; Inventory</Link></header>
   <div className="stats">
     <div>Unassigned labor lines<b>{unassigned.reduce((n,s)=>n+s.lines.length,0)}</b></div>
     <div>Open orders<b>{open.length}</b></div>
     <div>Awaiting material allocation<b>{open.filter(o=>o.missing.length).length}</b></div>
   </div>
   <div className="tools">{["Open","Completed","Cancelled","All"].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>set(f)}>{f}</button>)}
     <input type="search" placeholder="Job, crew, phase or order" value={query} onChange={e=>search(e.target.value)}/></div>
   {filter==="Open"&&<section><h2>Needs assignment</h2>
     {unassigned.filter(s=>matches(s.name,s.source.id,...s.lines.map(l=>l.description))).map(s=><p key={s.job+s.source.id}>
       <Link href={s.href}>{s.name} · {s.source.id}</Link> — {s.lines.map(l=>l.description).join(", ")} · Open Calendar and select {s.source.id} → Installer work orders
     </p>)}
     {!unassigned.length&&<p>No unassigned labor on approved sales.</p>}
   </section>}
   {!shown.length&&<section>No matching work orders.</section>}
   {shown.map(({w,sale,status,materials,missing})=><section key={w.id}>
     <div className="flex flex-wrap justify-between gap-2"><h2>{w.id} · <Link href={sale.href}>{sale.name}</Link> · {w.phase}</h2>
       <strong>{status} · {w.crew} · {(calculate(w.lines).direct/100).toLocaleString("en-US",{style:"currency",currency:"USD"})}</strong></div>
     <p>{w.start.replace("T"," ")} – {w.end.replace("T"," ")} · {w.source} · {w.lines.map(l=>l.description).join(", ")}</p>
     {status==="Open"&&<p>{missing.length?"Awaiting allocation · "+missing.map(l=>l.description).join(", "):materials.length?"Materials reserved · verify pickup":"No materials selected"} {w.pickup&&" · "+w.pickup+" · "+w.reference}</p>}
     {w.site===undefined&&<small>Older order without a saved address. Open Calendar for the current job address.</small>}
     <WorkOrders {...sale} only={w.id} address="Verify address in Sales"/>
   </section>)}
   <small>Open orders are prepared only. Printing does not send email, change calendars or close CRM tasks.</small>
 </div></main>;
}
