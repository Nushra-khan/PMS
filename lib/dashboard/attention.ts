// Builds the "Needs your attention" list on the dashboard: the few things the
// signed-in person should act on next. Pure so it can be unit tested.

export type AttentionGoal = {
  id: string;
  title: string;
  status: string;
  ownerProfileId: string;
  ownerName: string;
  dueDate: string;
  completionPct: number;
};

export type AttentionEnrollment = {
  cycleId: string;
  cycleLabel: string;
  profileId: string;
  managerProfileId: string;
  employeeName: string;
  reviewStatus: string;
};

export type AttentionItem = {
  id: string;
  kind: "approval" | "review" | "goal" | "flags";
  title: string;
  detail: string;
  href: string;
  urgent: boolean;
};

export type AttentionInput = {
  userId: string;
  role: "employee" | "manager" | "admin";
  today: Date;
  goals: AttentionGoal[];
  pendingApprovals: AttentionGoal[];
  enrollments: AttentionEnrollment[];
  openFlags: number;
};

const OPEN_REVIEW = new Set(["not_started", "in_progress", "overdue"]);
const DUE_SOON_DAYS = 14;
const MAX_ITEMS = 6;

function daysUntil(date: string, today: Date) {
  const due = new Date(`${date.slice(0, 10)}T00:00:00Z`).getTime();
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.round((due - start) / 86_400_000);
}

function dueText(days: number) {
  if (days < 0) return `${Math.abs(days)} day${days === -1 ? "" : "s"} overdue`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due in ${days} days`;
}

export function buildAttentionItems(input: AttentionInput): AttentionItem[] {
  const items: AttentionItem[] = [];
  const canLead = input.role !== "employee";

  if (canLead) {
    // Only submitted goals: a draft can't be approved until its owner sends it.
    const submitted = input.pendingApprovals.filter(
      (g) => g.status === "pending_approval" && g.ownerProfileId !== input.userId
    );

    for (const goal of submitted) {
      items.push({
        id: `approval-${goal.id}`,
        kind: "approval",
        title: `Approve ${goal.ownerName}'s goal`,
        detail: goal.title,
        href: "/goals/approvals",
        urgent: false
      });
    }
  }

  for (const enrollment of input.enrollments) {
    if (!OPEN_REVIEW.has(enrollment.reviewStatus)) continue;
    const overdue = enrollment.reviewStatus === "overdue";

    if (enrollment.profileId === input.userId) {
      items.push({
        id: `self-${enrollment.cycleId}`,
        kind: "review",
        title: "Finish your self-review",
        detail: overdue ? `${enrollment.cycleLabel} · overdue` : enrollment.cycleLabel,
        href: `/reviews/${enrollment.cycleId}`,
        urgent: overdue
      });
    } else if (enrollment.managerProfileId === input.userId) {
      items.push({
        id: `manager-${enrollment.cycleId}-${enrollment.profileId}`,
        kind: "review",
        title: `Review ${enrollment.employeeName}`,
        detail: overdue ? `${enrollment.cycleLabel} · overdue` : enrollment.cycleLabel,
        href: `/reviews/${enrollment.cycleId}`,
        urgent: overdue
      });
    }
  }

  for (const goal of input.goals) {
    if (goal.ownerProfileId !== input.userId) continue;

    if (goal.status === "draft") {
      items.push({
        id: `draft-${goal.id}`,
        kind: "goal",
        title: "Submit your draft goal",
        detail: goal.title,
        href: "/goals",
        urgent: false
      });
      continue;
    }

    if (goal.status === "active" && goal.completionPct < 100) {
      const days = daysUntil(goal.dueDate, input.today);

      if (days <= DUE_SOON_DAYS) {
        items.push({
          id: `due-${goal.id}`,
          kind: "goal",
          title: goal.title,
          detail: `${dueText(days)} · ${goal.completionPct}% done`,
          href: "/goals",
          urgent: days < 0
        });
      }
    }
  }

  if (canLead && input.openFlags > 0) {
    items.push({
      id: "flags",
      kind: "flags",
      title: `${input.openFlags} open flag${input.openFlags === 1 ? "" : "s"} to look at`,
      detail: "Feedback that needs a follow-up",
      href: "/flags",
      urgent: false
    });
  }

  // Overdue things first, then keep the original order.
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => Number(b.item.urgent) - Number(a.item.urgent) || a.index - b.index)
    .map(({ item }) => item)
    .slice(0, MAX_ITEMS);
}
