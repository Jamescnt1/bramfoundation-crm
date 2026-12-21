import { jobTabs, type JobWorkspaceTab } from "@/lib/features/job-sales";

type Props = {
  activeTab: JobWorkspaceTab;
  selectTab: (id: JobWorkspaceTab) => void;
  layoutsEnabled: boolean;
  salesEnabled: boolean;
  practice?: boolean;
};
export default function JobTabs({
  activeTab,
  selectTab,
  layoutsEnabled,
  salesEnabled,
  practice = false,
}: Props) {
  const nav = jobTabs(salesEnabled, layoutsEnabled);
  const main = nav.filter(([id]) =>
    ["overview", "sales", "materials", "production", "files"].includes(id),
  );
  const more = nav.filter((item) => !main.includes(item));
  const secondary = more.find(([id]) => id === activeTab);
  return (
    <nav
      aria-label="Job workspace sections"
      className="sticky top-0 z-20 mt-3 flex flex-wrap items-center gap-1 rounded-t-xl border border-gray-200 bg-white p-1 shadow-sm"
    >
      <div
        className="flex grow flex-wrap"
        role="tablist"
        aria-label="Job sections"
      >
        {main.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            disabled={practice && id !== "sales" && id !== "overview"}
            onClick={() => selectTab(id)}
            className={
              "min-h-10 grow rounded-lg px-2 text-xs font-semibold disabled:opacity-50 sm:px-4 sm:text-sm " +
              (activeTab === id
                ? "bg-primary text-white"
                : "text-gray-700 hover:bg-accent")
            }
          >
            {id === "production" ? "Install" : label}
          </button>
        ))}
      </div>
      <select
        aria-label="More job sections"
        disabled={practice}
        className={
          "min-h-10 max-w-40 grow rounded-lg border border-gray-200 px-2 text-xs font-semibold sm:grow-0 sm:text-sm " +
          (secondary ? "bg-primary text-white" : "bg-white text-gray-700")
        }
        value={secondary?.[0] ?? ""}
        onChange={(e) => selectTab(e.target.value as JobWorkspaceTab)}
      >
        <option value="" disabled>
          More
        </option>
        {more.map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </nav>
  );
}
