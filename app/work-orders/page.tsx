import {notFound} from "next/navigation";
import {getCurrentEmployee} from "@/lib/services/employees";
import {canUseSales} from "@/lib/features/job-sales";
import WorkBoard from "@/components/estimating/WorkBoard";

export default async function WorkOrdersPage(){
  if(!canUseSales(await getCurrentEmployee()))notFound();
  return <WorkBoard/>;
}
