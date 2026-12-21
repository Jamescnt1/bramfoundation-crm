import {readFileSync,writeFileSync} from "node:fs";
if(!process.cwd().match(/^\/(private\/)?tmp\/foundation-practice\.[a-zA-Z0-9]+$/))throw Error("Only in a temporary practice directory");
const mock=`
const employee={id:"demo-admin",role:"administrator",name:"Practice Admin",active:true,email:"admin@example.invalid",color:"#146b60",default_calendar_view:"week"};
const customer={id:"sample",full_name:"Practice Residence",address:"100 Example Lane",email:"owner@example.invalid",created_at:"2026-01-01T09:00:00Z"};
const jobs=["Main floor renovation","Upstairs carpet"].map((customer_name,i)=>({
 id:String(i+1),customer_name,customer_id:customer.id,customer,address:i?"200 Example Drive":"100 Example Lane",
 qfloors_job_number:"DEMO-"+(i+1),salesperson:"Sample rep",status:"New Lead",lead_source:"Showroom",installation_required:true,
 created_at:"2026-01-01T09:00:00Z",updated_at:"2026-01-01T09:00:00Z",
 project_contact:{first_name:"Sample",last_name:"Owner",email:"project@example.invalid"},
 job_site_contact:{first_name:"Site",last_name:"Manager",email:"site@example.invalid"}
}));
const empty=async()=>[];
export const practice={
 getCurrentEmployee:async()=>employee,requireEmployee:async()=>employee,getActiveEmployees:async()=>[employee],
 getGrantedPermissions:async()=>new Set(),getCompanySettings:async()=>({company_name:"Bram · Local practice"}),
 getCustomerById:async id=>id===customer.id?customer:null,getCustomers:async()=>[customer],
 getJobs:async()=>jobs,getJobById:async id=>jobs.find(j=>j.id===id),getJobsByCustomerId:async()=>jobs,
 getJobConversation:async()=>null,
};
export default new Proxy(practice,{get:(obj,k)=>obj[k]??empty});
`;
writeFileSync("practice.js",mock);
for(const file of ["app/layout.tsx","app/materials/page.tsx","app/products/page.tsx","app/accounting/page.tsx","app/work-orders/page.tsx","app/leads/[id]/page.tsx","app/customers/page.tsx","app/customers/[id]/page.tsx"]){
 const text=readFileSync(file,"utf8");
 const output=text.replace(/\b(get[A-Z]\w*|requireEmployee)\(/g,(all,fn)=>text.includes("function "+fn+"(")?all:"practice."+all);
 writeFileSync(file,'import practice from "@/practice";\n'+output);
}
writeFileSync("app/page.tsx",'import {redirect} from "next/navigation";export default function Page(){redirect("/materials")}');
writeFileSync("next.config.mjs","export default {devIndicators:false};");
