import Link from "next/link";
import { ReactNode } from "react";
import {
  BellDot,
  BarChart3,
  CalendarClock,
  ClipboardList,
  Flag,
  Gauge,
  Goal,
  LogOut,
  ShieldCheck,
  TimerReset,
  Users
} from "lucide-react";

import { AppNav, AppNavItem } from "@/components/app-nav";
import { BrandMark } from "@/components/brand-mark";
import { getNavCounts } from "@/lib/db/nav-counts";
import { AppSession, Role } from "@/lib/types";
import { initials } from "@/lib/utils";

type AppShellProps = {
  session: AppSession;
  title: string;
  description: string;
  children: ReactNode;
};

const navigation: Array<{
  href: string;
  group: string;
  label: string;
  icon: ReactNode;
  roles: Role[];
}> = [
  {
    href: "/dashboard",
    group: "My work",
    label: "Dashboard",
    icon: <Gauge className="h-4 w-4" />,
    roles: ["employee", "manager", "admin"]
  },
  {
    href: "/goals",
    group: "My work",
    label: "Goals",
    icon: <Goal className="h-4 w-4" />,
    roles: ["employee", "manager", "admin"]
  },
  {
    href: "/goals/approvals",
    group: "Team",
    label: "Approvals",
    icon: <ClipboardList className="h-4 w-4" />,
    roles: ["manager", "admin"]
  },
  {
    href: "/probation",
    group: "My work",
    label: "Probation",
    icon: <TimerReset className="h-4 w-4" />,
    roles: ["employee", "manager", "admin"]
  },
  {
    href: "/reviews",
    group: "My work",
    label: "Reviews",
    icon: <BellDot className="h-4 w-4" />,
    roles: ["employee", "manager", "admin"]
  },
  {
    href: "/flags",
    group: "Team",
    label: "Flags",
    icon: <Flag className="h-4 w-4" />,
    roles: ["manager", "admin"]
  },
  {
    href: "/reports",
    group: "My work",
    label: "Reports",
    icon: <BarChart3 className="h-4 w-4" />,
    roles: ["employee", "manager", "admin"]
  },
  {
    href: "/admin/people",
    group: "Admin",
    label: "People",
    icon: <Users className="h-4 w-4" />,
    roles: ["admin"]
  },
  {
    href: "/admin/cycles",
    group: "Admin",
    label: "Review cycles",
    icon: <CalendarClock className="h-4 w-4" />,
    roles: ["admin"]
  },
  {
    href: "/admin/settings",
    group: "Admin",
    label: "Settings",
    icon: <ShieldCheck className="h-4 w-4" />,
    roles: ["admin"]
  }
];

function roleLabel(role: Role) {
  if (role === "admin") {
    return "Admin (HR)";
  }

  if (role === "manager") {
    return "Manager";
  }

  return "Employee";
}

export async function AppShell({
  session,
  title,
  description,
  children
}: AppShellProps) {
  const counts = await getNavCounts(session);
  const items: AppNavItem[] = navigation
    .filter((item) => item.roles.includes(session.role))
    .map(({ href, group, label, icon }) => ({ href, group, label, icon, count: counts[href] }));

  return (
    <div className="min-h-screen bg-canvas text-ink lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="bg-sidebar text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5 lg:pb-6">
          <Link href="/dashboard" aria-label="PMS Pro home">
            <BrandMark />
          </Link>

          <form action="/api/logout" method="post" className="lg:hidden">
            <button
              type="submit"
              aria-label="Sign out"
              className="grid h-9 w-9 place-items-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>

        <div className="scrollbar-on-dark px-4 pb-3 lg:flex-1 lg:overflow-y-auto lg:pb-0">
          <AppNav items={items} />
        </div>

        <div className="hidden border-t border-white/10 p-4 lg:block">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-cerulean/20 text-xs font-semibold text-cerulean">
              {initials(session.profile.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{session.profile.name}</p>
              <p className="truncate text-xs text-white/55">{roleLabel(session.role)}</p>
            </div>
            <form action="/api/logout" method="post">
              <button
                type="submit"
                aria-label="Sign out"
                title="Sign out"
                className="grid h-8 w-8 place-items-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="border-b border-ink/10 bg-panel">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-5 sm:px-6 lg:px-8">
            <h1 className="text-2xl font-semibold text-ink sm:text-[1.75rem]">{title}</h1>
            <p className="text-sm text-ink/55">{description}</p>
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
