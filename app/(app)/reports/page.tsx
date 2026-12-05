import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { DataTable } from "@/components/data-table";
import { SectionCard } from "@/components/section-card";
import { StatStrip } from "@/components/stat-strip";
import { StatusBadge } from "@/components/status-badge";
import { requireSession } from "@/lib/auth/session";
import { getReportsPageData, reportDatasets } from "@/lib/db/reports";
import { formatDate, formatDateTime } from "@/lib/utils";

const exportLabels: Record<(typeof reportDatasets)[number], string> = {
  goals: "Goals CSV",
  reviews: "Reviews CSV",
  probation: "Probation CSV",
  flags: "Flags CSV",
  audit: "Audit CSV"
};

export default async function ReportsPage() {
  const session = await requireSession();
  const reports = await getReportsPageData(session);

  return (
    <AppShell
      session={session}
      title="Reports"
      description="Summaries and CSV downloads."
    >
      <StatStrip items={reports.stats} />

      <SectionCard
        eyebrow="Downloads"
        title="Downloads"
        description="Exports include only what you're allowed to see."
      >
        <div className="flex flex-wrap gap-3">
          {reportDatasets.map((dataset) => (
            <Link
              key={dataset}
              href={`/reports/export/${dataset}`}
              className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong"
            >
              {exportLabels[dataset]}
            </Link>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        eyebrow="Goal report"
        title="Goals"
      >
        {reports.goals.length === 0 ? (
          <EmptyState>No goals to report on yet.</EmptyState>
        ) : (
          <DataTable
            headers={["Goal", "Owner", "Status", "Weightage", "Due date", "Progress"]}
            rows={reports.goals.slice(0, 8).map((goal) => [
              goal.title,
              goal.ownerName,
              <StatusBadge key={`${goal.title}-status`} value={goal.status} />,
              `${goal.weightage}%`,
              formatDate(goal.dueDate),
              `${goal.completionPct}%`
            ])}
          />
        )}
      </SectionCard>

      <section className="grid gap-6 xl:grid-cols-2">
        <SectionCard
          eyebrow="Review report"
          title="Reviews"
        >
          {reports.reviews.length === 0 ? (
            <EmptyState>No reviews to report on yet.</EmptyState>
          ) : (
            <DataTable
              headers={["Employee", "Cycle", "Review", "Discussion"]}
              rows={reports.reviews.slice(0, 6).map((review) => [
                review.employeeName,
                review.cycleLabel,
                <StatusBadge key={`${review.employeeName}-review`} value={review.reviewStatus} />,
                <StatusBadge key={`${review.employeeName}-discussion`} value={review.discussionStatus} />
              ])}
            />
          )}
        </SectionCard>

        <SectionCard
          eyebrow="Probation report"
          title="Probation"
        >
          {reports.probation.length === 0 ? (
            <EmptyState>No probation cases to report on.</EmptyState>
          ) : (
            <DataTable
              headers={["Employee", "Status", "Call", "Shared"]}
              rows={reports.probation.slice(0, 6).map((entry) => [
                entry.employeeName,
                <StatusBadge key={`${entry.employeeName}-probation`} value={entry.status} />,
                entry.confirmationCallDate ? formatDate(entry.confirmationCallDate) : "Not set",
                `${entry.checkpointsShared}/${entry.checkpointsTotal}`
              ])}
            />
          )}
        </SectionCard>
      </section>

      <SectionCard
        eyebrow="Risk report"
        title="Flags and audit"
      >
        <div className="grid gap-6 xl:grid-cols-2">
          <div>
            <p className="mb-3 text-sm font-semibold text-ink/70">
              Flags
            </p>
            {reports.flags.length === 0 ? (
              <EmptyState>No flags.</EmptyState>
            ) : (
              <DataTable
                headers={["Employee", "Severity", "Status"]}
                rows={reports.flags.slice(0, 5).map((flag) => [
                  flag.employeeName,
                  <StatusBadge key={`${flag.employeeName}-severity`} value={flag.severity} />,
                  <StatusBadge key={`${flag.employeeName}-flag-status`} value={flag.status} />
                ])}
              />
            )}
          </div>

          <div>
            <p className="mb-3 text-sm font-semibold text-ink/70">
              Audit
            </p>
            {reports.audit.length === 0 ? (
              <EmptyState>No activity yet.</EmptyState>
            ) : (
              <DataTable
                headers={["Action", "Actor", "When"]}
                rows={reports.audit.slice(0, 5).map((entry) => [
                  <StatusBadge key={`${entry.createdAt}-action`} value={entry.action} />,
                  entry.actorName,
                  formatDateTime(entry.createdAt)
                ])}
              />
            )}
          </div>
        </div>
      </SectionCard>
    </AppShell>
  );
}
