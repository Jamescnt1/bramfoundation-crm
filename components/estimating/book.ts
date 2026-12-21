import {calculate,type Line} from "./estimate";

export type Kind="EST"|"SO"|"CO"|"INV";
export type Doc={
  planned?:boolean;
  id:string; kind:Kind; title:string; notes:string; source?:string;
  status:"Draft"|"Superseded"|"Approved"|"Declined"|"Issued";
  lines:Line[]; credit?:boolean;
  origin?:string;
  charges?:Record<string,number>;
  payments?:{cents:number;time:string}[];
  created:string;
};
export type Book={docs:Doc[]; active:string};
export function createBook():Book {
  return {active:"EST-01",docs:[{id:"EST-01",kind:"EST",status:"Draft",title:"Estimate 1",lines:[],notes:"",created:""}]};
}
export function amount(doc:Doc){
  if(doc.charges)return Object.values(doc.charges).reduce((a,b)=>a+b,0);
  return calculate(doc.lines).total*(doc.credit?-1:1);
}
export function financials(docs:Doc[]){
  let paid=0,original=0,changes=0,billed=0,revenue=0,direct=0,overhead=0;
  for(const d of docs){
    if(d.kind==="INV"){if(d.status!=="Issued")continue;billed+=amount(d);paid+=paidAmount(d);continue;}
    if(d.status!=="Approved"||d.kind==="EST")continue;
    const sign=d.credit?-1:1;
    const totals=calculate(d.lines);
    if(d.kind==="SO")original+=totals.total;
    else changes+=sign*totals.total;
    revenue+=sign*totals.revenue;
    direct+=sign*totals.direct;
    overhead+=sign*totals.overhead;
  }
  const total=original+changes;
  if(![total,billed,direct+overhead,revenue].every(Number.isSafeInteger))throw Error("Job amount exceeds supported range.");
  const gross=revenue-direct;
  return {original,changes,billed,paid,outstanding:billed-paid,total,remaining:total-billed,revenue,direct,overhead,gross,
    margin:revenue?100*gross/revenue:null,netEstimate:gross-overhead};
}
export function available(docs:Doc[],doc:Doc){
  if(doc.status!=="Approved"||doc.credit||!["SO","CO"].includes(doc.kind))return [];
  const totals=calculate(doc.lines);
  const linked=docs.filter(d=>d.source===doc.id);
  return doc.lines.map((line,i)=>{
    const sell=totals.rows[i].sell;
    const removed=linked.some(d=>d.credit&&d.lines.some(l=>l.id===line.id));
    const billed=linked.reduce((sum,d)=>sum+(d.charges?.[line.id]??0),0);
    return {line,sell,billed,remaining:removed?0:sell-billed};
  }).filter(r=>r.remaining>0);
}
export function paidAmount(d:Doc){
  return (d.payments??[]).reduce((sum,p)=>sum+p.cents,0);
}
export type Action="Issue draft"|"Simulate payment"|"New estimate"|"Duplicate"|"Revise"|"Decline"|"Approve & convert"|"New change order"|"Approve change"|"Remove scope"|"Create invoice";
export function transition(book:Book,action:Action,charges:Record<string,number>={}):Book{
  const {docs,active}=book;
  const d=docs.find(x=>x.id===active)!;
  const draft=d.status==="Draft";
  const now=new Date().toISOString();
  const next=(kind:Kind,fields:Partial<Doc>,prior?:Doc["status"])=>{
    const num=docs.filter(x=>x.kind===kind).length+1;
    const id=kind+"-"+String(num).padStart(2,"0");
    const item:Doc={id,kind,title:id,notes:"",lines:[],status:"Draft",source:active,...fields,created:now};
    const updated=docs.map(x=>x===d&&prior?{...x,status:prior}:x).concat(item);
    financials(updated);
    return {docs:updated,active:id};
  };
  if(action==="Issue draft"&&draft&&d.kind==="INV"){
    const parent=docs.find(x=>x.id===d.source);
    if(!parent)throw Error("Choose approved scope to bill.");
    validate(d);
    const rows=available(docs,parent);
    const allocation:Record<string,number>={};
    for(const line of d.lines){
      if(line.kind==="Overhead")continue;
      const row=rows.find(r=>r.line.id===line.id);
      const cents=calculate([line]).total;
      if(!row||row.line.kind!==line.kind||row.line.description!==line.description||row.line.sku!==line.sku)
        throw Error("Load matching approved lines before issuing this invoice.");
      if(cents<=0||cents>row.remaining||allocation[line.id]!==undefined)
        throw Error("Each invoice line must be positive and within its remaining balance.");
      allocation[line.id]=cents;
    }
    const result:Book={...book,docs:docs.map(x=>x===d?{...x,status:"Issued",charges:allocation}:x)};
    financials(result.docs);
    return result;
  }
  if(action==="Simulate payment"&&d.kind==="INV"&&d.status==="Issued"){
    const cents=charges.payment;
    if(!Number.isSafeInteger(cents)||cents<=0||cents>amount(d)-paidAmount(d))
      throw Error("Enter a positive practice amount within the outstanding invoice balance.");
    return {...book,docs:docs.map(x=>x===d?{...x,payments:[...(x.payments??[]),{cents,time:now}]}:x)};
  }
  if(action==="New estimate")return next("EST",{source:undefined,title:"New estimate"});
  if(d.kind==="EST"){
    if(action==="Duplicate"||action==="Revise"&&draft)
      return next("EST",{title:d.title+(action==="Revise"?" · revision":" · copy"),notes:d.notes,lines:structuredClone(d.lines)},action==="Revise"?"Superseded":undefined);
    if(action==="Decline"&&draft)return {...book,docs:docs.map(x=>x===d?{...x,status:"Declined"}:x)};
    if(action==="Approve & convert"&&draft){
      validate(d);
      return next("SO",{title:d.title,lines:structuredClone(d.lines),notes:d.notes,status:"Approved"},"Approved");
    }
  }
  if(action==="New change order"&&d.kind==="SO")return next("CO",{title:"Additional scope"});
  if(action==="Approve change"&&d.kind==="CO"&&draft){
    if(!docs.some(x=>x.kind==="SO"&&x.id===d.source&&x.status==="Approved"))
      throw Error("Choose an approved sale for this change order.");
    validate(d);
    const result:Book={...book,docs:docs.map(x=>x===d?{...x,status:"Approved"}:x)};
    financials(result.docs);
    return result;
  }
  if(action==="Remove scope"||action==="Create invoice"){
    const open=available(docs,d);
    const keys=Object.keys(charges);
    if(!keys.length)throw Error("Select at least one line.");
    const lines=keys.map(key=>{
      const row=open.find(r=>r.line.id===key);
      const cents=charges[key];
      if(!row||!Number.isSafeInteger(cents)||cents<=0||cents>row.remaining)
        throw Error("Enter a positive amount within each line’s remaining balance.");
      if(action==="Remove scope"&&(row.billed||cents!==row.sell))
        throw Error("Only whole, unbilled lines can be removed.");
      return structuredClone(row.line);
    });
    return action==="Remove scope"
      ?next("CO",{title:"Removed scope",credit:true,lines,status:"Approved"})
      :next("INV",{title:"Progress billing",lines,charges:{...charges},status:"Issued"});
  }
  throw Error("This action is unavailable for the selected document.");
}
function validate(d:Doc){
  if(!d.title.trim()||amount(d)<=0||!d.lines.some(l=>l.kind!=="Tax"&&l.kind!=="Overhead"))
    throw Error("Enter a title and a positive sale with at least one product or service.");
}

export type Target="EST"|"CO"|"INV";

function portion(line:Line,cents:number):Line {
  const full=calculate([line]);
  if(full.total===cents)return {...line};
  return {...line,quantity:"1",unit:"PART",sell:(cents/100).toFixed(2),basis:"total",
    cost:(Math.round(full.direct*cents/full.total)/100).toFixed(2)};
}

export function remainingLines(docs:Doc[],source:Doc){
  return available(docs,source).map(r=>portion(r.line,r.remaining));
}

export function startDraft(book:Book,kind:Target,convert:boolean):Book{
  const {docs,active}=book;
  const from=docs.find(x=>x.id===active)!;
  const n=docs.filter(x=>x.kind===kind).length+1;
  const id=kind+"-"+String(n).padStart(2,"0");
  const sales=docs.filter(x=>x.kind==="SO");
  const scope=convert?(
    from.kind==="EST"?sales.find(x=>x.source===active):
    from.kind==="INV"?docs.find(x=>x.id===from.source):from
  ):undefined;
  const parent=scope?.kind==="SO"?scope: sales.find(x=>x.id===scope?.source);
  let lines=convert?from.lines.map(l=>from.charges?portion(l,from.charges[l.id]):{...l}):[];
  let source:string|undefined;
  if(kind==="CO")source=parent?.id??(sales.length===1?sales[0].id:undefined);
  if(kind==="INV"&&scope&&available(docs,scope).length){
    source=scope.id;
    if(from.kind!=="INV")lines=remainingLines(docs,scope);
  }
  const title=convert?from.title+" · copy":({EST:"Estimate",CO:"Change order",INV:"Invoice"})[kind]+" "+n;
  const item:Doc={id,kind,title,status:"Draft",source,origin:convert?active:undefined,
    lines,notes:convert?from.notes:"",created:new Date().toISOString()};
  return {docs:[...docs,item],active:id};
}
