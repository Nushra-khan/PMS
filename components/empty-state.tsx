import Link from "next/link";
import { ReactNode } from "react";

type EmptyStateProps = {
  children: ReactNode;
  action?: { href: string; label: string };
};

export function EmptyState({ children, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-ink/15 px-4 py-8 text-center text-sm text-ink/55">
      <p>{children}</p>
      {action ? (
        <Link
          href={action.href}
          className="rounded-lg border border-ink/15 bg-panel px-4 py-2 text-sm font-medium text-ink shadow-sm transition hover:bg-canvas"
        >
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}
