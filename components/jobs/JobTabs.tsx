import { jobTabs, type JobWorkspaceTab } from "@/lib/features/job-sales";

type Props = {
  activeTab: JobWorkspaceTab;
  selectTab: (id:JobWorkspaceTab)=>void;
  layoutsEnabled: boolean;
  salesEnabled: boolean;
  practice?: boolean;
};

export default function JobTabs({activeTab,selectTab,layoutsEnabled,salesEnabled,practice=false}:Props) {
  const nav = jobTabs(salesEnabled, layoutsEnabled);
  return (
      <nav className="job-workspace-tabs sticky top-0 z-20 mt-3 flex gap-1 overflow-x-auto overflow-y-hidden rounded-t-lg border border-blue-700 border-b-0 bg-blue-600 px-2 pt-2 shadow-sm" role="tablist" aria-label="Job workspace sections">
        {nav.map(([id, label]) => (
          <button
            key={id}
            disabled={practice && id !== "sales" && id !== "overview"}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => selectTab(id)}
            className={`min-h-10 whitespace-nowrap rounded-t-md border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
              activeTab === id
                ? "relative -mb-px border-blue-200 border-b-white bg-white text-blue-800"
                : "border-transparent text-white hover:bg-blue-700 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>
  );
}
