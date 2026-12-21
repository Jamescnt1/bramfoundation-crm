import Papa from "papaparse";
import type {Product} from "./data";

export const columns="~~Manufacturer,Style Name,Style Number,Color Name,Color Number,SKU,Product Type,Pricing Units,Cut Costs,Roll Costs,Width/Quant-Carton,Backing,Retail Price,Is Promo,Start Promo Date,End Promo Date,Promo Cut Cost,Promo Roll Cost,Is Dropped,Retail Formula,Display Tags, Comments, Private Style,Private Color, Weight, Custom,Style UX,Style Care,Color Care,Display Online,Freight,Product URL,Barcode".split(",");
const norm=(s:string)=>s.trim().toUpperCase();
const unsafe=/^\s*[=+@-]/;
function internalKey(parts:string[]){
  let n=2166136261;
  for(const ch of JSON.stringify(parts.map(norm)))n=Math.imul(n^ch.charCodeAt(0),16777619);
  return "FMS-"+(n>>>0).toString(16).toUpperCase();
}
export function parseCatalog(text:string,vendor:string,existing:Product[]){
  vendor=vendor.trim();
  if(!vendor||vendor.length>120)throw Error("Enter a vendor name first.");
  const parsed=Papa.parse<string[]>(text.replace(/^\uFEFF/,""),{delimiter:",",skipEmptyLines:true});
  if(parsed.errors.length)throw Error(parsed.errors[0].message);
  const [header,...rows]=parsed.data;
  if(!header||header.length!==columns.length||columns.some((c,i)=>norm(c)!==norm(header[i])))throw Error("Expected the 33 Sun Stone / QFloors columns in template order.");
  if(!rows.length)throw Error("No catalog rows.");
  const seen=new Set<string>();
  let brand="";
  const result=rows.map((raw,i)=>{
    const fail=(why:string):never=>{throw Error("Row "+(i+2)+" · "+why)};
    if(raw.length!==33||raw.some(c=>c.length>4000||unsafe.test(c)))fail("Check column count, long fields or spreadsheet formulas.");
    const r=raw.map(c=>c.trim());
    brand=r[0]||brand;
    if(!brand||!r[1]||!r[7]||r[1].length>120||r[7].length>120)fail("Check manufacturer, style and unit.");
    const price=(k:number)=>{
      const v=r[k]||"0";
      if(!/^\d{1,7}(\.\d{1,2})?$/.test(v))fail("Check "+columns[k]);
      return v;
    };
    if(r[10]&&!/^\d+(\.\d+)?$/.test(r[10]))fail("Check carton quantity.");
    const sku=norm(r[5])||internalKey([vendor,brand,r[1],r[2],r[3],r[4]]);
    if(sku.length>120||seen.has(sku))fail("Duplicate or invalid SKU "+sku);
    seen.add(sku);
    const old=existing.find(p=>norm(p.sku)===sku);
    if(old&&(old.kind!=="Material"||norm(old.vendor??"")!==norm(vendor)||old.unit!==norm(r[7])))fail("SKU conflicts with a different vendor, type or unit: "+sku);
    const heading=!!r[0]&&!r[3]&&!r[5]&&rows[i+1]?.[0].trim()===""&&rows[i+1]?.[1].trim()===r[1];
    const retail=price(12);
    const product:Product={...old,sku:old?.sku??sku,brand,description:r[1],color:r[3],unit:norm(r[7]),vendor,kind:"Material",
      pack:r[10]||"1",cost:price(8),sell:Number(retail)===0&&old?.sell?old.sell:retail,freight:price(30),qf:raw,heading,dropped:r[18]==="1"};
    return product;
  });
  const merged=existing.map(p=>result.find(r=>r.sku===p.sku)??p);
  const added=result.filter(r=>!existing.some(p=>p.sku===r.sku));
  return {vendor,result,merged:merged.concat(added),added:added.length};
}
export function exportCatalog(products:Product[]){
  let last="";
  const rows=products.map(p=>{
    const row=p.qf?[...p.qf]:Array<string>(33).fill("");
    if(!p.qf){row[5]=p.sku;row[6]=p.productType??"";row[9]="0.00";row[13]=row[18]=row[19]=row[20]=row[29]="0"}
    if(row[0].trim()||last!==p.brand)row[0]=row[0].trim()===p.brand?row[0]:p.brand;
    last=p.brand;
    for(const [i,v] of [[1,p.description],[3,p.color??""],[7,p.unit],[8,p.cost],[10,p.pack??"1"],[12,p.sell],[30,p.freight??"0"]] as const){
      if(row[i].trim()!==v)row[i]=v;
    }
    if(row.some(c=>unsafe.test(c)))throw Error("Remove leading formula characters before exporting.");
    return row;
  });
  return Papa.unparse([columns,...rows],{newline:"\r\n"})+"\r\n";
}
