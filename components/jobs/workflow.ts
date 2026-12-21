import type { JobWorkspaceTab } from "@/lib/features/job-sales";
import { financials } from "../estimating/book";
import type { Data } from "../materials/data";
import { billed, due, emptyAP } from "../materials/payables";
import { received } from "../materials/model";
import type { Facts, jobFlow } from "./jobFlow";

export type Destination =
  | JobWorkspaceTab
  | "edit"
  | "customer"
  | "accounting"
  | "status"
  | "orders"
  | "reference";
export type NodeState = "Completed" | "Active" | "Future";
export type Step = {
  name: string;
  detail: string;
  state: NodeState;
  target: Destination;
  scope?: string;
};
export type Lane = { name: string; items: Step[] };

export function buildWorkflow(
  f: Facts,
  flow: ReturnType<typeof jobFlow>,
  data?: Data,
) {
  const {
    docs,
    sales,
    items,
    approved,
    blocked,
    short,
    installs,
    dispatch,
    sent,
    orders,
    labor,
    open,
    unscheduled,
    scopes,
  } = flow.records;
  const lanes: Lane[] = [];
  const stopped = f.hold || f.lost || f.terminal;
  function step(
    name: string,
    target: Destination,
    done: boolean,
    active: boolean,
    detail = "",
    scope?: string,
  ): Step {
    const state = done ? "Completed" : active && !stopped ? "Active" : "Future";
    return { name, target, state, detail: detail || state, scope };
  }
  const salesTab = data ? "sales" : "files";
  const estimates = docs.filter(
    (d) =>
      d.kind === "EST" &&
      ["Approved", "Draft"].includes(d.status) &&
      d.lines.length,
  );
  const sale = sales.some((d) => d.kind === "SO");
  const estimate = estimates.length > 0 || sale;
  const saleScope = JSON.stringify(
    docs
      .filter((d) => d.status === "Approved" && ["SO", "CO"].includes(d.kind))
      .map((d) => d.id),
  );
  const refs = data?.directory.verifications ?? [];
  const verified = (name: string, scope: string) =>
    !!refs.findLast(
      (r) => r.job === f.job && r.name === name && r.scope === scope,
    )?.reference;
  const evidence = (name: string, active: boolean, scope: string): Step => {
    const done = verified(name, scope);
    return step(
      name,
      data?.jobs[f.job] && scope !== "[]" && scope.length <= 100000 ? "reference" : "files",
      done,
      active,
      done ? "Verified" : active ? "Verify record" : "",
      scope,
    );
  };
  // Bind signed evidence to customer-facing terms, independent of internal pay edits.
  const signatureScope = JSON.stringify(
    estimates.map((d) => [
      d.id,
      d.title,
      d.notes,
      d.lines.map((l) => [
        l.id,
        l.description,
        l.quantity,
        l.unit,
        l.sell,
        l.kind,
        l.sku,
      ]),
    ]),
  );

  const signature = evidence("Signature", estimate, signatureScope);
  const linked = !!f.customerId;
  lanes.push({
    name: "Sales",
    items: [
      step("Lead / job", "edit", true, false, "Job details"),
      step(
        "Estimate",
        salesTab,
        estimate,
        !approved,
        estimate ? estimates.length + " on file" : "",
      ),
      signature,
      step(
        "Approval",
        salesTab,
        approved,
        estimate && !approved,
        approved ? "Approved" : "",
      ),
      step(
        "Customer",
        linked ? "customer" : "edit",
        linked,
        approved,
        linked ? "Linked" : "",
      ),
      step(
        "Sale",
        salesTab,
        sale,
        approved && !sale,
        sale ? sales.length + " approved" : "",
      ),
    ],
  });
  const hasMaterial =
    items.length > 0 || scopes.some((s) => s.ordering_required);
  const hasInstall = !!(
    f.installation ||
    labor ||
    orders.length ||
    installs.length ||
    scopes.some((s) => s.installation_required)
  );
  const pos =
    data?.stock.orders.filter((o) => items.some((i) => i.key === o.key)) ?? [];
  const covered =
    items.length > 0 &&
    items.every(
      (n) =>
        (data?.stock.reserved[n.key] ?? 0) +
          pos
            .filter((o) => o.key === n.key)
            .reduce((sum, o) => sum + o.quantity - received(o), 0) >=
        n.required,
    );
  const stocked = !short && !blocked && hasMaterial;
  const receipts = pos.filter((o) => received(o) === o.quantity).length;
  const ap = data?.directory.ap ?? emptyAP;
  const bills = ap.bills.filter((b) =>
    b.lines.some((l) => pos.some((o) => o.id === l.po)),
  );
  const matched = pos.filter((o) => billed(ap, o.id) === o.quantity).length;
  const paid = bills.filter((b) => due(ap, b) === 0).length;
  const materialTab = data ? "materials" : "calendar";
  const purchase = data ? "orders" : "calendar";
  const acct = data ? "accounting" : "files";
  const progress = (n: number, total: number, label: string) =>
    total ? n + " / " + total + " " + label : "";
  if (!sale || hasMaterial) {
    const material = [
      step(
        "Allocate",
        materialTab,
        covered || stocked,
        approved,
        covered && !stocked
          ? "Stock + orders"
          : hasMaterial
            ? flow.material
            : "",
      ),
    ];
    if (!stocked || pos.length) {
      material.push(
        step(
          "Purchase orders",
          pos.length ? purchase : materialTab,
          covered && !!pos.length,
          approved && hasMaterial,
          pos.length ? pos.length + " created" : "",
        ),
        step(
          "Receive",
          purchase,
          !!pos.length && receipts === pos.length && covered,
          !!pos.length,
          short && pos.length
            ? flow.material
            : progress(receipts, pos.length, "received"),
        ),
        step(
          "Vendor bills",
          acct,
          !!pos.length && matched === pos.length && covered,
          pos.some((o) => received(o) > 0) || !!bills.length,
          progress(matched, pos.length, "billed"),
        ),
        step(
          "Pay vendor",
          acct,
          !!bills.length &&
            paid === bills.length &&
            matched === pos.length &&
            covered,
          paid < bills.length,
          progress(paid, bills.length, "paid"),
        ),
      );
    }
    lanes.push({ name: "Materials", items: material });
  }
  const confirmed = installs.filter(
    (a) =>
      a.status === "completed" ||
      (a.status === "confirmed" && a.installer_crew_id),
  );
  const scheduled =
    !f.incomplete &&
    !unscheduled &&
    !!installs.length &&
    confirmed.length === installs.length;
  const dispatched =
    scheduled &&
    !labor &&
    dispatch.length > 0 &&
    dispatch.every(sent) &&
    dispatch.length >= orders.length;
  const done =
    scheduled &&
    !open.length &&
    !labor &&
    installs.every((a) => a.status === "completed") &&
    !scopes.some((s) =>
      ["pending", "issue"].includes(s.completion_check_status),
    );
  const crewScope = JSON.stringify(
    [
      ...orders.map((w) => w.id),
      ...installs.map((a) => a.id),
      ...sales.flatMap((s) =>
        s.lines.filter((l) => l.kind === "Labor").map((l) => s.id + "-" + l.id),
      ),
    ].sort(),
  );
  const installerBill = evidence("Installer bill", done, crewScope);
  if (hasInstall || (!sale && f.installation !== false))
    lanes.push({
      name: "Installation",
      items: [
        step(
          "Schedule",
          "calendar",
          scheduled,
          approved && hasInstall,
          progress(confirmed.length, installs.length, "confirmed"),
        ),
        step(
          "Work orders",
          "calendar",
          dispatched,
          !!labor || !!open.length || !!dispatch.length,
          dispatch.length
            ? flow.work
            : orders.length
              ? orders.length + " prepared"
              : "",
        ),
        step(
          "Install",
          "calendar",
          done,
          dispatched ||
            installs.some((a) => a.status === "completed") ||
            (scheduled && !dispatch.length),
          flow.orders ||
            progress(
              installs.filter((a) => a.status === "completed").length,
              installs.length,
              "complete",
            ),
        ),
        installerBill,
        evidence(
          "Pay installer",
          installerBill.state === "Completed",
          crewScope,
        ),
      ],
    });
  const invoiceScope = JSON.stringify([
    ...JSON.parse(saleScope),
    ...docs
      .filter((d) => d.kind === "INV" && d.status === "Issued")
      .map((d) => d.id),
  ]);
  const issued = docs.some((d) => d.kind === "INV" && d.status === "Issued");
  const invoiced = issued && sale && financials(docs).remaining === 0;
  const invoice = evidence("Send invoice", invoiced, invoiceScope);
  const payment = evidence(
    "Receive payment",
    invoice.state === "Completed",
    invoiceScope,
  );
  lanes.push({
    name: "Closeout",
    items: [
      step(
        "Invoice",
        salesTab,
        invoiced,
        issued ||
          (approved && (!hasInstall || done) && (!hasMaterial || stocked)),
        issued && !invoiced ? "Part billed" : "",
      ),
      invoice,
      payment,
      step(
        "Close job",
        "status",
        f.terminal && !f.lost,
        invoice.state === "Completed" &&
          payment.state === "Completed" &&
          (!hasInstall || done) &&
          (!hasMaterial || stocked),
        f.lost ? "Lost" : f.hold ? "On hold" : "",
      ),
    ],
  });
  return lanes;
}
