"use client";

import Link from "next/link";
import JobMap from "./JobMap";
import { ArrowRight } from "lucide-react";
import { useSession } from "../materials/Session";
import type { JobWorkspaceTab } from "@/lib/features/job-sales";
import { jobFlow, steps, type Facts } from "./jobFlow";

type Props = {
  facts: Facts;
  closeJob: () => void;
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
  return <Overview {...props} data={data} flow={jobFlow(props.facts, data)} />;
}

export default function Overview({
  facts,
  owner,
  due,
  select,
  closeJob,
  data,
  flow = jobFlow(facts),
}: Props & {
  data?: ReturnType<typeof useSession>;
  flow?: ReturnType<typeof jobFlow>;
}) {
  const primary =
    "foundation-primary-action min-h-11 gap-2 px-4 text-sm shrink-0";
  const action = (
    <>
      {flow.label}
      <ArrowRight size={16} />
    </>
  );
  const target = flow.target;
  return (
    <section
      aria-label="Job progress"
      className="mt-3 rounded-xl border border-gray-200 bg-white shadow-sm"
    >
      <div className="mx-3 mt-3 flex flex-col gap-3 rounded-lg bg-accent p-4 sm:mx-4 sm:flex-row sm:items-center sm:justify-between">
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
          <Link className={primary} href={`/leads/${facts.job}?tab=calendar`}>
            {action}
          </Link>
        ) : (
          <button className={primary} onClick={() => select(target)}>
            {action}
          </button>
        )}
      </div>
      <JobMap
        facts={facts}
        flow={flow}
        data={data}
        select={select}
        closeJob={closeJob}
      />
    </section>
  );
}
