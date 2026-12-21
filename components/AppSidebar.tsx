"use client";

import Link, { useLinkStatus } from "next/link";
import {
  Package,
  Tags,
  Calculator,
  BarChart3,
  Building2,
  CalendarDays,
  CheckSquare,
  ContactRound,
  LayoutDashboard,
  LoaderCircle,
  Settings,
  UsersRound,
  Workflow,
} from "lucide-react";
import { usePathname } from "next/navigation";
import FoundationBrand from "@/components/branding/FoundationBrand";
import type { Employee } from "@/lib/services/employees";
import { canViewCompanyDashboard } from "@/lib/auth/roles";

import {canUseSales} from "@/lib/features/job-sales";

const navigation = [
  {
    name: "My Dashboard",
    href: "/my-dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Leads",
    href: "/leads",
    icon: UsersRound,
  },
  {
    name: "Customers",
    href: "/customers",
    icon: ContactRound,
  },
  {
    name: "Pipeline",
    href: "/pipeline",
    icon: Workflow,
  },
  {
    name: "Calendar",
    href: "/calendar",
    icon: CalendarDays,
  },
  {
    name: "Tasks",
    href: "/tasks",
    icon: CheckSquare,
  },
  {
    name: "Settings",
    href: "/settings",
    icon: Settings,
  },
];

export function getNavigationItems(employee: Employee | null) {
  return employee && canViewCompanyDashboard(employee.role)
    ? [
        { name: "Company Dashboard", href: "/company", icon: Building2 },
        ...navigation.slice(0,4),
        ...(canUseSales(employee) ? [
          { name: "Work Orders", href: "/work-orders", icon: CheckSquare },
          { name: "Materials & Inventory", href: "/materials", icon: Package },
          { name: "Products & Vendors", href: "/products", icon: Tags },
          { name: "Accounting", href: "/accounting", icon: Calculator },
        ] : []),
        ...navigation.slice(4),
        { name: "Reports", href: "/reports", icon: BarChart3 },
      ]
    : navigation;
}

export function NavigationLinks({
  employee,
  pathname,
  onNavigate,
}: {
  employee: Employee | null;
  pathname: string;
  onNavigate?: () => void;
}) {
  const items = getNavigationItems(employee);

  function isActive(href: string) {
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  }

  return (
    <nav className="space-y-1 p-4">
      {items.map((item) => {
        const active = isActive(item.href);
        const Icon = item.icon;

        return (
          <Link
            key={item.name}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-md px-4 py-3 text-sm font-medium transition ${
              active
                ? "bg-blue-600 text-white shadow-sm"
                : "text-gray-300 hover:bg-gray-800 hover:text-white"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">{item.name}</span>
            <NavigationPending />
          </Link>
        );
      })}
    </nav>
  );
}

function NavigationPending() {
  const { pending } = useLinkStatus();
  return pending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-label="Loading" /> : null;
}

export default function AppSidebar({ employee }: { employee: Employee | null }) {
  const pathname = usePathname();

  return (
    <aside className="hidden min-h-screen w-64 flex-shrink-0 border-r border-gray-800 bg-gray-900 lg:block">
      <div className="flex h-20 items-center border-b border-gray-800 px-4">
        <FoundationBrand />
      </div>

      <NavigationLinks employee={employee} pathname={pathname} />
    </aside>
  );
}
