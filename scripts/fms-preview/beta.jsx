import {MaterialsSession} from "@/components/materials/Session";
import {createRoot} from "react-dom/client";
import {useState} from "react";
import CustomerJobCard from "@/components/customers/CustomerJobCard";
import JobTabs from "@/components/jobs/JobTabs";
import JobSales from "@/components/jobs/JobSales";

const customer={id:"sample",email:"owner@example.invalid",full_name:"Practice Residence",address:"100 Example Lane"};
const jobs=["Main floor renovation","Upstairs carpet"].map((customer_name,i)=>({
  id:String(i+1), customer_name,customer_id:customer.id, address:i?"200 Example Drive":"100 Example Lane",
  qfloors_job_number:"DEMO-"+(i+1),salesperson:"Sample rep",status:"New Lead",lead_source:"Showroom",
  project_contact:{first_name:"Sample",last_name:"Homeowner",email:"project@example.invalid"},
  job_site_contact:{first_name:"Site",last_name:"Manager",email:"site@example.invalid"},
  project_contact_name:"Sample homeowner",
}));

function Beta(){
  const [job,setJob]=useState(jobs[0]);
  const [tab,setTab]=useState("sales");
  const [listing,list]=useState(false);
  function navigate(event){
    const link=event.target.closest("a");
    if(!link)return;
    event.preventDefault();
    const match=jobs.find(j=>link.getAttribute("href")==="/leads/"+j.id);
    if(match){setJob(match);setTab("overview");list(false)}
    else list(true);
  }
  return <div onClick={navigate} className="print:hidden">
    <div className="flex flex-wrap items-center gap-4 py-4">
      <strong className="text-xl text-blue-900">Foundation CRM</strong>
      <span className="rounded bg-blue-100 px-2 py-1 text-sm text-blue-900">FMS Beta · Local</span>
      <button className="text-blue-700 underline" onClick={()=>list(true)}>Customers</button>
      <span className="text-sm text-gray-600">Synthetic jobs only · Reload clears all practice documents</span>
    </div>
    <div hidden={!listing} className="space-y-3">
      <h1 className="text-xl font-bold">{customer.full_name}</h1>
      {jobs.map(j=><CustomerJobCard key={j.id} job={j}/>)}
    </div>
    <div hidden={listing}>
      <h1 className="text-xl font-semibold">{customer.full_name} / {job.customer_name}</h1>
      <JobTabs practice activeTab={tab} selectTab={setTab} salesEnabled layoutsEnabled={false}/>
      <div className="rounded-b-xl bg-white p-4 shadow-sm">
        {tab==="overview" && <div className="space-y-2"><h2 className="font-bold">Job overview</h2><p>{job.address} · {job.status}</p><p>QF# {job.qfloors_job_number} · {job.salesperson}</p><button className="text-blue-700 underline" onClick={()=>setTab("sales")}>Open Sales</button></div>}
        <section hidden={tab!=="sales"}>{jobs.map(item=><div key={item.id} hidden={item.id!==job.id}><JobSales job={item} customer={customer} qf={item.qfloors_job_number} status={item.status}/></div>)}</section>
      </div>
    </div>
  </div>
}
createRoot(document.querySelector("main")).render(<MaterialsSession><Beta/></MaterialsSession>);
