import type { Data } from "../materials/data";
import { needs, received } from "../materials/model";
import type { CalendarAppointment } from "../calendar/types";
import type { MaterialScope } from "../production/types";
import type { JobWorkspaceTab } from "@/lib/features/job-sales";

export const steps = [
  "Sell",
  "Prepare",
  "Schedule",
  "Install",
  "Close",
] as const;
export type Facts = {
  job: string;
  customerId?: string | null;
  approved: boolean;
  terminal: boolean;
  lost: boolean;
  hold: boolean;
  installation: boolean | null;
  incomplete: boolean;
  appointments: CalendarAppointment[];
  scopes: MaterialScope[];
};
const unknown = "Not verified";
const qty = (n: number) =>
  (n / 1000).toLocaleString("en-US", { maximumFractionDigits: 3 });

export function jobFlow(f: Facts, data?: Data) {
  const docs = data?.jobs[f.job]?.book.docs ?? [];
  const sales = docs.filter(
    (d) =>
      d.status === "Approved" &&
      !d.credit &&
      (d.kind === "SO" || d.kind === "CO"),
  );
  const approved = sales.some((d) => d.kind === "SO") || f.approved;
  const scopes = f.scopes.filter((s) => s.material_status !== "excluded");
  const purchasing = scopes.filter((s) => s.ordering_required);
  const blocked =
    scopes.find((s) => s.material_status === "issue") ??
    purchasing.find((s) => s.material_status !== "ready");
  const installs = f.appointments
    .filter(
      (a) => a.appointment_type === "installation" && a.status !== "cancelled",
    )
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const sent = (a: CalendarAppointment) =>
    ["sent", "acknowledged"].includes(a.work_order_status);
  const requiresOrder = (a: CalendarAppointment) => {
    const linked = scopes.filter((s) =>
      s.appointments.some((x) => x.id === a.id),
    );
    return !linked.length || linked.some((s) => s.work_order_required);
  };
  const dispatch = installs.filter(requiresOrder);
  const pending = dispatch.find((a) => !sent(a) && a.status !== "completed");
  const closure = (id: string) =>
    data?.directory.closures?.find((c) => c.order === id)?.status;
  const orders =
    data?.directory.work.filter(
      (w) => w.job === f.job && closure(w.id) !== "Cancelled",
    ) ?? [];
  const open = orders
    .filter((w) => !closure(w.id))
    .sort((a, b) => a.start.localeCompare(b.start));
  const credited = (source: string, id: string) =>
    docs.some(
      (d) =>
        d.credit && d.source === source && d.lines.some((l) => l.id === id),
    );
  const labor = sales.find((d) =>
    d.lines.some(
      (l) =>
        l.kind === "Labor" &&
        !credited(d.id, l.id) &&
        !orders.some(
          (w) => w.source === d.id && w.lines.some((x) => x.id === l.id),
        ),
    ),
  );
  const items = data?.jobs[f.job] ? needs({ [f.job]: data.jobs[f.job] }) : [];
  const short = items.find(
    (n) => (data?.stock.reserved[n.key] ?? 0) < n.required,
  );
  const held = short ? (data?.stock.reserved[short.key] ?? 0) : 0;
  const incoming =
    data?.stock.orders.filter(
      (o) => o.key === short?.key && received(o) < o.quantity,
    ) ?? [];
  const remaining = incoming.reduce(
    (sum, o) => sum + o.quantity - received(o),
    0,
  );
  const production = scopes.filter((s) => s.installation_required);
  const unscheduled = production.find(
    (s) =>
      !s.appointments.some(
        (a) =>
          a.appointment_type === "installation" && a.status !== "cancelled",
      ),
  );
  const material = short
    ? qty(held) + " / " + qty(short.required) + " " + short.unit + " reserved"
    : blocked
      ? blocked.material_status.replaceAll("_", " ")
      : items.length
        ? "All lines reserved"
        : purchasing.length
          ? "Marked ready"
          : unknown;
  const calendar = installs.length
    ? installs.filter((a) => a.status === "completed").length +
      " / " +
      installs.length +
      " installs complete"
    : unknown;
  const work = dispatch.length
    ? dispatch.filter(sent).length +
      " / " +
      dispatch.length +
      " sent on calendar"
    : "Dispatch not verified";
  const summary = {
    records: {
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
    },
    material,
    calendar,
    work,
    orders: orders.length
      ? orders.length - open.length + " / " + orders.length + " orders complete"
      : "",
    fmsMaterial: !!data && (!!items.length || !scopes.length),
  };
  function action(
    stage: number,
    title: string,
    detail: string,
    label: string,
    target: JobWorkspaceTab | "work",
    po?: string,
  ) {
    return { stage, title, detail, label, target, po, ...summary };
  }
  if (f.lost)
    return action(
      0,
      "Job marked lost",
      "No further work is recommended.",
      "View history",
      "timeline",
    );
  if (f.hold)
    return action(
      approved ? 1 : 0,
      "Review the job hold",
      "Check the hold reason before resuming work.",
      "Review tasks",
      "tasks",
    );
  if (f.terminal)
    return action(
      4,
      "Verify closeout in QFloors",
      "The pipeline stage does not verify payment or final costs.",
      "View history",
      "timeline",
    );
  if (!approved) {
    const estimate = docs.find(
      (d) => d.kind === "EST" && d.status === "Draft" && d.lines.length,
    );
    if (estimate)
      return action(
        0,
        "Review " + estimate.id + " for approval",
        "Verify the signed scope before converting the estimate.",
        "Open Sales",
        "sales",
      );
    const measure = f.appointments.find(
      (a) => a.appointment_type === "measure" && a.status !== "cancelled",
    );
    if (measure && measure.status !== "completed")
      return action(
        0,
        "Verify the measure appointment",
        "Measurement completion is not verified.",
        "Open calendar",
        "calendar",
      );
    return action(
      0,
      data ? "Review estimate and approval" : "Verify customer approval",
      "No approved sale verified. Check existing records before creating another estimate.",
      data ? "Open Sales" : "Review files",
      data ? "sales" : "files",
    );
  }
  if (short) {
    const gap = short.required - held;
    const amount = qty(gap) + " " + short.unit;
    const order = incoming[0];
    return action(
      1,
      (remaining >= gap ? "Verify delivery of " : "Reserve or order ") +
        amount +
        " for " +
        short.description,
      order
        ? order.id +
            " · " +
            order.vendor +
            " · " +
            qty(remaining) +
            " " +
            short.unit +
            " outstanding" +
            (order.eta ? " · ETA " + order.eta : "")
        : "The full quantity has not been reserved.",
      order && remaining >= gap ? "Open purchase order" : "Open materials",
      "materials",
      remaining >= gap ? order?.id : undefined,
    );
  }
  if (f.incomplete)
    return action(
      1,
      "Verify job records",
      "Calendar or scope data could not be loaded.",
      "Open calendar",
      "calendar",
    );
  if (blocked)
    return action(
      1,
      "Check " + (blocked.description || blocked.category.name),
      "Material status · " +
        material +
        ". Confirm readiness before installation.",
      "Open calendar",
      "calendar",
    );
  if (!sales.length && !scopes.length && !installs.length)
    return action(
      1,
      "Verify approved scope",
      "Material and labor requirements are not verified.",
      data ? "Review Sales" : "Review files",
      data ? "sales" : "files",
    );
  if (
    open.some(
      (w) =>
        w.lines.some((l) => credited(w.source, l.id)) ||
        w.materials?.some((id) => credited(w.source, id)),
    )
  )
    return action(
      2,
      "Review changed work order scope",
      "A credit affects an open assignment.",
      "Review orders",
      "work",
    );
  if (labor)
    return action(
      2,
      "Assign remaining labor on " + labor.id,
      "Choose the crew, phase and dates in Installer work orders.",
      "Open calendar",
      "calendar",
    );
  if (unscheduled || (!installs.length && (f.installation || open.length)))
    return action(
      2,
      "Check the installation calendar",
      unscheduled
        ? (unscheduled.description || unscheduled.category.name) +
            " needs a date."
        : "A prepared order does not confirm a calendar booking.",
      "Open calendar",
      "calendar",
    );
  const tentative = installs.find(
    (a) =>
      a.status !== "completed" &&
      (!a.installer_crew_id || a.status !== "confirmed"),
  );
  if (tentative)
    return action(
      2,
      "Confirm crew and installation date",
      tentative.installation_scope || "Check the installation appointment.",
      "Open calendar",
      "calendar",
    );
  if (pending)
    return action(
      3,
      "Verify dispatch for " +
        (pending.installation_scope ||
          pending.installer_crew?.name ||
          "installation"),
      "Check the sent copy for this phase.",
      "Open calendar",
      "calendar",
    );
  if (open.length)
    return action(
      3,
      "Verify completion with " + open[0].crew,
      open[0].id +
        " · " +
        open[0].phase +
        " · Confirm actual work before closing the order.",
      "Review orders",
      "work",
    );
  if (
    installs.some((a) => a.status !== "completed") ||
    scopes.some((s) => ["pending", "issue"].includes(s.completion_check_status))
  )
    return action(
      3,
      "Check installation and punch items",
      "Verify each phase and outstanding completion checks.",
      "Open calendar",
      "calendar",
    );
  if (f.installation == null && !installs.length && !orders.length)
    return action(
      2,
      "Verify installation requirements",
      "Crew and scope requirements are not verified.",
      "Open calendar",
      "calendar",
    );
  return action(
    4,
    "Review final costs and billing in QFloors",
    "Verify the invoice, payments and outstanding tasks before closing.",
    data ? "Review Sales" : "Review tasks",
    data ? "sales" : "tasks",
  );
}
