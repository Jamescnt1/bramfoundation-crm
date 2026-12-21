"use client";
import {crews} from "./approval";
import {useState,useId} from "react";
import {createPortal} from "react-dom";
import {useSession} from "../materials/Session";
import type {Work} from "../materials/data";
import type {Doc} from "./book";
import {calculate,type Line} from "./estimate";

const dollars=(n:number)=>(n/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
export default function WorkOrders({job,source,docs,name,address,only}:{only?:string;job:string;source:Doc;docs:Doc[];name:string;address:string}){
 const {directory,update,stock}=useSession();
 const list=useId();
 const [picked,select]=useState<Line[]|null>(null);
 const [assigned,assign]=useState<string|null>(null);
 const [error,report]=useState("");
 const [print,view]=useState<Work|null>(null);
 const saved=directory.work.filter(w=>w.job===job&&w.source===source.id);
 const closure=(w:Work)=>directory.closures?.find(c=>c.order===w.id);
 const active=saved.filter(w=>closure(w)?.status!=="Cancelled");
 const removed=(l:Line)=>docs.some(d=>d.source===source.id&&d.credit&&d.lines.some(x=>x.id===l.id));
 const labor=source.lines.filter(l=>l.kind==="Labor"&&!removed(l)&&!active.some(w=>w.lines.some(x=>x.id===l.id)));
 const materials=source.lines.filter(l=>l.kind==="Material"&&!removed(l));
 const orders=stock.orders.filter(o=>materials.some(l=>o.key===JSON.stringify([job,source.id,l.id])));
 const groups=crews(labor);
 const first=source.planned?groups[0]:undefined;
 const lines=picked??first??[];
 const crew=assigned??first?.[0].crew??"";
 if(!labor.length&&!saved.length)return null;
 function change(line:Line,patch:Partial<Line>){select(lines.map(l=>l.id===line.id?{...l,...patch}:l))}
 const today=new Date().toLocaleDateString("sv-SE");
 function finish(w:Work,status:"Completed"|"Cancelled",completedOn?:string){
   const note=window.prompt(status==="Cancelled"?"Reason for cancellation? Labor will be available to reassign.":"Confirm actual installation completion. Enter verification details for "+completedOn+".")?.trim();
   if(!note||note.length>4000||closure(w))return;
   if(window.confirm(status+" · "+w.id+" · "+w.crew+"? This entry is permanent. No invoice or payment will be posted.")){
     update({...directory,closures:[...directory.closures??[],{order:w.id,status,note,completedOn}]});
   }
 }
 const content=<>
   {saved.filter(w=>!only||only===w.id).map(w=>{
     const changed=w.lines.some(removed)||source.lines.some(l=>w.materials?.includes(l.id)&&removed(l));
     const end=closure(w);
     return <div key={w.id} className="flex flex-wrap items-center gap-2 py-2">
       {!only&&<span>{w.id} · {w.crew} · {w.phase} · {w.start.replace("T"," ")}</span>}
       {end&&<span>{end.status} {end.completedOn} · {end.note}</span>}
       {changed?<strong>Scope changed · review required</strong>:end?.status!=="Cancelled"&&<button onClick={()=>view(w)}>Installer copy</button>}
       {!end&&<>
         {!changed&&<form onSubmit={e=>{e.preventDefault();finish(w,"Completed",String(new FormData(e.currentTarget).get("completedOn")))}}>
           <label>Completed on <input name="completedOn" type="date" required max={today} defaultValue={today}/></label>
           <button>Confirm completion</button>
         </form>}
         <button onClick={()=>finish(w,"Cancelled")}>Cancel order</button>
       </>}
     </div>
   })}
   {!only&&!!labor.length&&<form key={JSON.stringify(labor.map(l=>l.id))} className="commands flex flex-wrap items-center gap-3 py-3 [&_input]:max-w-full [&_input]:rounded-md [&_input]:border [&_input]:p-2 [&_label]:flex [&_label]:items-center [&_label]:gap-2" onSubmit={e=>{
     e.preventDefault();
     try{
       const form=new FormData(e.currentTarget);
       const field=(key:string)=>String(form.get(key)??"").trim();
       if(!lines.length||!crew.trim()||!field("phase")||field("start")>=field("end"))throw Error("Select labor, crew and phase, then check start and end.");
       if(!!field("pickup")!==!!field("reference"))throw Error("Enter both pickup location and reference, or leave both blank.");
       if(lines.some(l=>!labor.some(x=>x.id===l.id)))throw Error("Labor scope changed. Review the selected lines.");
       const estimate=calculate(labor.filter(l=>lines.some(x=>x.id===l.id))).direct;
       const total=calculate(lines).direct;
       if(!window.confirm("Estimated pay "+dollars(estimate)+". Approve "+dollars(total)+" installer pay for "+crew+"? This locks these lines. No message will be sent."))return;
       const order={site:address,instructions:field("instructions"),materials:form.getAll("material").map(String),id:"WO-"+(directory.work.length+1),job,source:source.id,crew:crew.trim(),phase:field("phase"),start:field("start"),end:field("end"),pickup:field("pickup"),reference:field("reference"),lines};
       update({...directory,work:[...directory.work,order]});
       report("");select(null);assign(null);e.currentTarget.reset();view(order);
     }catch(err){report((err as Error).message)}
   }}>
     {source.planned&&<div className="flex w-full flex-wrap items-center gap-2">
       <strong>Drafts</strong>
       {groups.map((group,i)=><button type="button" key={group[0].id} className="foundation-secondary-action px-3 py-2" onClick={e=>{
         if(picked&&!window.confirm("Replace the current draft selection and unsaved pay edits?"))return;
         const form=e.currentTarget.form!;
         form.reset();
         select(group);assign(group[0].crew);
         for(const field of ["phase","start","end"] as const)(form.elements.namedItem(field) as HTMLInputElement).value=group[0][field];
         report("");
       }}>{i+1} · {group[0].phase||"Phase needed"} · {group[0].crew||"Crew needed"} · {group.length} lines</button>)}
     </div>}
     <datalist id={list}>{[...new Set([...directory.rates.map(r=>r.installer),...directory.work.map(w=>w.crew)])].map(c=><option key={c}>{c}</option>)}</datalist>
     <input list={list} required maxLength={120} aria-label="Installer" placeholder="Installer / crew" value={crew} onChange={e=>assign(e.target.value)}/>
     <input required maxLength={120} name="phase" defaultValue={first?.[0].phase} placeholder="Phase"/>
     <label>Start<input style={{width:205}} type="datetime-local" name="start" defaultValue={first?.[0].start} required/></label>
     <label>End<input style={{width:205}} type="datetime-local" name="end" defaultValue={first?.[0].end} required/></label>
     <input className="w-full" name="instructions" maxLength={2000} placeholder="Installer instructions · printed on crew copy"/>
     {!!materials.length&&<fieldset className="w-full"><legend>Include material on installer copy · full sale-line quantities</legend>
       {materials.map(l=><label key={l.id}><input type="checkbox" name="material" value={l.id}/>{l.description} · {l.sku} · {l.quantity} {l.unit}</label>)}
     </fieldset>}
     {orders.map(o=><span key={o.id}>{o.id} · {o.vendor} · {o.sku} · {o.reference||"Awaiting confirmation"}</span>)}
     <input maxLength={300} name="pickup" placeholder="Pickup location"/>
     <input maxLength={300} name="reference" placeholder="Pickup reference"/>
     {labor.map(l=>{
       const chosen=lines.find(x=>x.id===l.id);
       const original=calculate([l]);
       return <div key={l.id} className="w-full">
         <label><input type="checkbox" checked={!!chosen} onChange={()=>select(chosen?lines.filter(x=>x!==chosen):[...lines,{...l}])}/>
         {l.description} · {l.quantity} {l.unit} · Sell {dollars(original.total)} · Estimated pay {dollars(original.direct)}</label>
         {chosen&&<>
           <select aria-label="Pay basis" value={chosen.basis} onChange={e=>change(l,{basis:e.target.value as Line["basis"],cost:""})}><option value="unit">Unit pay</option><option value="total">Fixed pay</option></select>
           <input aria-label="Approved pay" required type="number" step=".01" min="0" value={chosen.cost} onChange={e=>change(l,{cost:e.target.value})}/>
           {directory.rates.filter(r=>r.sku===l.sku&&r.installer===crew).map(r=><button type="button" key={r.level} onClick={()=>change(l,{cost:r.pay,basis:"unit"})}>{r.level} · ${r.pay}</button>)}
         </>}
       </div>
     })}
     <button className="foundation-primary-action px-4 py-2">Prepare work order</button>
     <span>Scheduling reference only. No calendar or dispatch update.</span>
     {error&&<p role="alert">{error}</p>}
   </form>}
   {print&&createPortal(<>
     <style>{`.woCopy{padding:30px;color:#142e43;background:white;font:15px/1.6 system-ui}.woCopy h2{font-size:24px}.woCopy p{padding:12px 0;border-bottom:1px solid #ccc}.woCopy button{padding:8px;background:#16554d;color:white;margin:10px}#woPrint{display:none}@media print{body:has(>#woPrint)>:not(#woPrint),.woCopy::backdrop{display:none!important}#woPrint{display:block}}`}</style>
     <dialog className="woCopy" style={{margin:"auto"}} ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>view(null)}>
       <Copy order={print} name={name} address={print.site??address} materials={source.lines.filter(l=>print.materials?.includes(l.id))}/>
       <button onClick={()=>window.print()}>Print / Save PDF</button><button onClick={()=>view(null)}>Close</button>
     </dialog>
     <div id="woPrint" className="woCopy"><Copy order={print} name={name} address={print.site??address} materials={source.lines.filter(l=>print.materials?.includes(l.id))}/></div>
   </>,document.body)}
 </>;
 if(only)return content;
 return <details className="rounded-xl border border-gray-200 bg-white p-4">
   <summary className="cursor-pointer font-semibold text-primary">{source.id} · Installer work orders · {active.filter(w=>!closure(w)).length} prepared · {labor.length} unassigned lines</summary>
   {content}
 </details>
}
function Copy({order:w,name,address,materials}:{materials:Line[];order:Work;name:string;address:string}){
 return <><h2>Bram Flooring · Work order {w.id}</h2><p>{name} · {address}</p>
 <p>{w.crew} · {w.phase}<br/>{w.start.replace("T"," ")} – {w.end.replace("T"," ")}</p>
 <p>Pickup · {w.pickup||"Unspecified"}<br/>Reference · {w.reference||"Unspecified"}</p>
 {w.instructions&&<p>{w.instructions}</p>}
 {!!materials.length&&<><strong>Materials</strong>{materials.map(l=><p key={l.id}>{l.sku} · {l.description} · {l.quantity} {l.unit}</p>)}</>}
 <strong>Labor</strong>
 {w.lines.map(l=><p key={l.id}>{l.description} · {l.quantity} {l.unit} · {dollars(calculate([l]).direct)}</p>)}
 <strong>Installer pay {dollars(calculate(w.lines).direct)}</strong></>;
}
