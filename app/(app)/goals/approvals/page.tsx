import { AppShell } from "@/components/app-shell";
import { FlashMessage } from "@/components/flash-message";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { DataTable } from "@/components/data-table";
import { SectionCard } from "@/components/section-card";
import { StatusBadge } from "@/components/status-badge";
import { resolveGoalApprovalAction } from "@/app/(app)/goals/actions";
import { requireSession } from "@/lib/auth/session";
import { getGoalApprovalPageData } from "@/lib/db/goals";
import { formatDateTime } from "@/lib/utils";

export default async function GoalApprovalsPage({
  searchParams
}: {
  searchParams?: { status?: string; message?: string };
}) {
  const session = await requireSession(["manager", "admin"]);
  const { pendingApprovals, events } = await getGoalApprovalPageData(session);
  const status = searchParams?.status;
  const message = searchParams?.message;

  return (
    <AppShell
      session={session}
      title="Approvals"
      description="Goals waiting for your decision."
    >
      <FlashMessage status={status} message={message} />

      <SectionCard
        eyebrow="Queue"
        title="Waiting for you"
      >
        {pendingApprovals.length === 0 ? (
          <EmptyState action={{ href: "/goals", label: "View all goals" }}>You&apos;re all caught up. No goals are waiting for you.</EmptyState>
        ) : (
          <DataTable
            headers={["Goal", "Owner", "Status", "Weightage", "Decision"]}
            rows={pendingApprovals.map((goal) => [
              <div key={`${goal.id}-goal`}>
                <p className="font-medium text-ink">{goal.title}</p>
                <p className="text-xs text-ink/55">{goal.summary}</p>
              </div>,
              goal.ownerName,
              <StatusBadge key={`${goal.id}-status`} value={goal.status} />,
              `${goal.weightage}%`,
              <form
                key={`${goal.id}-form`}
                action={resolveGoalApprovalAction}
                className="grid gap-2"
              >
                <input type="hidden" name="goalId" value={goal.id} />
                <input
                  name="weightage"
                  type="number"
                  min={0}
                  max={100}
                  defaultValue={goal.weightage}
                  className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                  placeholder="Weightage"
                />
                <input
                  name="notes"
                  className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                  placeholder="Approval notes"
                />
                <div className="flex flex-wrap gap-2">
                  <SubmitButton
                    name="intent"
                    value="approve"
                    className="rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                    Approve
                  </SubmitButton>
                  <SubmitButton
                    name="intent"
                    value="reject"
                    className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-xs font-medium text-ink shadow-sm transition hover:bg-canvas">
                    Send back
                  </SubmitButton>
                </div>
              </form>
            ])}
          />
        )}
      </SectionCard>

      <SectionCard
        eyebrow="Event log"
        title="History"
      >
        {events.length === 0 ? (
          <EmptyState>No history yet.</EmptyState>
        ) : (
          <DataTable
            headers={["Action", "Goal", "Actor", "Timestamp", "Notes"]}
            rows={events.map((event) => [
              <StatusBadge key={`${event.id}-action`} value={event.action} />,
              event.goalTitle,
              event.actorName,
              formatDateTime(event.createdAt),
              event.notes ?? "No notes"
            ])}
          />
        )}
      </SectionCard>
    </AppShell>
  );
}
