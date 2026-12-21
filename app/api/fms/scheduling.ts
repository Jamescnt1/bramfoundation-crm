import { createHash } from "node:crypto";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { Data } from "@/components/materials/data";
import { pendingGroups } from "@/components/estimating/approval";

export function schedules(data: Data, previous?: Data) {
  return Object.entries(data.jobs).flatMap(([job, { book }]) =>
    book.docs.flatMap((sale) => {
      if (
        !sale.planned ||
        sale.status !== "Approved" ||
        sale.credit ||
        !["SO", "CO"].includes(sale.kind) ||
        previous?.jobs[job]?.book.docs.some(
          (x) => x.id === sale.id && x.planned,
        )
      )
        return [];
      return pendingGroups(sale, book.docs).map(([line]) => ({
        job,
        sale: sale.id,
        line,
      }));
    }),
  );
}

export async function ensureTasks(
  db: ReturnType<typeof createAdminClient>,
  company: string,
  requests: ReturnType<typeof schedules>,
) {
  if (!requests.length) return;
  const ids = [...new Set(requests.map((r) => r.job))];
  const jobs = await db
    .from("jobs")
    .select("id,customer_id,assigned_employee_id")
    .in("id", ids)
    .is("archived_at", null);
  if (jobs.error || jobs.data?.length !== ids.length)
    throw Error("Job unavailable");
  const rows = requests.map(({ job, sale, line }) => {
    const record = jobs.data.find((j) => j.id === job)!;
    // Stable per approved group, including retries after an interrupted save.
    const h = createHash("sha256")
      .update(JSON.stringify(["fms-schedule", company, job, sale, line.id]))
      .digest("hex");
    const id = [
      h.slice(0, 8),
      h.slice(8, 12),
      "8" + h.slice(13, 16),
      "a" + h.slice(17, 20),
      h.slice(20, 32),
    ].join("-");
    return {
      id,
      job_id: job,
      customer_id: record.customer_id,
      assigned_employee_id: record.assigned_employee_id,
      title: (
        "Schedule " +
        (line.phase.trim() || line.description) +
        " · " +
        sale +
        (line.crew ? " · " + line.crew : "")
      ).slice(0, 180),
      description: [
        "Review material readiness and confirm crew and dates in the job calendar.",
        line.start && "Requested window " + line.start + " – " + line.end,
      ]
        .filter(Boolean)
        .join(" "),
      status: "open",
      priority: "normal",
      completed: false,
    };
  });
  const result = await db
    .from("job_tasks")
    .upsert(rows, { onConflict: "id", ignoreDuplicates: true });
  if (result.error) throw Error("Scheduling tasks unavailable");
}
