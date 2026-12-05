import { AppShell } from "@/components/app-shell";
import { FlashMessage } from "@/components/flash-message";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { DataTable } from "@/components/data-table";
import { SectionCard } from "@/components/section-card";
import { StatusBadge } from "@/components/status-badge";
import { updateFlagStatusAction } from "@/app/(app)/flags/actions";
import { requireSession } from "@/lib/auth/session";
import { getFlagsPageData } from "@/lib/db/flags";
import { formatDateTime } from "@/lib/utils";

export default async function FlagsPage({
  searchParams
}: {
  searchParams?: { status?: string; message?: string };
}) {
  const session = await requireSession(["manager", "admin"]);
  const { flags, submissions } = await getFlagsPageData(session);
  const status = searchParams?.status;
  const message = searchParams?.message;

  return (
    <AppShell
      session={session}
      title="Flags"
      description="Feedback that needs a follow-up."
    >
      <FlashMessage status={status} message={message} />

      <SectionCard
        eyebrow="Review queue"
        title="Open flags"
      >
        {flags.length === 0 ? (
          <EmptyState>No flags. Feedback that needs a follow-up will show up here.</EmptyState>
        ) : (
          <div className="divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-panel">
            {flags.map((flag) => (
              <article
                key={flag.id}
                className="px-5 py-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold text-ink">{flag.employeeName}</p>
                    <p className="text-sm text-ink/65">{flag.requestLabel}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge value={flag.severity} />
                    <StatusBadge value={flag.status} />
                  </div>
                </div>
                <p className="mt-3 text-sm leading-6 text-ink/75">{flag.reason}</p>
                <p className="mt-2 text-xs text-ink/55">
                  Flagged {formatDateTime(flag.agedAt)}
                </p>

                <form
                  action={updateFlagStatusAction}
                  className="mt-4 grid gap-3 md:grid-cols-[220px_1fr_auto]"
                >
                  <input type="hidden" name="flagId" value={flag.id} />
                  <select
                    name="status"
                    defaultValue={flag.status === "open" ? "" : flag.status}
                    required
                    aria-label="Next step for this flag"
                    className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                  >
                    <option value="" disabled>
                      Choose next step
                    </option>
                    <option value="under_review">Under review</option>
                    <option value="escalated">Escalated</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  <input
                    name="notes"
                    className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                    aria-label="Notes"
                    placeholder="Add review notes or escalation context."
                  />
                  <SubmitButton
                    className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                    Save flag action
                  </SubmitButton>
                </form>
              </article>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        eyebrow="Linked submissions"
        title="Source feedback"
      >
        {submissions.length === 0 ? (
          <EmptyState>No feedback yet.</EmptyState>
        ) : (
          <DataTable
            headers={["Submission", "Workflow", "Target", "Score", "Comments"]}
            rows={submissions.map((submission) => [
              submission.requestLabel,
              submission.workflowType === "cycle_review" ? "Review cycle" : "Probation",
              submission.targetName,
              `${submission.score}/5`,
              submission.comments || (
                <span key={`${submission.id}-blank`} className="italic text-ink/45">
                  No written comments
                </span>
              )
            ])}
          />
        )}
      </SectionCard>
    </AppShell>
  );
}
