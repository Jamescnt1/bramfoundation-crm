import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate, sample } from "../components/estimating/estimate.ts";

test("Bram example and independent labor override", () => {
  const result = calculate(sample);
  assert.deepEqual([result.revenue, result.direct, result.gross, result.margin.toFixed(2)], [775000,472500,302500,"39.03"]);
  const changed = calculate(sample.map(l => l.id === "2" ? {...l, cost:"1800", basis:"total"} : l));
  assert.equal(changed.direct,502500);
  assert.equal(changed.revenue,result.revenue);
  assert.deepEqual(changed.rows[2],result.rows[2]);
});
test("fractional units, tax, overhead and zero sales", () => {
  const base = {...sample[0], quantity:"0.5", sell:"0.01", cost:"0.03"};
  const result = calculate([base,{...base,kind:"Tax"},{...base,kind:"Overhead"}]);
  assert.deepEqual([result.total,result.direct,result.gross,result.netEstimate],[2,2,-1,-3]);
  assert.equal(calculate([]).margin,null);
});
test("reject incomplete or invalid values and allow overnight labor", () => {
  for (const cost of ["", "-1", "1.005", "1e4"]) assert.throws(() => calculate([{...sample[0],cost}]));
  const shift = {...sample[1],start:"2027-01-01T22:00",end:"2027-01-02T02:00"};
  assert.doesNotThrow(() => calculate([shift]));
  assert.throws(() => calculate([{...shift,end:shift.start}]));
});
