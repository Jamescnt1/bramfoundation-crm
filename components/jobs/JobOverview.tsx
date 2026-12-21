"use client";

import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { useSession } from "../materials/Session";
import type { JobWorkspaceTab } from "@/lib/features/job-sales";
import { jobFlow, steps, type Facts } from "./jobFlow";

type Props = {
  facts: Facts;
  owner: string;
  due: string;
  select: (tab: JobWorkspaceTab) => void;
};

export function SalesOverview(props: Props) {
  const data = useSession();
  if (!data.ready)
    return (
      <p role="status" className="my-3 text-sm">
        Job readiness not verified · Waiting for saved records…
      </p>
    );
  return <Overview {...props} flow={jobFlow(props.facts, data)} />;
}

export default function Overview({
  facts,
  owner,
  due,
  select,
  flow = jobFlow(facts),
}: Props & { flow?: ReturnType<typeof jobFlow> }) {
  const primary =
    "foundation-primary-action min-h-11 gap-2 px-4 text-sm shrink-0";
  const action = (
    <>
      {flow.label}
      <ArrowRight size={16} />
    </>
  );
  const target = flow.target;
  const items: [string, string, JobWorkspaceTab][] = [
    ["Materials", flow.material, flow.fmsMaterial ? "materials" : facts.scopes.length ? "calendar" : "files"],
    ["Installation", flow.calendar, "calendar"],
    ["Work orders", flow.work, "calendar"],
  ];
  return (
    <section
      aria-label="Job progress"
      className="mt-3 rounded-xl border border-gray-200 bg-white shadow-sm"
    >
      <ol className="grid grid-cols-5 gap-1 px-3 pt-3 sm:gap-2 sm:px-5">
        {steps.map((step, i) => (
          <li
            key={step}
            aria-current={i === flow.stage ? "step" : undefined}
            className={
              "border-b-[3px] pb-2 text-center text-xs font-semibold sm:text-sm " +
              (i === flow.stage
                ? "border-primary text-primary"
                : "border-gray-200 text-gray-600")
            }
          >
            <span className="mr-1.5 hidden text-xs sm:inline">0{i + 1}</span>
            {step}
          </li>
        ))}
      </ol>
      <div className="m-3 flex flex-col gap-3 rounded-lg bg-accent p-4 sm:m-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 break-words">
          <p className="text-[11px] font-bold uppercase tracking-widest text-primary">
            Next action · {steps[flow.stage]}
          </p>
          <h2 className="mt-1 text-lg font-semibold leading-tight text-foreground sm:text-xl">
            {flow.title}
          </h2>
          <p className="mt-1 text-sm text-gray-700">{flow.detail}</p>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-700">
            <span>
              Job owner <strong>{owner}</strong>
            </span>
            <span>
              Next action due <strong>{due}</strong>
            </span>
          </p>
        </div>
        {flow.po ? (
          <Link
            className={primary}
            href={`/leads/${facts.job}?tab=materials&po=${encodeURIComponent(flow.po)}`}
          >
            {action}
          </Link>
        ) : target === "work" ? (
          <Link className={primary} href="/work-orders">
            {action}
          </Link>
        ) : (
          <button className={primary} onClick={() => select(target)}>
            {action}
          </button>
        )}
      </div>
      <div className="grid divide-y divide-gray-200 border-t border-gray-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {items.map(([label, value, tab]) => (
          <button
            key={label}
            onClick={() => select(tab)}
            className="flex items-center justify-between gap-2 px-4 py-3 text-left hover:bg-gray-50 sm:px-5"
          >
            <span className="flex flex-1 flex-wrap items-center justify-between gap-x-2 sm:block">
              <span className="block text-xs text-gray-600">{label}</span>
              <span className="block text-sm font-semibold">{value}</span>
              {label === "Work orders" && flow.orders && (
                <span className="block text-xs text-gray-600">
                  {flow.orders}
                </span>
              )}
            </span>
            <ChevronRight size={15} className="shrink-0 text-primary" />
          </button>
        ))}
      </div>
    </section>
  );
}
