// npx tsx --test scripts/fms-preview/job-flow.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { jobFlow } from "../../components/jobs/jobFlow.ts";

const facts = {
  job: "A",
  approved: true,
  installation: true,
  appointments: [],
  scopes: [],
};
const key = JSON.stringify(["A", "SO", "tile"]);
const line = {
  id: "tile",
  kind: "Material",
  quantity: "24",
  description: "Tile",
  unit: "CTN",
};
const sale = { id: "SO", kind: "SO", status: "Approved", lines: [line] };
const data = {
  jobs: { A: { name: "Sample", book: { docs: [sale] } } },
  directory: { work: [] },
  stock: {
    reserved: { [key]: 20000 },
    orders: [
      {
        id: "PO-2",
        key,
        vendor: "Vendor",
        eta: "2027-05-08",
        quantity: 24000,
        receipts: [{ quantity: 20000 }],
      },
    ],
  },
};
test("ETA and partial receipt leave a shortage on the specific order", () => {
  const flow = jobFlow(facts, data);
  assert.equal(flow.stage, 1);
  assert.equal(flow.po, "PO-2");
  assert.match(flow.title, /4 CTN/);
  assert.equal(jobFlow({ ...facts, hold: true }, data).target, "tasks");
});
const visit = {
  appointment_type: "installation",
  installer_crew_id: "A",
  status: "confirmed",
  work_order_status: "sent",
  starts_at: "2027-05-10",
};
test("split crew dispatch and completion stay separate", () => {
  const second = {
    ...visit,
    installer_crew_id: "B",
    installation_scope: "Corridor",
    work_order_status: "not_sent",
  };
  const result = jobFlow({ ...facts, appointments: [visit, second] });
  assert.equal(result.stage, 3);
  assert.match(result.title, /Corridor/);
  assert.match(result.work, /1 \/ 2 sent/);
  assert.equal(jobFlow({ ...facts, appointments: [visit] }).stage, 3);
  assert.equal(
    jobFlow({ ...facts, appointments: [{ ...visit, status: "completed" }] })
      .stage,
    4,
  );
});
test("missing scope, unapproved jobs, missing appointments and cancelled visits", () => {
  assert.equal(jobFlow({ ...facts, approved: false }).stage, 0);
  assert.equal(jobFlow(facts).stage, 1);
  const stocked = {
    ...data,
    stock: { reserved: { [key]: 24000 }, orders: [] },
  };
  assert.equal(
    jobFlow(
      { ...facts, appointments: [{ ...visit, status: "cancelled" }] },
      stocked,
    ).stage,
    2,
  );
  assert.equal(jobFlow({ ...facts, incomplete: true }, stocked).stage, 1);
});
