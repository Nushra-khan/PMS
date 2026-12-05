import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { DataTable } from "@/components/data-table";
import { SectionCard } from "@/components/section-card";
import { StatusBadge } from "@/components/status-badge";
import { requireSession } from "@/lib/auth/session";
import { getReviewsPageData } from "@/lib/db/reviews";
import { formatDate } from "@/lib/utils";

export default async function ReviewsPage() {
  const session = await requireSession();
  const { cycles, enrollments } = await getReviewsPageData(session);

  return (
    <AppShell
      session={session}
      title="Reviews"
      description="Your review cycles and their progress."
    >
      <SectionCard
        eyebrow="Cycle overview"
        title="Cycles"
      >
        {cycles.length === 0 ? (
          <EmptyState>No review cycles to show yet.</EmptyState>
        ) : (
          <DataTable
            headers={["Cycle", "Window", "Trigger", "Close", "Details"]}
            rows={cycles.map((cycle) => [
              cycle.label,
              cycle.goalWindowLabel,
              formatDate(cycle.triggerDate),
              formatDate(cycle.closeDate),
              <Link
                key={cycle.id}
                href={`/reviews/${cycle.id}`}
                className="text-sm font-medium text-brand-strong underline-offset-4 hover:underline"
              >
                Open cycle
              </Link>
            ])}
          />
        )}
      </SectionCard>

      <SectionCard
        eyebrow="Submission monitor"
        title="Progress"
      >
        {enrollments.length === 0 ? (
          <EmptyState>No one is enrolled yet.</EmptyState>
        ) : (
          <DataTable
            headers={["Employee", "Cycle", "Review status", "Discussion", "Manager"]}
            rows={enrollments.map((enrollment) => [
              <span key={`${enrollment.id}-name`} className="font-medium text-ink">
                {enrollment.employeeName}
              </span>,
              <Link
                key={`${enrollment.id}-cycle`}
                href={`/reviews/${enrollment.cycleId}`}
                className="text-brand-strong underline-offset-4 hover:underline"
              >
                {enrollment.cycleLabel}
              </Link>,
              <StatusBadge
                key={`${enrollment.id}-status`}
                value={enrollment.reviewStatus}
              />,
              <StatusBadge
                key={`${enrollment.id}-discussion`}
                value={enrollment.discussionStatus}
              />,
              enrollment.managerName
            ])}
          />
        )}
      </SectionCard>
    </AppShell>
  );
}
