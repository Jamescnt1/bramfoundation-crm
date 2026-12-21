import {notFound} from "next/navigation";
import {getCurrentEmployee} from "@/lib/services/employees";
import {canUseSales} from "@/lib/features/job-sales";
import DirectoryPage from "@/components/materials/Directory";

export default async function AccountingPage(){
  if(!canUseSales(await getCurrentEmployee()))notFound();
  return <DirectoryPage accounting/>;
}
