export const liveFms=process.env.NEXT_PUBLIC_FMS_LIVE==="1";
export function canUseSales(employee: {active:boolean;role:string} | null) {
  return (liveFms || process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_FMS_DEMO === "1") &&
    employee?.active === true && employee.role === "administrator";
}

const tabs = [
  ["overview","Overview"], ["sales","Sales"], ["materials","Materials"], ["notes","Notes"], ["timeline","Timeline"],
  ["tasks","Tasks"], ["calendar","Calendar"], ["production","Production"], ["files","Files"],
  ["layouts","Layouts"], ["photos","Photos"], ["communications","Communications"],
] as const;
export type JobWorkspaceTab = typeof tabs[number][0];

export function jobTabs(sales:boolean, layouts:boolean) {
  return tabs.filter(([id]) => ((id !== "sales" && id !== "materials") || sales) && (id !== "layouts" || layouts));
}

export function resolveJobTab(tab:string | undefined,sales:boolean,layouts:boolean):JobWorkspaceTab {
  const requested = tab === "installations" ? "production" : tab;
  return jobTabs(sales,layouts).find(([id])=>id===requested)?.[0] ?? "overview";
}
