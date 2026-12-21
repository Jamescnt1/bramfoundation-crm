import test from "node:test";
import assert from "node:assert/strict";
import {canUseSales,jobTabs,resolveJobTab} from "../lib/features/job-sales.ts";

test("Sales requires active administrator, development, and opt-in",t=>{
  const admin={active:true,role:"administrator"};
  const original={...process.env};
  t.after(()=>{process.env=original;});
  process.env.NODE_ENV="development";
  process.env.NEXT_PUBLIC_FMS_DEMO="1";
  assert.equal(canUseSales(admin),true);
  for(const employee of [null,{...admin,active:false},{...admin,role:"employee"}])
    assert.equal(canUseSales(employee),false);
  process.env.NODE_ENV="production";
  assert.equal(canUseSales(admin),false);
  process.env.NODE_ENV="development";
  delete process.env.NEXT_PUBLIC_FMS_DEMO;
  assert.equal(canUseSales(admin),false);
});
test("Disabled tabs cannot be selected by URL",()=>{
  assert.equal(resolveJobTab("sales",false,true),"overview");
  assert.equal(resolveJobTab("sales",true,false),"sales");
  assert.equal(resolveJobTab("layouts",true,false),"overview");
  assert.equal(resolveJobTab("installations",true,false),"production");
  assert.equal(resolveJobTab("materials",false,true),"overview");
  assert.equal(resolveJobTab("materials",true,false),"materials");
  assert.equal(jobTabs(true,true)[1][0],"sales");
  assert.deepEqual(jobTabs(true,true).filter(([id])=>id!=="sales"&&id!=="materials"),jobTabs(false,true));
});
