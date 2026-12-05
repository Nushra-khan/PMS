import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { AttentionList } from "@/components/attention-list";
import { PersonName } from "@/components/avatar";
import { DataTable } from "@/components/data-table";
import { ProgressBar } from "@/components/progress-bar";
import { SectionCard } from "@/components/section-card";
import { StatStrip } from "@/components/stat-strip";
import { StatusBadge } from "@/components/status-badge";
import { requireSession } from "@/lib/auth/session";
import { TrendChart } from "@/components/trend-chart";
import { getDashboardPageData } from "@/lib/db/dashboard";
import { getDashboardTrends } from "@/lib/db/trends";
import { cn, describeDue, formatDateTime, titleCase } from "@/lib/utils";

export default async function DashboardPage({
  searchParams
}: {
  searchParams?: { view?: string };
}) {
  const session = await requireSession();
  const [dashboard, trends] = await Promise.all([
    getDashboardPageData(session, searchParams?.view),
    getDashboardTrends(session)
  ]);

  return (
    <AppShell
      session={session}
      title="Dashboard"
      description="Your goals, reviews and alerts at a glance."
    >
      <AttentionList items={dashboard.attention} />

      {session.role === "manager" ? (
        <nav
          aria-label="Dashboard view"
          className="inline-flex w-fit rounded-lg bg-panel p-1 ring-1 ring-inset ring-ink/10"
        >
          {[
            { view: "me", label: "My performance" },
            { view: "team", label: "My team" }
          ].map((option) => (
            <Link
              key={option.view}
              href={`/dashboard?view=${option.view}`}
              aria-current={dashboard.view === option.view ? "page" : undefined}
              className={cn(
                "rounded-md px-4 py-1.5 text-sm font-medium transition",
                dashboard.view === option.view ? "bg-brand text-white shadow-sm" : "text-ink/70 hover:text-ink"
              )}
            >
              {option.label}
            </Link>
          ))}
        </nav>
      ) : null}

      <StatStrip items={dashboard.stats} />

      <SectionCard
        eyebrow="Trends"
        title="Last six months"
        description={
          session.role === "employee"
            ? "How feedback about you has moved over time."
            : "Feedback scores and flags for the people you can see, month by month."
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          <TrendChart
            title="Average feedback score"
            description="Monthly average, out of 5"
            points={trends.feedbackScore}
            kind="line"
            yDomain={[1, 5]}
            formatValue={(point) =>
              point.value === null ? "No feedback" : `${point.value} / 5 (${point.count} response${point.count === 1 ? "" : "s"})`
            }
          />
          {trends.flagsRaised ? (
            <TrendChart
              title="Flags raised"
              description="Per month"
              points={trends.flagsRaised}
              kind="bar"
              formatValue={(point) => `${point.count} flag${point.count === 1 ? "" : "s"}`}
            />
          ) : null}
        </div>
      </SectionCard>

      <section className="grid gap-6 2xl:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
        <SectionCard
          eyebrow="Goal health"
          title="Goals"
        >
          {dashboard.goals.length === 0 ? (
            <EmptyState action={{ href: "/goals/new", label: "Create a goal" }}>No goals yet.</EmptyState>
          ) : (
            <DataTable
              headers={["Goal", "Owner", "Status", "Progress", "Due"]}
              rows={dashboard.goals.map((goal) => [
                <div key={`${goal.id}-title`} className="min-w-48">
                  <p className="font-medium text-ink">{goal.title}</p>
                  <p className="line-clamp-1 text-xs text-ink/55" title={goal.summary}>{goal.summary}</p>
                </div>,
                <PersonName
                  key={`${goal.id}-owner`}
                  name={goal.ownerName}
                  label={goal.ownerProfileId === session.userId ? "You" : goal.ownerName}
                />,
                <StatusBadge key={`${goal.id}-status`} value={goal.status} />,
                <ProgressBar key={`${goal.id}-progress`} value={goal.completionPct} />,
                <span
                  key={`${goal.id}-due`}
                  className={cn("whitespace-nowrap", goal.daysLeft < 0 && goal.completionPct < 100 && "text-rose-700")}
                >
                  {goal.completionPct >= 100 ? "Done" : describeDue(goal.daysLeft)}
                </span>
              ])}
            />
          )}
        </SectionCard>

        <SectionCard
          eyebrow="Notification feed"
          title="Notifications"
        >
          {dashboard.notifications.length === 0 ? (
            <EmptyState>No notifications.</EmptyState>
          ) : (
            <div className="divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-panel">
              {dashboard.notifications.map((notification) => (
                <article
                  key={notification.id}
                  className="px-5 py-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium text-ink">{notification.title}</p>
                    <StatusBadge value={notification.status} />
                  </div>
                  <p className="mt-2 text-sm leading-6 text-ink/70">
                    {notification.body}
                  </p>
                </article>
              ))}
            </div>
          )}
        </SectionCard>
      </section>

      <SectionCard
        eyebrow="Audit trail"
        title="Recent activity"
      >
        {dashboard.auditTrail.length === 0 ? (
          <EmptyState>No activity yet.</EmptyState>
        ) : (
          <DataTable
            headers={["Who", "What happened", "When"]}
            rows={dashboard.auditTrail.map((entry) => [
              <PersonName key={`${entry.id}-actor`} name={entry.actorName} />,
              <div key={`${entry.id}-summary`}>
                <p className="text-ink">{entry.summary}</p>
                <p className="mt-0.5 text-xs text-ink/50">
                  {titleCase(entry.action)} · {titleCase(entry.entityType)}
                </p>
              </div>,
              <span key={`${entry.id}-when`} className="whitespace-nowrap">
                {formatDateTime(entry.createdAt)}
              </span>
            ])}
          />
        )}
      </SectionCard>
    </AppShell>
  );
}
