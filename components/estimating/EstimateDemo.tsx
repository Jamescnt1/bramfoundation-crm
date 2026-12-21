"use client";

import { useState } from "react";
import Document, { catalog } from "./Document";
import { blank, calculate, kinds, sample, type Line } from "./estimate";

const usd = new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"});
const money = (n?:number) => n === undefined ? "—" : usd.format(n/100);
const percent = (n?:number|null) => n == null ? "—" : n.toFixed(2)+"%";
function evaluate(lines:Line[]) {
  try { return {value:calculate(lines)}; }
  catch(error) { return {error:(error as Error).message}; }
}

type Entry = {items?:typeof catalog;lines:Line[];setLines:(lines:Line[])=>void;notes:string;setNotes:(notes:string)=>void;show:boolean;locked:boolean};
export default function EstimateDemo({standalone=false,entry}:{standalone?:boolean;entry?:Entry}) {
  const [local,setLocal] = useState<Line[]>(()=>standalone ? sample.map((l,i)=>i===0?{...l,...catalog[0]}:l) : []);
  const lines=entry?.lines??local;
  const setLines=entry?.setLines??setLocal;
  const [id,choose] = useState(standalone ? sample[0].id : "");
  const [localShow,setShow] = useState(true);
  const show=entry?.show??localShow;
  const [scope,setScope] = useState(false);
  const {value,error} = evaluate(lines);
  const index = lines.findIndex(l=>l.id===id);
  const current = lines[index];
  const rows = lines.map(l=>evaluate([l]).value);
  const selected = rows[index];

  function select(key:string) {
    if(key!==id) setScope(false);
    choose(key);
  }
  function update(line:Line,patch:Partial<Line>) {
    setScope(false);
    setLines(lines.map(l=>l.id===line.id?{...l,...patch}:l));
  }
  function add(line:Line) {
    setLines([...lines,line]);
    select(line.id);
    requestAnimationFrame(()=>document.getElementById("qty-"+line.id)?.focus());
  }
  function field(l:Line,key:"description"|"quantity"|"unit"|"sell"|"cost"|"crew"|"phase"|"start"|"end",title:string) {
    return <input aria-label={title} id={key==="quantity"?"qty-"+l.id:undefined}
      type={key==="start"||key==="end"?"datetime-local":"text"}
      inputMode={["quantity","sell","cost"].includes(key)?"decimal":"text"}
      placeholder={title} value={l[key]} onChange={e=>update(l,{[key]:e.target.value})}/>;
  }

  return <div className={standalone?"":"print:hidden"}>
    <Document items={entry?.items} entry={entry} lines={lines} value={value} standalone={standalone} add={add}>
      {notes=><>
      <style>{css}</style>
      <div className="fms-private entry">
        <div className="bar"><strong>Sales lines · {lines.length}</strong>
          {!entry && <button type="button" onClick={()=>setShow(!show)}>{show?"Hide job costing":"Show job costing"}</button>}
        </div>
        <div className={show?"columns":"wide"}>
          <section className="sales">
            <div className="scroll"><table>
              <thead><tr><th>Product / service</th><th>Qty</th><th>Unit</th><th>Price ($)</th><th>Amount</th><th aria-label="Remove"/>{show && <><th className="cost">Cost ($)</th><th className="cost">Line cost</th><th className="cost">Margin</th></>}</tr></thead>
              <tbody>{lines.map((l,i)=><tr key={l.id} className={l.id===id?"active":""}
                onFocus={()=>select(l.id)} onClick={()=>select(l.id)}>
                <td><div className="product"><b>{i+1}</b>{field(l,"description","Description")}</div>
                  <div className="meta"><select aria-label="Category" value={l.kind} onChange={e=>update(l,{
                    kind:e.target.value as Line["kind"],brand:undefined,sku:undefined,basis:"unit",cost:"",sell:""
                  })}>{kinds.map(k=><option key={k}>{k}</option>)}</select>{l.brand} {l.sku} {l.kind==="Labor" && [l.crew,l.phase].filter(Boolean).join(" · ")}</div>
                </td>
                <td>{field(l,"quantity","Quantity")}</td>
                <td>{field(l,"unit","Unit")}</td>
                <td>{l.kind==="Overhead"?"—":field(l,"sell","Price")}</td>
                <td><strong>{l.kind==="Overhead"?"Internal":money(rows[i]?.total)}</strong></td>
                <td><button type="button" aria-label={"Remove line "+(i+1)} onClick={e=>{
                  e.stopPropagation();
                  const rest=lines.filter(item=>item.id!==l.id);
                  setLines(rest);
                  select(rest[Math.min(i,rest.length-1)]?.id??"");
                }}>×</button></td>
                {show && <>
                  <td className="cost">{l.kind==="Tax"?"—":<>{field(l,"cost","Cost")}<small>{l.basis==="total"?"Fixed":"per "+l.unit}</small></>}</td>
                  <td className="cost">{l.kind==="Tax"||!rows[i]?"—":money(rows[i].direct+rows[i].overhead)}</td>
                  <td className="cost">{percent(rows[i]?.margin)}</td>
                </>}
              </tr>)}</tbody>
            </table></div>
            <div className="lower"><div>{!entry?.locked&&<div className="actions"><button type="button" onClick={()=>add(blank(crypto.randomUUID()))}>+ Custom line</button>
              <button type="button" onClick={()=>add({...blank(crypto.randomUUID()),kind:"Labor"})}>+ Labor</button></div>}
            {error && <p role="alert">{error}</p>}
            {notes}</div><div className="summary">
              <p>Subtotal <b>{money(value?.revenue)}</b></p>
              <p>Tax <b>{money(value?.tax)}</b></p>
              <p className="total">Total <b>{money(value?.total)}</b></p>
            </div>
          </div>
          {show && <aside aria-label="Job costing">
            <div className="heading">Job costing <small>INTERNAL</small></div>
            <section aria-live="polite">
              <div className="caps">Current document</div>
              <p>Sales before tax <b>{money(value?.revenue)}</b></p>
              <p>Direct cost <b>{money(value?.direct)}</b></p>
              <p>Overhead <b>{money(value?.overhead)}</b></p>
              <p className="total">Total cost <b>{value?money(value.direct+value.overhead):"—"}</b></p>
              <p>Gross profit <b>{money(value?.gross)}</b></p>
              <p className="margin">Gross margin <b>{percent(value?.margin)}</b></p>
              <small>Gross margin excludes tax and overhead.</small>
              {!!value?.overhead && <p>After overhead <b>{money(value.netEstimate)}</b></p>}
            </section>
            {current && <section>
              <div className="caps">Line {index+1} · {current.kind}</div>
              <strong>{current.description || "Custom line"}</strong>
              {current.kind==="Tax"?<p>Tax is excluded from margin.</p>:<>
                <div className="pair">
                  <label>Cost basis<select value={current.basis} onChange={e=>update(current,{basis:e.target.value as Line["basis"],cost:""})}>
                    <option value="unit">Per {current.unit}</option><option value="total">Fixed total</option>
                  </select></label>
                  <label>{current.kind==="Labor"?"Installer pay":current.basis==="unit"?"Unit cost":"Fixed cost"} ($){field(current,"cost","Cost")}</label>
                </div>
                <p>Line cost <b>{selected?money(selected.direct+selected.overhead):"—"}</b></p>
                {current.kind!=="Overhead" && <p>Line margin <b>{percent(selected?.margin)}</b></p>}
              </>}
              {current.kind==="Labor" && <details><summary>Installer & schedule</summary>
                {field(current,"crew","Installer")}{field(current,"phase","Phase")}
                <label>Start{field(current,"start","Start")}</label><label>End{field(current,"end","End")}</label>
                <button type="button" disabled={!selected||!current.crew.trim()||!current.phase.trim()||!current.start} onClick={()=>setScope(!scope)}>Installer scope</button>
                {scope && selected && <div>{current.crew} · {current.phase}<br/>{current.start} – {current.end}<br/>{current.description} · {current.quantity} {current.unit}<br/>Pay {money(selected.direct)}</div>}
              </details>}
            </section>}
          </aside>}
          </section>
        </div>
      </div>
      </>}
    </Document>
  </div>;
}

const css = `
.entry{container-type:inline-size}
.entry .columns{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:18px;align-items:start}
.entry .sales,.entry aside{background:white;border:1px solid #d6e1e6;border-radius:10px;overflow:hidden;box-shadow:0 3px 10px #12345608}
.entry .scroll{overflow:auto}
.entry table{min-width:620px}
.entry td:first-child,.entry th:first-child{width:38%}
.entry td:nth-child(2),.entry td:nth-child(4){width:14%}
.entry td:nth-child(3){width:10%}
.entry td:nth-child(5){white-space:nowrap}
.entry td{padding:10px 5px}
.entry td input{text-align:right;padding:6px;border-color:transparent;background:transparent;margin:0}
.entry td:first-child input{text-align:left;font-weight:600}
.entry td input:hover,.entry tr.active input{background:white;border-color:#c7d9de}
.entry input:focus,.entry select:focus{outline:2px solid #16837c}
.entry tr.active{background:#e8f5f3;box-shadow:inset 3px 0 #16837c}
.entry td button{border:0;padding:4px 7px;background:transparent;font-size:17px}
.entry .meta,.entry .actions{display:flex;align-items:center;gap:10px;font-size:12px;color:#536c7d}
.entry .meta{padding:3px 6px}
.entry .actions{padding:14px;flex-wrap:wrap}
.entry .summary{max-width:340px;margin-left:auto;padding:15px 22px}
.entry aside{position:sticky;top:12px}
.entry aside section{padding:18px;overflow-wrap:anywhere}
.entry aside section+section{border-top:1px solid #d6e1e6;background:#f8fbfc}
.entry .heading{display:flex;justify-content:space-between;align-items:center;background:#104e50;color:white;font-size:18px;padding:12px 18px}
.entry .heading small{color:#d7f6f0;font-size:10px;letter-spacing:1px}
.entry .pair{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0 6px;font-size:13px}
.entry aside select{background:white;width:100%;padding:8px;border:1px solid #bacbd3;border-radius:6px;display:block;margin:5px 0}
.entry .margin{color:#106560;font-weight:bold}.entry .margin b{font-size:24px}
.entry [role=alert]{padding:12px;color:#942c20}
 .entry .columns{display:block}
.entry .bar{padding:7px 0}.entry button{font-size:13px;padding:5px 10px}
.entry .columns table{min-width:910px;table-layout:fixed}
.entry .columns :is(th,td):first-child{width:32%}
.entry .columns :is(th,td):nth-child(2){width:8%}
.entry .columns :is(th,td):nth-child(3){width:7%}
.entry .columns :is(th,td):nth-child(4){width:9%}
.entry .columns :is(th,td):nth-child(5){width:11%}
.entry .columns :is(th,td):nth-child(6){width:4%}
.entry .columns :is(th,td):nth-child(7){width:9%}
.entry .columns :is(th,td):nth-child(8){width:11%}
.entry .columns :is(th,td):nth-child(9){width:9%}
.entry .product{display:flex;gap:5px;align-items:center}
.entry .product b{min-width:25px;text-align:center;font-size:12px;color:#61808c}
.entry .meta{padding:0 0 0 36px;gap:6px;flex-wrap:wrap}
.entry .meta select{font-weight:600;color:#16635e}
.entry th{padding:8px;font-size:12px}
.entry td{padding:4px 6px;font-size:13px}
.entry td input{padding:3px 5px;min-width:0}
.entry th.cost{background:#106157}
.entry td.cost{background:#e4f4ee;color:#09564a;font-weight:600;overflow-wrap:anywhere}
.entry tr.active td.cost{background:#cceadf}
.entry td.cost small{padding-right:6px;font-size:11px;font-weight:400}
.entry .sales{display:grid;grid-template-columns:71% 29%;border-radius:6px}
.entry .wide .sales{display:block}
.entry .scroll{grid-column:1/-1}
.entry .lower{display:flex;flex-wrap:wrap;justify-content:space-between;align-content:flex-start}
.entry .summary{flex:1;min-width:210px;padding:12px 20px}
.entry aside{position:static;border-radius:0;background:#f2faf7;box-shadow:none;font-size:13px}
.entry aside section{padding:10px 14px}
.entry aside .heading{font-size:14px;padding:7px 14px}
.entry aside p,.entry .summary p{padding:3px 0}
.entry aside .total{font-size:16px}
.entry aside .pair{margin:5px 0}
.entry aside .pair input,.entry aside .pair select{padding:4px;margin:2px 0}
.entry aside section[aria-live]{background:#e4f4ee}
.entry .lower>div:first-child{flex:1.4;min-width:220px}
.entry .remarks{margin:0 14px 12px;font-size:12px}
.entry .remarks textarea{margin-top:5px;min-height:85px;font-size:13px}
.entry aside .margin b{font-size:20px}
.entry .actions{padding:12px}
@container(max-width:910px){.entry .sales{display:block}.entry aside{position:static}}
`;
