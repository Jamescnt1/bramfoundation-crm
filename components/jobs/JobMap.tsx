"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle, CircleAlert, X } from "lucide-react";
import type { JobWorkspaceTab } from "@/lib/features/job-sales";
import type { useSession } from "../materials/Session";
import type { Facts, jobFlow } from "./jobFlow";
import { buildWorkflow, type Step } from "./workflow";
import styles from "./JobMap.module.css";

const icons = { Completed: CheckCircle2, Active: CircleAlert, Future: Circle };
export default function JobMap({
  facts,
  flow,
  data,
  select,
  closeJob,
}: {
  facts: Facts;
  flow: ReturnType<typeof jobFlow>;
  data?: ReturnType<typeof useSession>;
  select: (tab: JobWorkspaceTab) => void;
  closeJob: () => void;
}) {
  const [modal, show] = useState<Step | null>(null);
  const lanes = buildWorkflow(facts, flow, data);
  const base = "/leads/" + facts.job;
  const refs = data?.directory.verifications ?? [];
  const history = refs.filter(
    (r) =>
      r.job === facts.job && r.name === modal?.name && r.scope === modal?.scope,
  );
  function record(reference: string) {
    if (
      !modal?.scope ||
      !data ||
      !window.confirm(
        reference
          ? "Confirm you checked the entire listed scope against this reference?"
          : "Reopen this step and retain the previous reference in history?",
      )
    )
      return;
    data.update({
      ...data.directory,
      verifications: [
        ...refs,
        { job: facts.job, name: modal.name, scope: modal.scope, reference },
      ],
    });
    show(null);
  }
  function render(item: Step) {
    const Icon = icons[item.state];
    const label = (
      <>
        <span className={styles.title}>
          <Icon size={15} aria-hidden />
          {item.name}
        </span>
        <span className={styles.sub}>{item.detail}</span>
      </>
    );
    const props = {
      className: styles.node,
      "data-state": item.state,
      "aria-label": item.name + " · " + item.state + " · " + item.detail,
    };
    const t = item.target;
    const href =
      t === "edit"
        ? base + "/edit"
        : t === "customer"
          ? "/customers/" + facts.customerId
          : t === "orders"
            ? base + "?tab=materials&orders=1"
            : undefined;
    return (
      <li key={item.name}>
        {href ? (
          <Link {...props} href={href}>
            {label}
          </Link>
        ) : (
          <button
            {...props}
            onClick={() => {
              if (t === "status") return closeJob();
              if (t === "accounting" || t === "reference") return show(item);
              if (t !== "orders" && t !== "customer" && t !== "edit") select(t);
            }}
          >
            {label}
          </button>
        )}
        <ArrowRight className={styles.arrow} aria-hidden size={14} />
      </li>
    );
  }
  return (
    <div className={styles.map}>
      <div className={styles.head}>
        <h2>Job workflow</h2>
        <div className={styles.legend}>
          {Object.entries(icons).map(([name, Icon]) => (
            <span key={name} data-state={name}>
              <Icon size={14} />
              {name}
            </span>
          ))}
        </div>
      </div>
      {lanes.map((lane, i) => (
        <div className={styles.lane} key={lane.name}>
          <h3>
            <small>0{i + 1}</small>
            {lane.name}
          </h3>
          <ol aria-label={lane.name + " workflow"}>{lane.items.map(render)}</ol>
        </div>
      ))}
      {modal && (
        <dialog
          className={styles.dialog}
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => show(null)}
        >
          <button
            className="float-right p-1"
            aria-label="Close"
            onClick={() => show(null)}
          >
            <X size={18} />
          </button>
          <h2>{modal.name}</h2>
          {modal.target === "accounting" ? (
            <>
              <p>
                Use these job orders to match the vendor bill or review payments
                in Accounting.
              </p>
              {data?.stock.orders
                .filter((o) => flow.records.items.some((n) => n.key === o.key))
                .map((o) => (
                  <p key={o.id}>
                    {o.id} · {o.vendor} · {o.sku}
                  </p>
                ))}
              <Link
                className="foundation-primary-action px-4 py-2"
                href="/accounting"
              >
                Open Accounting
              </Link>
            </>
          ) : (
            <>
              <p>
                {modal.name === "Signature"
                  ? "Verify the signed estimate in Files."
                  : "Verify all applicable records in QFloors."}{" "}
                Record a reference only. This does not send, post or pay
                anything.
              </p>
              {modal.name === "Signature" && (
                <p>
                  Included estimates ·{" "}
                  {flow.records.docs
                    .filter(
                      (d) =>
                        d.kind === "EST" &&
                        ["Draft", "Approved"].includes(d.status) &&
                        d.lines.length,
                    )
                    .map((d) => d.id + " " + d.title)
                    .join(", ")}
                </p>
              )}
              <p>
                {modal.detail} · {data?.jobs[facts.job]?.name}
              </p>
              {history.map((r, i) => (
                <p key={i}>{r.reference || "Reopened"}</p>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const ref = String(
                    new FormData(e.currentTarget).get("ref"),
                  ).trim();
                  if (ref) record(ref);
                }}
              >
                <label>
                  Verified reference
                  <input
                    required
                    name="ref"
                    maxLength={160}
                    className="my-2 block w-full rounded-lg border p-2"
                    placeholder="Document number or file name"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button className="foundation-primary-action px-3 py-2">
                    Record verification
                  </button>
                  {modal.state === "Completed" && (
                    <button
                      type="button"
                      className="foundation-secondary-action px-3"
                      onClick={() => record("")}
                    >
                      Reopen
                    </button>
                  )}
                  <button
                    type="button"
                    className="foundation-secondary-action px-3"
                    onClick={() => select("files")}
                  >
                    Open files
                  </button>
                  {modal.name === "Signature" && (
                    <button
                      type="button"
                      className="foundation-secondary-action px-3"
                      onClick={() => select("sales")}
                    >
                      Review estimates
                    </button>
                  )}
                </div>
              </form>
            </>
          )}
        </dialog>
      )}
    </div>
  );
}
