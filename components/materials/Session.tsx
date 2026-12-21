"use client";
import {createContext,useContext,useEffect,useState,type ReactNode,type Dispatch,type SetStateAction} from "react";
import {createBook,type Book} from "../estimating/book";
import {type Jobs,type Stock} from "./model";
import {liveFms} from "../../lib/features/job-sales";
import {empty,type Data,type Directory} from "./data";

type Session={employee?:string;jobs:Jobs;setJobs:Dispatch<SetStateAction<Jobs>>;stock:Stock;setStock:Dispatch<SetStateAction<Stock>>;directory:Directory;update:(directory:Directory)=>void;ready:boolean};
const Context=createContext<Session|null>(null);
export function MaterialsSession({children,employee}:{children:ReactNode;employee?:string}){
  const [data,set]=useState<Data>(empty);
  const [saved,mark]=useState<Data>(empty);
  const [revision,version]=useState(liveFms?-1:0);
  const [message,status]=useState("");
  const [busy,lock]=useState(false);
  const dirty=data!==saved;
  useEffect(()=>{
    if(!liveFms)return;
    const abort=new AbortController();
    fetch("/api/fms",{cache:"no-store",signal:abort.signal}).then(async r=>{
      if(!r.ok)throw Error();
      const current=await r.json();
      if(current.employee!==employee)throw Error();
      if(abort.signal.aborted)return;
      set(current.data);mark(current.data);version(current.revision);
    }).catch(()=>{if(!abort.signal.aborted)status("FMS unavailable. Reload to retry.")});
    return ()=>abort.abort();
  },[employee]);
  useEffect(()=>{
    if(!liveFms||!dirty)return;
    function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true}
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[dirty]);
  async function save(){
    lock(true);status("");
    try{
      const r=await fetch("/api/fms",{method:"POST",headers:{"Content-Type":"application/json","x-fms-employee":employee??""},body:JSON.stringify({revision,data})});
      if(!r.ok){status(r.status===409?"Another save exists. Copy unsaved edits before reloading.":r.status===422?"Invalid records. Check lines and quantities before saving.":"Save failed. Keep this tab open.");return}
      const result=await r.json();
      version(result.revision);mark(data);
      if(result.pending)status("Sale saved. Scheduling tasks unverified. Open each approved sale in Sales and retry scheduling tasks.");
      else if(result.tasks)status("Saved · "+result.tasks+" scheduling "+(result.tasks===1?"task":"tasks")+" verified in CRM Tasks.");
    }catch{status("Save unconfirmed. Keep this tab open and check before retrying.")}
    finally{lock(false)}
  }
  const setJobs:Session["setJobs"]=fn=>set(prev=>({...prev,jobs:typeof fn==="function"?fn(prev.jobs):fn}));
  const setStock:Session["setStock"]=fn=>set(prev=>({...prev,stock:typeof fn==="function"?fn(prev.stock):fn}));
  const update=(directory:Directory)=>set(prev=>({...prev,directory}));
  return <Context.Provider value={{...data,employee,setJobs,setStock,update,ready:revision>=0}}>
    {liveFms&&(message||dirty||busy)&&<div className="flex flex-wrap items-center gap-3 bg-amber-100 px-4 py-2 text-sm text-amber-950 print:hidden" role="status">
      {message||"Unsaved FMS changes · Save before leaving or signing out."}
      {!dirty&&message.startsWith("Saved ·")&&<button onClick={()=>status("")}>Dismiss</button>}
      {dirty&&<button disabled={busy} onClick={save} className="rounded bg-blue-800 px-4 py-2 text-white">{busy?"Saving…":"Save FMS changes"}</button>}
    </div>}
    {children}
  </Context.Provider>;
}
export function useSession(){
  const state=useContext(Context);
  if(!state)throw Error("Missing FMS session");
  return state;
}
export function useJobBook(id:string,name:string){
  const {jobs,setJobs}=useSession();
  const book=jobs[id]?.book??createBook();
  const save:Dispatch<SetStateAction<Book>>=change=>setJobs(prev=>({...prev,[id]:{name,book:typeof change==="function"?change(prev[id]?.book??createBook()):change}}));
  return [book,save] as const;
}
