"use client";
import Payables from "./BillRegister";
import CatalogFiles from "./CatalogFiles";
import {materialsStyles} from "./styles";
import {useState} from "react";
import {useSession} from "./Session";
import type {Product} from "./data";
import {financials} from "../estimating/book";

const blank:Product={sku:"",brand:"",unit:"SF",description:"",kind:"Material",sell:"",cost:"",pack:"1",waste:"0",freight:"0"};
const accounts=["Materials revenue","Labor revenue","Freight revenue","Inventory","Cost of goods sold","Installer costs","Sales tax payable","Accounts receivable","Accounts payable"];
function exportCsv(name:string,rows:string[][]){
  const text=rows.map(row=>row.map(v=>'"'+(/^[\s]*[=+@-]/.test(v)?"'":"")+v.replaceAll('"','""')+'"').join(",")).join("\r\n");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));
  a.download=name+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export default function DirectoryPage({accounting=false}:{accounting?:boolean}) {
  const {ready}=useSession();
  return <main className="p-4 sm:p-6">
    <div className="materials">
      <style>{materialsStyles}</style>
      <header><div>
        <small>FOUNDATION · FMS BETA</small>
        <h1>{accounting ? "Accounting" : "Products & Vendors"}</h1>
        <p>{accounting ? "Match vendor bills to purchase orders, record payments and review accountant exports." : "Manage vendors, product pricing, labor and installer rates."}</p>
      </div></header>
      {ready ? <Directory accounting={accounting}/> : <p>Waiting for saved FMS records…</p>}
    </div>
  </main>;
}

function Directory({accounting=false}:{accounting?:boolean}){
  const {directory:d,update,jobs}=useSession();
  const [p,edit]=useState(blank);
  const [key,choose]=useState("");
  const [area,measure]=useState("");
  const [margin,target]=useState("");
  const [notice,say]=useState("");
  const material=p.kind==="Material";
  const pack=Number(p.pack||1);
  const boxes=Math.ceil(Number(area)*(100+Number(p.waste||0))/(100*pack)-1e-9);
  function field(k:keyof Product,label:string,numeric=false,required=false){
    return <label>{label}<input maxLength={120} disabled={!!key&&["unit","sku"].includes(k)} required={required} type={numeric?"number":"text"} step={k==="pack"?0.001:0.01} min={k==="pack"?0.001:0} max={9999999} value={String(p[k]??"")} onChange={e=>edit({...p,[k]:e.target.value})}/></label>
  }
  if(accounting)return <><Payables/><section><h2>Account mapping · Review only</h2>
    <p>Map accounts with your accountant before importing. Exports are summaries, not journal entries. No posting or tax filing.</p>
    {accounts.map(a=><label key={a} className="block">{a} <input placeholder="QuickBooks account" value={d.accounts[a]??""} onChange={e=>update({...d,accounts:{...d.accounts,[a]:e.target.value}})}/></label>)}
    <button onClick={()=>exportCsv("account-map",[["Category","QuickBooks account"],...accounts.map(a=>[a,d.accounts[a]??""])])}>Export mapping</button>{" "}
    <button onClick={()=>exportCsv("job-review",[["Job ID","Job","Contracted USD","Invoiced USD","Estimated direct cost USD","Tax USD"],...Object.entries(jobs).map(([id,j])=>{
      const f=financials(j.book.docs);return [id,j.name,...[f.total,f.billed,f.direct,f.total-f.revenue].map(n=>(n/100).toFixed(2))]
    })])}>Export job summaries</button></section></>;
  return <>
    <CatalogFiles/>
    <section><h2>Vendors</h2>
      <form onSubmit={e=>{e.preventDefault();const vendor=String(new FormData(e.currentTarget).get("vendor")).trim();
        if(vendor&&!d.vendors.some(x=>x.toLowerCase()===vendor.toLowerCase())){update({...d,vendors:[...d.vendors,vendor]});e.currentTarget.reset()}}}>
        <input required maxLength={120} name="vendor" placeholder="Vendor name"/><button>Add vendor</button></form>
      <p>{d.vendors.join(" · ")}</p>
    </section>
    <section><h2>Products & labor</h2>
      <p>Select a record to update future prices. Saved job lines keep their original prices.</p>
      <select aria-label="Catalog entry" value={key} onChange={e=>{choose(e.target.value);edit(d.products.find(x=>x.sku===e.target.value)??blank);say("")}}>
        <option value="">New record</option>{d.products.map(x=><option key={x.sku} value={x.sku}>{x.sku} · {x.description} · ${x.sell}/{x.unit}</option>)}
      </select>
      <form onSubmit={e=>{e.preventDefault();
        const item={...p,sku:p.sku.trim().toUpperCase(),description:p.description.trim(),unit:p.unit.trim().toUpperCase()};
        if(!item.sku||!item.description||!item.unit||(!key&&d.products.some(x=>x.sku===item.sku))){say("Check required fields and use a unique SKU.");return}
        update({...d,products:key?d.products.map(x=>x.sku===key?item:x):[...d.products,item]});say(item.sku+" updated. Save FMS changes to retain it.");edit(blank);choose("");
      }}>
        <select aria-label="Type" disabled={!!key} value={p.kind} onChange={e=>edit({...blank,kind:e.target.value as Product["kind"]})}><option>Material</option><option>Labor</option></select>
        {field("sku","SKU",false,true)}{field("description","Style / service",false,true)}{field("unit","Unit",false,true)}
        {material&&<><select aria-label="Vendor" value={p.vendor??""} onChange={e=>edit({...p,vendor:e.target.value})}><option value="">Vendor</option>{d.vendors.map(v=><option key={v}>{v}</option>)}</select>
        {field("brand","Manufacturer")}{!p.qf&&field("productType","QFloors product type")}{field("color","Color")}{field("pack","Units per carton",true)}{field("waste","Waste %",true)}{field("freight","Freight / unit",true)}{field("accessories","Related SKUs")}</>}
        {field("cost",material?"Dealer cost":"Standard pay",true,true)}
        <label>Margin %<input type="number" min="0" max="99.99" step="0.01" value={margin} onChange={e=>target(e.target.value)}/></label>
        <button type="button" disabled={!p.cost||!margin||Number(margin)>=100||Number(margin)<0} onClick={()=>edit({...p,sell:((Number(p.cost)+Number(p.freight||0))/(1-Number(margin)/100)).toFixed(2)})}>Calculate price</button>
        {field("sell","Sell / unit",true,true)}<button>{key?"Update":"Add"} record</button>
      </form>
      {material&&<label>Coverage calculator <input type="number" min="0" placeholder="Net units" value={area} onChange={e=>measure(e.target.value)}/> {area&&pack>0&&Number(area)>0&&<strong>{boxes} cartons · {Number((boxes*pack).toFixed(3))} {p.unit}</strong>}</label>}
      <p>Freight is included in the price suggestion. Enter actual freight separately on sales.</p>
      <p role="status">{notice}</p>
    </section>
    <section><h2>Installer rates</h2>
      <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);
        const rate={installer:String(f.get("installer")).trim(),sku:String(f.get("sku")),level:String(f.get("level")).trim(),pay:String(f.get("pay"))};
        if(rate.installer&&rate.level)update({...d,rates:[...d.rates.filter(x=>x.installer!==rate.installer||x.sku!==rate.sku||x.level!==rate.level),rate]})}}>
        <input required maxLength={120} name="installer" placeholder="Installer / crew"/>
        <select required name="sku"><option value="">Labor SKU</option>{d.products.filter(x=>x.kind==="Labor").map(x=><option key={x.sku}>{x.sku}</option>)}</select>
        <input required maxLength={120} name="level" placeholder="Rate level"/>
        <input required type="number" min="0" step=".01" name="pay" placeholder="Unit pay"/>
        <button>Set rate</button>
      </form>
      {d.rates.map(r=><p key={JSON.stringify(r)}>{r.installer} · {r.sku} · {r.level} · ${r.pay}</p>)}
    </section>
  </>;
}
