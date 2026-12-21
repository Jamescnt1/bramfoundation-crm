import {notFound} from "next/navigation";
import {getCurrentEmployee} from "@/lib/services/employees";
import {canUseSales} from "@/lib/features/job-sales";
import Materials from "@/components/materials/Materials";

export default async function MaterialsPage(){
  if(!canUseSales(await getCurrentEmployee()))notFound();
  return <main className="p-4 sm:p-6"><Materials/></main>;
}
