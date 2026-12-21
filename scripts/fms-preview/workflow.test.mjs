// npx tsx --test scripts/fms-preview/workflow.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { jobFlow } from "../../components/jobs/jobFlow.ts";
import { buildWorkflow } from "../../components/jobs/workflow.ts";
const key = JSON.stringify(["J", "SO", "tile"]);
const tile = {
  kind: "Material",
  id: "tile",
  description: "Tile",
  quantity: "24",
  unit: "CTN",
  cost: "1",
  sell: "2",
};
const estimate = { id: "EST", kind: "EST", status: "Approved", lines: [tile] };
const sale = { ...estimate, id: "SO", kind: "SO" };
function sample() {
  return {
    jobs: { J: { book: { docs: [estimate, sale] } } },
    stock: {
      reserved: { [key]: 20000 },
      orders: [
        {
          key,
          id: "PO",
          quantity: 24000,
          eta: "2027-04-01",
          receipts: [{ quantity: 20000 }],
        },
      ],
    },
    directory: { work: [] },
  };
}
const facts = { job: "J", scopes: [], appointments: [], installation: true };
function chart(d, f = facts) {
  return Object.fromEntries(
    buildWorkflow(f, jobFlow(f, d), d).flatMap((l) =>
      l.items.map((i) => [i.name, i]),
    ),
  );
}
test("receipt is active after a short shipment and future vendor payment stays white", () => {
  const d = sample(),
    a = chart(d);
  assert.equal(a.Receive.state, "Active");
  assert.equal(a["Purchase orders"].state, "Completed");
  assert.equal(a["Pay vendor"].state, "Future");
  d.stock.orders[0].receipts.push({ quantity: 4000 });
  d.stock.reserved[key] = 24000;
  assert.equal(chart(d).Receive.state, "Completed");
});
test("independent dispatch and actual completion across two crews", () => {
  const d = sample();
  const a = {
    status: "confirmed",
    installer_crew_id: "A",
    appointment_type: "installation",
    work_order_status: "sent",
    starts_at: "2027-05-01",
  };
  const f = {
    ...facts,
    appointments: [
      a,
      { ...a, installer_crew_id: "B", work_order_status: "not_sent" },
    ],
  };
  assert.equal(chart(d, f)["Work orders"].state, "Active");
  f.appointments[1].work_order_status = "sent";
  assert.equal(chart(d, f)["Work orders"].state, "Completed");
  assert.equal(chart(d, f).Install.state, "Active");
  assert(!chart(d, { ...facts, installation: false }).Install);
});
test("scope changes invalidate signature verification and a partial invoice remains active", () => {
  const d = sample();
  d.directory.verifications = [
    {
      job: "J",
      name: "Signature",
      scope: chart(d).Signature.scope,
      reference: "signed copy",
    },
  ];
  assert.equal(chart(d).Signature.state, "Completed");
  d.jobs.J.book.docs[0] = { ...estimate, lines: [{ ...tile, sell: "3" }] };
  assert.equal(chart(d).Signature.state, "Active");
  d.jobs.J.book.docs.push({
    kind: "INV",
    id: "INV",
    status: "Issued",
    charges: { tile: 2000 },
  });
  assert.equal(chart(d).Invoice.state, "Active");
  assert.equal(chart(d)["Receive payment"].state, "Future");
});
