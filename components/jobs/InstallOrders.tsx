"use client";
import { useSession } from "../materials/Session";
import WorkOrders from "../estimating/WorkOrders";

export default function InstallOrders({
  job,
  name,
  address,
}: {
  job: string;
  name: string;
  address: string;
}) {
  const { jobs, ready } = useSession();
  const docs = jobs[job]?.book.docs ?? [];
  if (!ready) return <p>Loading installer orders…</p>;
  const sales = docs.filter(
    (d) =>
      d.status === "Approved" &&
      !d.credit &&
      ["SO", "CO"].includes(d.kind) &&
      d.lines.some((l) => l.kind === "Labor"),
  );
  if (!sales.length) return null;
  return (
    <div className="mb-4 space-y-2 text-sm">
      {sales.map((source) => (
        <WorkOrders
          key={source.id}
          source={source}
          job={job}
          docs={docs}
          name={name}
          address={address}
        />
      ))}
    </div>
  );
}
