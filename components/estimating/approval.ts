import type { Doc, Book } from "./book";
import type { Line } from "./estimate";
import type { Data } from "../materials/data";
import { apply, needs, coverage } from "../materials/model";

export function crews(lines: Line[]) {
  const groups = new Map<string, Line[]>();
  for (const line of lines.filter((l) => l.kind === "Labor")) {
    const key = JSON.stringify([
      line.phase.trim(),
      line.crew.trim(),
      line.start,
      line.end,
    ]);
    const group = groups.get(key) ?? [];
    group.push(line);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function approvalPlan(
  job: string,
  name: string,
  book: Book,
  data: Data,
) {
  const sale = book.docs.find((d) => d.id === book.active)!;
  if (
    sale.status !== "Approved" ||
    sale.credit ||
    !["SO", "CO"].includes(sale.kind)
  )
    throw Error("Select an approved sale or change.");
  const all = needs({ ...data.jobs, [job]: { name, book } });
  let stock = data.stock;
  const summary: string[] = [];
  for (const n of all.filter((n) => n.job === job && n.doc === sale.id)) {
    const product = data.directory.products.find(
      (p) =>
        p.kind === "Material" &&
        p.sku === n.sku &&
        p.unit === n.unit &&
        !p.heading &&
        !p.dropped,
    );
    const { gap, allocate } = coverage(stock, all, n);
    if (!gap) continue;
    if (!product) {
      summary.push(
        n.description + " · Review catalog SKU and unit in Materials",
      );
      continue;
    }
    if (allocate > 0) {
      stock = apply(stock, all, {
        type: "reserve",
        key: n.key,
        quantity: allocate,
      });
      summary.push(n.sku + " · Reserve " + allocate / 1000 + " " + n.unit);
    }
    const quantity = gap - allocate;
    if (!quantity) continue;
    const vendor = product.vendor?.trim();
    if (!vendor || vendor.length > 120) {
      summary.push(
        n.sku +
          " · Choose vendor in Materials for " +
          quantity / 1000 +
          " " +
          n.unit,
      );
      continue;
    }
    stock = apply(stock, all, { type: "order", key: n.key, vendor, quantity });
    summary.push(
      stock.orders.at(-1)!.id +
        " · " +
        vendor +
        " · " +
        n.sku +
        " × " +
        quantity / 1000 +
        " " +
        n.unit,
    );
  }
  const groups = crews(sale.lines);
  for (const [l] of groups)
    summary.push(
      "Work order draft · " +
        (l.phase || "Phase needed") +
        " · " +
        (l.crew || "Crew needed"),
    );
  return { stock, summary, count: groups.length };
}

export function pendingGroups(d: Doc, docs: Doc[]) {
  return crews(d.lines).filter((group) =>
    group.some(
      (l) =>
        !docs.some(
          (c) =>
            c.credit && c.source === d.id && c.lines.some((x) => x.id === l.id),
        ),
    ),
  );
}
