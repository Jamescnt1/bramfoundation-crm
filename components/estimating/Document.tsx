"use client";

import { useState } from "react";
import { blank, calculate, type Line } from "./estimate";

type Product = Pick<Line,"description"|"unit"|"sell"|"cost"|"kind"> & { sku:string; brand:string };
export const catalog: Product[] = [
  {sku:"LVP-401",brand:"North Ridge",description:"Harbor Oak · Natural, 7 in. plank",unit:"SF",sell:"4.50",cost:"2.75",kind:"Material"},
  {sku:"LVP-405",brand:"North Ridge",description:"Harbor Oak · Driftwood, 7 in. plank",unit:"SF",sell:"4.95",cost:"3.10",kind:"Material"},
  {sku:"CPT-212",brand:"Meadow",description:"Soft Loop · Sandstone, 12 ft roll",unit:"SY",sell:"29.95",cost:"18.00",kind:"Material"},
  {sku:"TIL-621",brand:"Vale",description:"Porcelain · Limestone, 12 × 24 in.",unit:"SF",sell:"6.25",cost:"3.85",kind:"Material"},
  {sku:"TRM-401",brand:"North Ridge",description:"T-molding · Natural Oak",unit:"EA",sell:"42",cost:"23",kind:"Material"},
  {sku:"ADH-004",brand:"Bond",description:"Pressure-sensitive adhesive · 4 gal",unit:"EA",sell:"135",cost:"92",kind:"Material"},
  {sku:"LAB-101",brand:"Bram",description:"Install LVP",unit:"SF",sell:"2.50",cost:"1.50",kind:"Labor"},
];
const money = (n:number) => (n/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
type Props = {
  lines:Line[];
  value?:ReturnType<typeof calculate>;
  add:(line:Line)=>void;
  children:(notes:React.ReactNode)=>React.ReactNode;
  standalone:boolean;
  items?:Product[];
  entry?:{notes:string;setNotes:(v:string)=>void;locked:boolean};
};
export default function Document({lines,value,add,children,standalone,entry,items=catalog}:Props) {
  const [query,search] = useState("");
  const [invoice,toggle] = useState(false);
  const [info,set] = useState(standalone ? {
    "Customer":"Sample Residence", "Billing address":"100 Example Lane",
    "Job site":"100 Example Lane", "Project":"Main floor renovation",
    "Document no.":"10482", "Date":"2026-12-21", "Notes":"Includes floor preparation and installation. Final quantities subject to field measurement."
  } : {Customer:"","Billing address":"","Job site":"","Project":"","Document no.":"",Date:"",Notes:""});
  const matches = items.filter(p=>[p.brand,p.sku,p.description,p.kind].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const visible = lines.map((line,i)=>({line,i})).filter(({line})=>!["Overhead","Tax"].includes(line.kind));
  const canPrint = value && visible.length > 0;
  return <div className="fms">
    <style>{css}</style>
    <div className="tools">
      {standalone ? <>
      <div className="bar mast"><strong>Foundation <em>FMS</em></strong><b>Sales</b><span>Practice only · Refresh resets edits</span>
        <button onClick={()=>toggle(!invoice)} type="button">{invoice?"Show estimate":"Show draft invoice"}</button>
        {standalone && <button className="primary" type="button" disabled={!canPrint} onClick={()=>window.print()}>Print / Save PDF</button>}
      </div>
      <div className="record">
        {([["Sold to","Customer","Billing address"],["Job site","Project","Job site"],[invoice?"Draft invoice":"Estimate","Document no.","Date"]] as const).map(([title,...keys])=>
          <section key={title}><div className="caps">{title}</div>
            {keys.map(k=><label key={k}>{k}<input type={k==="Date"?"date":"text"} value={info[k]} onChange={e=>set({...info,[k]:e.target.value})}/></label>)}
          </section>)}
      </div>
      </> : null}
      {!entry?.locked &&       <details><summary>+ Add from catalog · {items.length} items</summary>
        <input aria-label="Search catalog" placeholder="Search SKU, brand, style or color" value={query} onChange={e=>search(e.target.value)}/>
        {!matches.length && <p>No matches. Add a catalog record in Materials or enter a custom line.</p>}
        {matches.map(p=><div className="bar item" key={p.sku}><strong>{p.sku}</strong><span>{p.brand} · {p.description}</span>
          <button type="button" onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");search("");add({...blank(crypto.randomUUID()),...p});}}>Add · ${p.sell}/{p.unit}</button></div>)}
      </details>}
    </div>
    {children(<label className="fms-private remarks">Customer notes<textarea rows={2} value={entry?.notes??info.Notes} onChange={e=>entry?entry.setNotes(e.target.value):set({...info,Notes:e.target.value})}/></label>)}
    {standalone && <article className={canPrint?"paper":"paper incomplete"}>
      <header><div><b className="logo">BRAM</b><div className="caps">Flooring</div></div>
        <div className="right"><h2>{invoice?"Draft invoice":"Estimate"}</h2>
          <div>#{info["Document no."]} · {info.Date}</div><small>Sample · No payment due</small></div>
      </header>
      <div className="addresses"><div><div className="caps">Bill to</div><strong>{info.Customer}</strong><br/>{info["Billing address"]}</div>
      <div><div className="caps">Installation site</div><strong>{info.Project}</strong><br/>{info["Job site"]}</div></div>
      <table><thead><tr><th>Product / service</th><th>Qty</th><th>Unit</th><th>Rate</th><th>Amount</th></tr></thead>
      <tbody>{visible.map(({line:l,i})=><tr key={l.id}>
        <td><strong>{l.description || "Untitled"}</strong><small>{[l.brand,l.sku || l.kind].filter(Boolean).join(" · ")}</small>
</td>
        <td>{l.quantity}</td><td>{l.unit}</td><td>{value?money(Math.round(Number(l.sell)*100)):"—"}</td><td>{value?money(value.rows[i].sell):"—"}</td>
      </tr>)}</tbody></table>
      {canPrint ? <div className="bottom"><div><div className="caps">Notes</div>{info.Notes}</div>
        <div><p>Subtotal <strong>{money(value.revenue)}</strong></p><p>Tax <strong>{money(value.tax)}</strong></p>
          <p className="total">Total <strong>{money(value.total)}</strong></p></div></div>
        : <p>Complete the estimate lines below to see totals.</p>}
      <footer>Thank you for choosing Bram Flooring.</footer>
    </article>}
  </div>;
}

const css = `
@media screen{.fms .paper{display:none}}
.fms{font:14px/1.5 system-ui;color:#163449;font-variant-numeric:tabular-nums}
.fms .bar,.fms header,.fms p{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.fms .bar{padding:10px 0}.fms .item{border-bottom:1px solid #d7e1e5}
.fms button,.fms input{padding:8px 12px;border:1px solid #bacbd3;border-radius:6px;background:white}
.fms button,.fms summary{cursor:pointer;font-weight:600}.fms button:hover{background:#def2ef;color:#064d48}
.fms button:disabled{opacity:.45}.fms input{width:100%;display:block;margin:5px 0}
.fms .primary,.fms .internal{background:#124e50;color:white}.fms .internal{padding:15px;border-radius:8px}
.fms summary{padding:9px 0;color:#12605d}.fms .fields{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.fms .paper{background:white;padding:clamp(12px,4vw,46px);margin:14px 0;border:1px solid #d8e0e5;box-shadow:0 6px 20px #1634490a;overflow-wrap:anywhere}
.fms header{border-bottom:3px solid #b98549;padding-bottom:20px}
.fms .logo{font: bold 36px Georgia;letter-spacing:3px}.fms .caps{font-size:11px;text-transform:uppercase;letter-spacing:2px;color:#16635e;font-weight:700;margin-bottom:6px}
.fms .right{text-align:right}.fms h2{font:30px Georgia;margin:0 0 5px}.fms small{display:block;color:#526878}
.fms .addresses,.fms .bottom{display:grid;grid-template-columns:1fr 1fr;gap:8%;padding:24px 0}
.fms table{width:100%;border-collapse:collapse;text-align:right}
.fms th{background:#163449;color:white;font-weight:500;print-color-adjust:exact}
.fms td,.fms th{padding:12px 8px;border-bottom:1px solid #dce4e8}
.fms td:first-child,.fms th:first-child{text-align:left;width:43%}
.fms .edit{padding:0;border:0;color:#106760;font-size:12px}
.fms p{padding:5px 0;margin:0}.fms .total{border-top:2px solid #163449;font-size:20px;margin-top:8px}
.fms footer{font:italic 16px Georgia;color:#16635e;border-top:1px solid #dce4e8;padding-top:18px}
@media screen and (max-width:640px){.fms .bottom,.fms .fields{grid-template-columns:1fr;gap:12px}.fms table{font-size:11px}.fms td,.fms th{padding:8px 2px}.fms td:first-child,.fms th:first-child{width:32%}.fms .logo{font-size:22px}.fms h2{font-size:20px}}

.fms .mast{padding:10px 16px;background:#132f45;color:white;border-radius:8px 8px 0 0}
.fms .mast strong{font-size:18px;letter-spacing:-.5px}.fms .mast em{font-style:normal;color:#79dec6}
.fms .mast b{padding:3px 14px;border-left:1px solid #557283}.fms .mast span{margin-right:auto;color:#ccdae4;font-size:12px}
.fms .mast button{padding:5px 12px;color:white;background:#25465f;border-color:#527287;font-size:13px}
.fms .mast button.primary{background:#137464;border-color:#137464}
.fms .mast button:hover{background:#116052}
.fms .record{display:grid;grid-template-columns:1fr 1fr .85fr;background:white;border:1px solid #cedbe1}
.fms .record section{padding:10px 16px;border-right:1px solid #dce5ea}
.fms .record label{display:grid;grid-template-columns:98px 1fr;align-items:center;color:#596f7c;font-size:12px}
.fms .record input{min-width:0;margin:2px 0;padding:4px 7px;background:#f1f5f7;border:1px solid transparent;border-radius:3px;color:#132f45;font-size:13px}
.fms .record label:first-of-type input{font-weight:650}
.fms .tools details{background:white;padding:0 16px;border:1px solid #cedbe1;border-top:0}
.fms .remarks{display:block;margin-top:12px;font-weight:600;color:#375468}
.fms .remarks textarea{display:block;width:100%;border:1px solid #cad9df;background:white;border-radius:5px;font-weight:400;padding:8px}
@media(max-width:850px){.fms .record{grid-template-columns:1fr}}
@media print{.fms .tools,.fms .internal,.fms .edit,.fms .incomplete,.fms-private{display:none!important}.fms .paper{box-shadow:none;border:0;margin:0;padding:0}.fms tr,.fms .bottom{break-inside:avoid}}
`;
