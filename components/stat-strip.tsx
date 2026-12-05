import Link from "next/link";
import { CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";

export type StatStripItem = {
  label: string;
  value: string | number;
  description?: string;
  /** When set, the stat opens the matching list. */
  href?: string;
};

/** A row of headline numbers in one panel, split by hairlines. */
export function StatStrip({ items }: { items: StatStripItem[] }) {
  return (
    <section
      style={{ "--stat-count": items.length } as CSSProperties}
      className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-ink/10 bg-ink/10 xl:grid-cols-[repeat(var(--stat-count),minmax(0,1fr))] [&>*]:bg-panel"
    >
      {items.map((item) => {
        const body = (
          <>
            <p className="flex items-center justify-between gap-2 text-sm text-ink/60">
              {item.label}
              {item.href ? (
                <ArrowUpRight className="h-4 w-4 text-ink/30 transition group-hover:text-brand" />
              ) : null}
            </p>
            <p className="mt-1 font-display text-2xl font-semibold sm:text-3xl text-ink tabular-nums">{item.value}</p>
            {item.description ? (
              <p className="mt-0.5 text-xs text-ink/50">{item.description}</p>
            ) : null}
          </>
        );

        return item.href ? (
          <Link
            key={item.label}
            href={item.href}
            className="group block px-4 py-3 transition hover:!bg-brand-soft sm:px-5 sm:py-4"
          >
            {body}
          </Link>
        ) : (
          <div key={item.label} className="px-4 py-3 sm:px-5 sm:py-4">
            {body}
          </div>
        );
      })}
    </section>
  );
}
