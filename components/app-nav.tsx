"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, ReactNode } from "react";

import { cn } from "@/lib/utils";

export type AppNavItem = {
  href: string;
  group: string;
  label: string;
  icon: ReactNode;
  /** Items waiting, shown as a badge when above zero. */
  count?: number;
};

// The most specific matching link wins, so /goals/approvals highlights
// Approvals rather than Goals.
function activeHref(pathname: string, items: AppNavItem[]) {
  return items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

export function AppNav({ items }: { items: AppNavItem[] }) {
  const pathname = usePathname() ?? "";
  const current = activeHref(pathname, items);
  const groups = Array.from(new Set(items.map((item) => item.group)));
  const showHeadings = groups.length > 1;

  return (
    <nav
      aria-label="Main"
      className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0"
    >
      {groups.map((group, groupIndex) => (
        <Fragment key={group}>
          {showHeadings ? (
            <p
              className={cn(
                "hidden px-3 pb-1 text-xs font-medium text-white/40 lg:block",
                groupIndex > 0 && "lg:mt-5"
              )}
            >
              {group}
            </p>
          ) : null}
          {items
            .filter((item) => item.group === group)
            .map((item) => {
              const isActive = item.href === current;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                    isActive
                      ? "bg-white/10 text-white shadow-[inset_2px_0_0_rgb(var(--cerulean))]"
                      : "text-white/65 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <span className={cn(isActive ? "text-cerulean" : "text-white/50")}>{item.icon}</span>
                  <span className="flex-1">{item.label}</span>
                  {item.count ? (
                    <span
                      aria-label={`${item.count} waiting`}
                      className="min-w-5 rounded-full bg-cerulean px-1.5 text-center text-xs font-semibold leading-5 text-ink"
                    >
                      {item.count}
                    </span>
                  ) : null}
                </Link>
              );
            })}
        </Fragment>
      ))}
    </nav>
  );
}
