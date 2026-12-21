import type { Customer } from "@/components/customers/types";
import type { Job, JobContactSummary } from "@/lib/services/jobs";
import SalesBook from "../estimating/SalesBook";

function name(contact: JobContactSummary | null) {
  return contact && [contact.first_name, contact.last_name].filter(Boolean).join(" ");
}

type Props = { job: Job; customer: Customer | null; qf: string | null; status: string };

export default function JobSales({job,customer,qf,status}:Props) {
  const company = customer?.id === job.customer_id ? customer : null;
  const account = company?.full_name || (job.customer?.id === job.customer_id && job.customer?.full_name);
  const header = <div className="record">
    <section>
      <div className="caps">Customer / company</div>
      <strong>{account || "No customer linked"}</strong>
      <div>{company?.address || "No company address on file"}</div>
      <div>{name(job.company_contact)}</div>
      {company && <a className="text-blue-700 underline" href={`/customers/${company.id}`} target="_blank" rel="noreferrer">View customer</a>}
    </section>
    <section>
      <div className="caps">Job / project</div>
      <strong>{job.customer_name}</strong>
      <div>{job.address || "No job address on file"}</div>
      <div>Project contact · {job.project_contact_name || name(job.project_contact) || "Unassigned"}</div>
      <div>Site contact · {name(job.job_site_contact) || "Unassigned"}</div>
    </section>
    <section>
      <div className="caps">CRM job</div>
      <strong>{status}</strong>
      <div>QFloors # {qf || "Unassigned"}</div>
      <div>Sales rep · {job.salesperson || "Unassigned"}</div>
    </section>
  </div>;
  const contacts=[
    {label:"Project · "+(name(job.project_contact)||job.project_contact_name||job.customer_name),email:job.project_contact?.email},
    {label:"Job · "+job.customer_name,email:job.email},
    {label:"Company · "+(name(job.company_contact)||account||"Contact"),email:job.company_contact?.email},
    {label:"Customer · "+(account||"Account"),email:company?.email},
    {label:"Site · "+(name(job.job_site_contact)||"Contact"),email:job.job_site_contact?.email},
  ].flatMap(({label,email})=>email?.trim()?[{label,email:email.trim()}]:[]);
  return <SalesBook key={job.id} jobId={job.id} header={header} context={{
    customer:account||"Customer not linked",billing:company?.address||"",job:job.customer_name,
    address:job.address||"",reference:qf?"Job # "+qf:"",contacts
  }}/>;
}
