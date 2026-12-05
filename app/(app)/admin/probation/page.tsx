import { AppShell } from "@/components/app-shell";
import { FlashMessage } from "@/components/flash-message";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { DataTable } from "@/components/data-table";
import { SectionCard } from "@/components/section-card";
import { StatusBadge } from "@/components/status-badge";
import { recordProbationDecisionAction } from "@/app/(app)/probation/actions";
import { requireSession } from "@/lib/auth/session";
import { getAdminProbationPageData } from "@/lib/db/probation";
import { formatDate, titleCase } from "@/lib/utils";

export default async function AdminProbationPage({
  searchParams
}: {
  searchParams?: { status?: string; message?: string };
}) {
  const session = await requireSession(["admin"]);
  const { cases, checkpoints } = await getAdminProbationPageData(session);
  const status = searchParams?.status;
  const message = searchParams?.message;

  return (
    <AppShell
      session={session}
      title="Probation oversight"
      description="Track every probation case and record outcomes."
    >
      <FlashMessage status={status} message={message} />

      <SectionCard
        eyebrow="Case status"
        title="Cases"
      >
        {cases.length === 0 ? (
          <EmptyState>No probation cases yet. New joiners appear here automatically.</EmptyState>
        ) : (
          <DataTable
            headers={[
              "Employee",
              "Manager",
              "Case status",
              "Confirmation call",
              "Latest decision",
              "Admin owner"
            ]}
            rows={cases.map((probationCase) => [
              probationCase.employeeName,
              probationCase.managerName,
              <StatusBadge
                key={`${probationCase.id}-status`}
                value={probationCase.status}
              />,
              formatDate(probationCase.confirmationCallDate),
              probationCase.latestDecision
                ? titleCase(probationCase.latestDecision.decision)
                : "Pending",
              probationCase.adminOwnerName
            ])}
          />
        )}
      </SectionCard>

      <SectionCard
        eyebrow="Checkpoint detail"
        title="Checkpoints"
        description="Day 30, 60 and 80 status for each case."
      >
        {checkpoints.length === 0 ? (
          <EmptyState>No checkpoints yet.</EmptyState>
        ) : (
          <DataTable
            headers={[
              "Checkpoint",
              "Employee",
              "Status",
              "Due date",
              "Revised due date",
              "Submissions"
            ]}
            rows={checkpoints.map((checkpoint) => [
              checkpoint.formTitle,
              checkpoint.employeeName,
              <StatusBadge key={`${checkpoint.id}-status`} value={checkpoint.status} />,
              formatDate(checkpoint.dueDate),
              formatDate(checkpoint.revisedDueDate),
              checkpoint.submissions.length === 0
                ? "No submissions yet"
                : checkpoint.submissions
                    .map(
                      (submission) =>
                        `${titleCase(submission.submittedByRole)} ${submission.score}/5`
                    )
                    .join(" / ")
            ])}
          />
        )}
      </SectionCard>

      <SectionCard
        eyebrow="Decision desk"
        title="Decisions"
      >
        {cases.length === 0 ? (
          <EmptyState>Nothing to decide right now.</EmptyState>
        ) : (
          <div className="divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-panel">
            {cases.map((probationCase) => (
              <article
                key={probationCase.id}
                className="px-5 py-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold text-ink">
                      {probationCase.employeeName}
                    </p>
                    <p className="text-sm text-ink/65">
                      Current status: {titleCase(probationCase.status)}
                    </p>
                  </div>
                  {probationCase.latestDecision ? (
                    <div className="text-right text-sm text-ink/65">
                      <p>{titleCase(probationCase.latestDecision.decision)}</p>
                      <p>{formatDate(probationCase.latestDecision.decidedAt)}</p>
                    </div>
                  ) : null}
                </div>

                <form
                  action={recordProbationDecisionAction}
                  className="mt-4 grid gap-3 md:grid-cols-[220px_1fr_auto]"
                >
                  <input type="hidden" name="caseId" value={probationCase.id} />
                  <select
                    name="decision"
                    className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                    defaultValue="confirm"
                  >
                    <option value="confirm">Confirm employee</option>
                    <option value="extend_probation">Extend probation</option>
                    <option value="review_further">Review further</option>
                  </select>
                  <input
                    name="notes"
                    className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                    placeholder="Add decision notes for the record."
                  />
                  <SubmitButton
                    className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                    Save decision
                  </SubmitButton>
                </form>
              </article>
            ))}
          </div>
        )}
      </SectionCard>
    </AppShell>
  );
}
