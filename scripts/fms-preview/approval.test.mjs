// npx tsx --test scripts/fms-preview/approval.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { approvalPlan, crews } from "../../components/estimating/approval.ts";
import { ensureTasks, schedules } from "../../app/api/fms/scheduling.ts";
import { blank } from "../../components/estimating/estimate.ts";
const tile = { ...blank("a"), sku: "T", unit: "CTN", quantity: "10" };
const labor = { ...blank("crew"), kind: "Labor", phase: "West", crew: "A" };
const sale = {
  kind: "SO",
  id: "SO-01",
  planned: true,
  status: "Approved",
  lines: [
    tile,
    labor,
    { ...labor, id: "more" },
    { ...labor, id: "east", phase: "East" },
    { ...blank("shipping"), kind: "Freight" },
  ],
};
const book = { active: sale.id, docs: [sale] };
const data = {
  jobs: { J: { book } },
  stock: {
    reserved: {},
    orders: [
      {
        id: "PO-1",
        sku: "T",
        quantity: 4000,
        key: "other",
        receipts: [{ quantity: 4000 }],
      },
    ],
  },
  directory: { products: [{ ...tile, vendor: "V" }] },
};
test("reserve free stock once and order only shortages", () => {
  const result = approvalPlan("J", "Job", book, data);
  assert.deepEqual(Object.values(result.stock.reserved), [4000]);
  assert.equal(result.stock.orders[1].quantity, 6000);
  assert.equal(result.count, 2);
  assert.deepEqual(
    approvalPlan("J", "Job", book, { ...data, stock: result.stock }).stock,
    result.stock,
  );
  assert.equal(data.stock.orders.length, 1);
});
test("unknown vendors and unapproved estimates cannot create orders", () => {
  const result = approvalPlan("J", "Job", book, {
    ...data,
    directory: { products: [tile] },
  });
  assert.equal(result.stock.orders.length, 1);
  assert.match(result.summary.join(" "), /Choose vendor/);
  assert.throws(() =>
    approvalPlan(
      "J",
      "Job",
      { ...book, docs: [{ ...sale, status: "Draft" }] },
      data,
    ),
  );
});
test("separate crews and dates, skip freight and retain completed tasks on retry", async () => {
  assert.equal(
    crews([
      labor,
      { ...labor, crew: "B" },
      { ...labor, start: "2027-01-01" },
      tile,
    ]).length,
    3,
  );
  const requests = schedules(data);
  assert.equal(requests.length, 2);
  assert.equal(schedules(data, data).length, 0);
  const saved = new Map();
  const db = {
    from: () => ({
      select() {
        return this;
      },
      in() {
        return this;
      },
      is() {
        return { data: [{ id: "J", assigned_employee_id: "rep" }] };
      },
      upsert(rows, options) {
        assert.equal(options.ignoreDuplicates, true);
        for (const r of rows) if (!saved.has(r.id)) saved.set(r.id, r);
        return {};
      },
    }),
  };
  await ensureTasks(db, "company", requests);
  const first = [...saved.values()][0];
  first.status = "completed";
  await ensureTasks(db, "company", requests);
  assert.equal(saved.size, 2);
  assert.equal(saved.get(first.id).status, "completed");
  assert.equal(first.assigned_employee_id, "rep");
});
