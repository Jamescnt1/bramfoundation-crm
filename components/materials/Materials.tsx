"use client";
import Directory from "./Directory";
import {liveFms} from "../../lib/features/job-sales";
import Link from "next/link";
import {useState} from "react";
import {catalog} from "../estimating/Document";
import {apply,balance,coverage,needs,received,type Action} from "./model";
import {useSession} from "./Session";


const qty=(n:number)=>(n/1000).toLocaleString("en-US",{maximumFractionDigits:3});
const tabs=["Requirements","Inventory","Purchase orders","Products & vendors","Accounting"] as const;
export default function Materials({jobId}:{jobId?:string}){
  const {jobs,stock,setStock,directory,ready:loaded}=useSession();
  const products=(liveFms?directory.products:catalog).filter(p=>p.kind==="Material");
  const [tab,select]=useState<typeof tabs[number]>(jobId?"Requirements":"Inventory");
  const [query,search]=useState("");
  const [status,notify]=useState("");
  if(!loaded)return <p>Waiting for saved FMS records…</p>;
  const all=needs(jobs);
  const rows=all.filter(n=>!jobId||n.job===jobId);
  const orders=stock.orders.filter(o=>!jobId||JSON.parse(o.key)[0]===jobId);
  const ready=rows.filter(n=>coverage(stock,all,n).held===n.required).length;
  function commit(action:Action,message:string){
    try{setStock(apply(stock,all,action));notify(message)}
    catch(e){notify((e as Error).message)}
  }
  function match(...fields:string[]){return fields.join(" ").toLowerCase().includes(query.trim().toLowerCase())}
  return <div className="materials">
    <style>{css}</style><datalist id="fms-vendors">{directory.vendors.map(v=><option key={v}>{v}</option>)}</datalist>
    <header><div><small>FOUNDATION · FMS BETA</small>
      <h1>{jobId?"Job materials":"Materials & Inventory"}</h1>
      <p>{liveFms?"Internal inventory · Purchase orders are not sent to vendors.":"Practice session · Reload resets all entries. No orders are sent."}</p></div>
      {jobId&&<Link href="/materials">All inventory →</Link>}
    </header>
    <div className="stats">
      <div>Ready lines<b>{ready} / {rows.length}</b></div>
      <div>Needs allocation or order<b>{rows.filter(r=>coverage(stock,all,r).gap>0).length}</b></div>
      <div>Open purchase orders<b>{orders.filter(o=>received(o)<o.quantity).length}</b></div>
      <div>Stocked SKUs · All jobs<b>{products.filter(p=>balance(stock,all,p.sku).physical>0).length}</b></div>
    </div>
    <div className="tools">{tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{select(t);search("");notify("")}}>{t}</button>)}
      <input aria-label="Search materials" placeholder="Search material or SKU" value={query} onChange={e=>search(e.target.value)}/>
    </div>
    {tab==="Products & vendors"&&<Directory/>}
    {tab==="Accounting"&&<Directory accounting/>}
    {status&&<p role="status">{status}</p>}
    {tab==="Requirements"&&<>
      {!rows.length&&<p>Approve a sale or change order with material lines in Sales to see requirements here. {jobId&&<Link href={`/leads/${jobId}?tab=sales`}>Open Sales</Link>}</p>}
      {rows.filter(r=>match(r.name,r.description,r.sku)).map(r=>{
        const {held,incoming,allocate,gap}=coverage(stock,all,r);
        const p=products.find(x=>x.sku===r.sku&&x.unit===r.unit);
        return <section key={r.key}>
          <small><Link href={`/leads/${r.job}?tab=materials`}>{r.name}</Link> · {r.doc} · {r.sku}</small>
          <h2>{r.description}</h2>
          <p>Required {qty(r.required)} {r.unit} · Reserved {qty(held)} · On order {qty(incoming)} · Uncovered {qty(gap)}</p>
          {!p?<strong>Check catalog SKU and unit before allocation.</strong>:<>
            {allocate>0&&<button onClick={()=>commit({type:"reserve",key:r.key,quantity:allocate},"Stock reserved for "+r.name)}>Reserve {qty(allocate)} {r.unit}</button>}
            {gap>allocate&&<form onSubmit={e=>{
              e.preventDefault();
              const vendor=String(new FormData(e.currentTarget).get("vendor")).trim();
              if(window.confirm("Create an internal PO for "+qty(gap-allocate)+" "+r.unit+" of "+r.sku+" from "+vendor+"?"))
                commit({type:"order",key:r.key,quantity:gap-allocate,vendor},"Internal PO created. See Purchase orders.");
            }}>
              <input list="fms-vendors" defaultValue={directory.products.find(x=>x.sku===r.sku)?.vendor} name="vendor" aria-label="Vendor" placeholder="Vendor" required/>
              <button>Create PO · {qty(gap-allocate)} {r.unit}</button>
            </form>}
            {held===r.required&&<strong>Ready · All material reserved</strong>}
          </>}
        </section>
      })}
    </>}
    {tab==="Inventory"&&<>
      <p>All jobs · Available stock excludes reservations. Only physical receipts increase on-hand quantities.</p>
      <div className="overflow-x-auto"><table><thead><tr><th>Material</th><th>SKU</th><th>Unit</th><th>On hand</th><th>Reserved</th><th>Available</th><th>Incoming</th></tr></thead>
      <tbody>{products.filter(p=>match(p.brand,p.description,p.sku)).map(p=>{
        const b=balance(stock,all,p.sku);
        const incoming=stock.orders.filter(o=>o.sku===p.sku).reduce((n,o)=>n+o.quantity-received(o),0);
        return <tr key={p.sku}><td>{p.description}<small>{p.brand}</small></td><td>{p.sku}</td><td>{p.unit}</td>
          <td>{qty(b.physical)}</td><td>{qty(b.held)}</td><td><strong>{qty(b.free)}</strong></td><td>{qty(incoming)}</td></tr>
      })}</tbody></table></div>
    </>}
    {tab==="Purchase orders"&&<>
      {!orders.length&&<p>Create an internal PO from a shortage under Requirements.</p>}
      {orders.filter(o=>match(o.id,o.vendor,o.sku,o.reference??"")).map(o=>{
        const need=all.find(n=>n.key===o.key);
        const left=o.quantity-received(o);
        return <section key={o.id}>
          <h2>{o.id} · {o.vendor} · {o.sku}</h2>
          <p>{need?.name} · Ordered {qty(o.quantity)} {need?.unit} · Received {qty(received(o))} · Outstanding {qty(left)}</p>
          {o.reference&&<p>Vendor reference {o.reference} · ETA {o.eta}</p>}
          {o.receipts.map(r=><small key={r.ref}>Receipt {r.ref} · {qty(r.quantity)}</small>)}
          {!need?<strong>Scope removed · Review outstanding order with vendor</strong>:!o.reference?
          <form onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);commit({type:"confirm",id:o.id,reference:String(data.get("reference")),eta:String(data.get("eta"))},"Confirmed. Stock unchanged.")}}>
            <input required name="reference" placeholder="Vendor reference" aria-label="Vendor reference"/>
            <label>ETA <input required name="eta" type="date"/></label><button>Confirm order</button>
          </form>:left>0?
          <form onSubmit={e=>{
            e.preventDefault();const data=new FormData(e.currentTarget);
            const quantity=Math.round(Number(data.get("quantity"))*1000);
            if(window.confirm("Confirm physical receipt of "+qty(quantity)+" "+need.unit+" for "+o.id+"?"))
              commit({type:"receive",id:o.id,ref:String(data.get("ref")),quantity},"Receipt recorded and reserved for "+need.name);
          }}>
            <input required name="ref" placeholder="Unique receipt ID" aria-label="Receipt ID"/>
            <input name="quantity" type="number" min="0.001" step="0.001" max={left/1000} required placeholder="Qty received" aria-label="Qty received"/>
            <button>Record receipt</button>
          </form>:<strong>Received in full</strong>}
        </section>
      })}
    </>}
  </div>;
}
const css=`
.materials{font:14px/1.5 system-ui;color:#193449;max-width:1450px;margin:auto}
.materials header,.materials .tools,.materials form,.materials .stats{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.materials header{background:#17394e;padding:20px;border-radius:12px;color:white;justify-content:space-between}
.materials h1{font-size:24px;font-weight:650}.materials h2{font-size:17px;font-weight:600}
.materials small{display:block;font-size:12px}.materials a{text-decoration:underline}
.materials .stats>div,.materials section{background:white;border:1px solid #d8e2e6;padding:15px;border-radius:9px;margin:12px 0;flex:1;min-width:140px}
.materials b{display:block;font-size:22px}.materials b,.materials strong{color:#086858}
.materials select,.materials input,.materials button{background:white;border:1px solid #c2d2dc;border-radius:6px;padding:8px 12px;max-width:100%}
.materials button{cursor:pointer;font-weight:600}.materials .tools input{margin-left:auto}
.materials button[aria-pressed=true],.materials section button{background:#0d695d;color:white}
.materials p,.materials form{margin:10px 0}.materials [role=status]{background:#e1f4ed;padding:10px}
.materials table{width:100%;background:white;border-collapse:collapse;font-variant-numeric:tabular-nums}
.materials td,.materials th{padding:12px;border-bottom:1px solid #dce5eb;white-space:nowrap;text-align:right}
.materials th{background:#e6eff5}.materials :is(th,td):first-child{text-align:left}
`;
