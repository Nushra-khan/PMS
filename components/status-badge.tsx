import { cn, titleCase } from "@/lib/utils";

type StatusBadgeProps = {
  value: string;
};

type Tone = "neutral" | "info" | "progress" | "success" | "danger";

// One tone per meaning, so the same colour always says the same thing:
// grey = not started, blue = live, amber = waiting on someone,
// green = done, red = needs attention now.
const TONES: Record<Tone, { badge: string; dot: string }> = {
  neutral: { badge: "bg-ink/[0.05] text-ink/70 ring-ink/15", dot: "bg-ink/35" },
  info: { badge: "bg-sky-50 text-sky-800 ring-sky-600/20", dot: "bg-sky-500" },
  progress: { badge: "bg-amber-50 text-amber-800 ring-amber-600/25", dot: "bg-amber-500" },
  success: { badge: "bg-emerald-50 text-emerald-800 ring-emerald-600/20", dot: "bg-emerald-500" },
  danger: { badge: "bg-rose-50 text-rose-800 ring-rose-600/20", dot: "bg-rose-500" }
};

const SUCCESS = new Set([
  "completed",
  "shared",
  "finalized",
  "submitted",
  "sent",
  "confirm",
  "confirmed",
  "resolved",
  "approved",
  "meets_expectations",
  "above_expectations"
]);
const DANGER = new Set([
  "blocked",
  "overdue",
  "high",
  "critical",
  "terminated",
  "terminate",
  "failed",
  "escalated",
  "below_expectations",
  "open"
]);
const PROGRESS = new Set([
  "pending_approval",
  "in_progress",
  "under_review",
  "ready_for_cross_share",
  "scheduled",
  "queued",
  "paused",
  "extended",
  "extend",
  "soft"
]);
const INFO = new Set(["active"]);

// Friendlier words for a few stored values.
const LABELS: Record<string, string> = {
  pending_approval: "Waiting approval",
  confirm: "Confirmed",
  extend: "Extended",
  terminate: "Terminated",
  ready_for_cross_share: "Ready to share",
  not_active: "Inactive"
};

function toneFor(value: string): Tone {
  const key = value.toLowerCase().replaceAll(" ", "_");
  if (SUCCESS.has(key)) return "success";
  if (DANGER.has(key)) return "danger";
  if (PROGRESS.has(key) || key.startsWith("waiting")) return "progress";
  if (INFO.has(key)) return "info";
  return "neutral";
}

export function statusLabel(value: string) {
  const key = value.toLowerCase().replaceAll(" ", "_");
  if (LABELS[key]) return LABELS[key];
  const words = titleCase(value).toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function StatusBadge({ value }: StatusBadgeProps) {
  const tone = TONES[toneFor(value)];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        tone.badge
      )}
    >
      <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />
      {statusLabel(value)}
    </span>
  );
}
