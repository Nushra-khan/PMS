import { cn } from "@/lib/utils";

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <span className={cn("flex min-w-28 items-center gap-2", className)}>
      <span
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10"
      >
        <span
          className={cn("block h-full rounded-full", pct >= 100 ? "bg-emerald-700" : "bg-brand")}
          style={{ width: `${pct}%` }}
        />
      </span>
      <span className="w-9 text-right text-xs tabular-nums text-ink/60">{pct}%</span>
    </span>
  );
}
