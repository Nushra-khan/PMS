import { ReactNode } from "react";

import { cn } from "@/lib/utils";

type SectionCardProps = {
  /** Still accepted for older call sites, but not shown. */
  eyebrow?: string;
  title: string;
  description?: string;
  /** Wrap the content in a panel. Use it for forms and loose text, not for lists or tables. */
  boxed?: boolean;
  actions?: ReactNode;
  children: ReactNode;
};

export function SectionCard({ title, description, boxed = false, actions, children }: SectionCardProps) {
  return (
    <section className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h2 className="text-xl font-semibold text-ink">{title}</h2>
          {description ? <p className="text-sm text-ink/55">{description}</p> : null}
        </div>
        {actions}
      </div>
      <div className={cn(boxed && "rounded-xl border border-ink/10 bg-panel p-5 shadow-soft sm:p-6")}>
        {children}
      </div>
    </section>
  );
}
