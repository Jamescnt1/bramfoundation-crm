"use client";
import {useState} from "react";
import {useSession} from "./Session";
import {parseCatalog,exportCatalog} from "./catalog";

export default function CatalogFiles(){
 const {directory,update}=useSession();
 const [vendor,setVendor]=useState("");
 const [text,setText]=useState("");
 const [message,say]=useState("");
 const [file,choose]=useState<File>();
 const matching=directory.products.filter(p=>p.kind==="Material"&&p.vendor===vendor.trim());
 let preview:ReturnType<typeof parseCatalog>|undefined,problem="";
 if(text)try{preview=parseCatalog(text,vendor,directory.products)}catch(e){problem=(e as Error).message}
 function download(){
   try{
     const csv=exportCatalog(matching);
     const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
     a.download=(vendor.trim()||"Template")+" QFloors Catalog.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
   }catch(e){say((e as Error).message)}
 }
 return <section><h2>Vendor catalog CSV</h2>
   <p>Sun Stone / QFloors · 33 columns. Select or type a vendor, then preview before applying. Zero retail prices preserve an existing selling price.</p>
   <label>Vendor <input list="catalog-vendors" value={vendor} onChange={e=>{setVendor(e.target.value);setText("");say("")}}/></label>
   <datalist id="catalog-vendors">{directory.vendors.map(v=><option key={v}>{v}</option>)}</datalist>
   <input aria-label="Catalog CSV" type="file" accept=".csv" onChange={e=>{choose(e.target.files?.[0]);setText("");say("")}}/>
   <button disabled={!file||!vendor.trim()} onClick={async()=>{
     if(!file)return;
     try{
       if(file.size>1500000)throw Error("Split this catalog into smaller files.");
       const bytes=await file.arrayBuffer();
       let value:string;
       try{value=new TextDecoder("utf8",{fatal:true}).decode(bytes)}catch{value=new TextDecoder("windows-1252").decode(bytes)}
       if(!value.trim())throw Error("Empty catalog");
       setText(value);say("");
     }catch(e){say((e as Error).message)}
   }}>Preview import</button>{" "}
   <button onClick={download}>{matching.length?"Export "+matching.length+" rows":"Download template"}</button>
   {problem&&<p role="alert">{problem}</p>}
   {preview&&<div>
     <p>{preview.result.length} rows · {preview.added} new · {preview.result.length-preview.added} matched · {preview.result.filter(p=>p.heading).length} style headings · {preview.result.filter(p=>p.dropped).length} dropped</p>
     <p>Headings and dropped products stay out of Sales. Blank SKUs receive internal IDs. Zero-price items require pricing at entry.</p>
     <div style={{maxHeight:250,overflow:"auto"}}><table><thead><tr>{["Style","Color","SKU","Unit","Cost","Retail","Status"].map(t=><th key={t}>{t}</th>)}</tr></thead>
       <tbody>{preview.result.map(p=><tr key={p.sku}><td>{p.description}</td><td>{p.color}</td><td>{p.sku}</td><td>{p.unit}</td><td>{p.cost}</td><td>{p.sell}</td><td>{p.dropped?"Dropped":p.heading?"Heading":Number(p.sell)?"Active":"Price needed"}</td></tr>)}</tbody></table></div>
     <button onClick={()=>{
       if(!preview||!window.confirm("Apply "+preview.result.length+" rows to "+preview.vendor+"? Matched catalog costs will be updated."))return;
       const next={...directory,products:preview.merged,vendors:[...new Set([...directory.vendors,preview.vendor])]};
       if(JSON.stringify(next).length>1800000){say("Import exceeds current storage capacity.");return}
       update(next);setText("");say("Catalog staged. Save FMS changes to retain it.");
     }}>Apply catalog</button>
   </div>}
   <p role="status">{message}</p>
 </section>;
}
