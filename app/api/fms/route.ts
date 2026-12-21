import {getCurrentEmployee} from "@/lib/services/employees";
import {createAdminClient} from "@/lib/supabase/admin";
import {canUseSales,liveFms} from "@/lib/features/job-sales";
import {empty} from "@/components/materials/data";
import {schema,validate} from "./validate";

const fail=(status:number)=>new Response(null,{status});
async function handle(req:Request){
 const user=await getCurrentEmployee();
 if(!liveFms||!user||!canUseSales(user))return fail(403);
 const db=createAdminClient();
 const company=await db.from("company_settings").select("id").single();
 if(!company.data)return fail(409);
 const companyId=company.data.id;
 const current=await db.from("fms_admin_revisions").select("revision,payload").eq("company_id",companyId).order("revision",{ascending:false}).limit(1).maybeSingle();
 if(current.error)return fail(503);
 const revision=current.data?.revision??0,data=current.data?.payload??empty;
 if(req.method==="GET")return Response.json({revision,data,employee:user.id},{headers:{"Cache-Control":"private, no-store"}});
 if(req.headers.get("x-fms-employee")!==user.id||req.headers.get("origin")!==((process.env.NODE_ENV==="development"?"http://":"https://")+req.headers.get("host")))return fail(403);
 const raw=await req.text();
 if(raw.length>2000000)return fail(413);
 const parsed=schema.safeParse(JSON.parse(raw));
 if(!parsed.success)return fail(422);
 if(parsed.data.revision!==revision)return fail(409);
 const payload=parsed.data.data;
 try{validate(payload,data)}catch{return fail(422)}
 const added=Object.keys(payload.jobs).filter(key=>!data.jobs[key]);
 if(added.length){
  const jobs=await db.from("jobs").select("id").in("id",added).is("archived_at",null);
  if(jobs.data?.length!==added.length)return fail(422);
 }
 const result=await db.from("fms_admin_revisions").insert({company_id:companyId,revision:revision+1,employee_id:user.id,payload});
 if(result.error)return fail(result.error.code==="23505"?409:503);
 return Response.json({revision:revision+1});
}
export const GET=handle;
export const POST=handle;
