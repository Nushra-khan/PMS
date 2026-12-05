import Link from "next/link";
import { CheckCircle2, ChevronRight, ClipboardCheck, Flag, Goal, MessageSquareText } from "lucide-react";

import { AttentionItem } from "@/lib/dashboard/attention";
import { cn } from "@/lib/utils";

const ICONS: Record<AttentionItem["kind"], JSX.Element> = {
  approval: <ClipboardCheck className="h-4 w-4" />,
  review: <MessageSquareText className="h-4 w-4" />,
  goal: <Goal className="h-4 w-4" />,
  flags: <Flag className="h-4 w-4" />
};

export function AttentionList({ items }: { items: AttentionItem[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold text-ink">Needs your attention</h2>

      {items.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl border border-ink/10 bg-panel px-5 py-4 text-sm text-ink/70">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          You&apos;re all caught up. Nothing needs you right now.
        </p>
      ) : (
        <ul className="divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-panel">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className="group flex items-center gap-3 px-5 py-3 transition hover:bg-brand-soft/40"
              >
                <span
                  className={cn(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-full",
                    item.urgent ? "bg-rose-100 text-rose-700" : "bg-cerulean/30 text-ink/70"
                  )}
                >
                  {ICONS[item.kind]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{item.title}</span>
                  <span className={cn("block truncate text-xs", item.urgent ? "text-rose-700" : "text-ink/55")}>
                    {item.detail}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink/30 transition group-hover:translate-x-0.5 group-hover:text-brand" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
