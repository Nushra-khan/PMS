import { AppShell } from "@/components/app-shell";
import { FlashMessage } from "@/components/flash-message";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { SectionCard } from "@/components/section-card";
import { StatusBadge } from "@/components/status-badge";
import { submitProbationFeedbackAction } from "@/app/(app)/probation/actions";
import { requireSession } from "@/lib/auth/session";
import { getProbationPageData } from "@/lib/db/probation";
import { formatDate, titleCase } from "@/lib/utils";

type ProbationCaseView = Awaited<ReturnType<typeof getProbationPageData>>["cases"][number];

const CHECKPOINT_TYPES = ["day_30", "day_60", "day_80"] as const;

/**
 * One row per checkpoint (Day 30, 60, 80). The stored checkpoint wins over the
 * computed timeline, so the page never shows two different due dates.
 */
function probationSteps(probationCase: ProbationCaseView) {
  return CHECKPOINT_TYPES.map((type) => {
    const label = `Day ${type.slice(4)}`;
    const planned = probationCase.timeline.find((entry) => entry.label === label);
    const checkpoint = probationCase.checkpoints.find((entry) => entry.checkpointType === type);

    return {
      item: { label, date: planned?.date, description: planned?.description ?? "" },
      checkpoint
    };
  }).filter((step) => step.checkpoint || step.item.date);
}

export default async function ProbationPage({
  searchParams
}: {
  searchParams?: { status?: string; message?: string };
}) {
  const session = await requireSession();
  const { cases } = await getProbationPageData(session);
  const status = searchParams?.status;
  const message = searchParams?.message;

  return (
    <AppShell
      session={session}
      title="Probation"
      description="Day 30, 60 and 80 check-ins for new joiners."
    >
      <FlashMessage status={status} message={message} />

      <SectionCard
        eyebrow="Case monitor"
        title="Cases"
      >
        {cases.length === 0 ? (
          <EmptyState>No probation cases to show.</EmptyState>
        ) : (
          <div className="space-y-6">
            {cases.map((probationCase) => (
              <article
                key={probationCase.id}
                className="rounded-xl border border-ink/10 bg-panel p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xl font-semibold text-ink">
                      {probationCase.employeeName}
                    </p>
                    <p className="mt-0.5 text-sm text-ink/60">
                      Manager: {probationCase.managerName}
                      <span aria-hidden> · </span>
                      Confirmation call {formatDate(probationCase.confirmationCallDate)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge value={probationCase.status} />
                    {probationCase.latestDecision ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-ink/60">
                        Decision
                        <StatusBadge value={probationCase.latestDecision.decision} />
                      </span>
                    ) : null}
                  </div>
                </div>

                <ol className="mt-6 space-y-0">
                  {probationSteps(probationCase).map(({ item, checkpoint }, index, steps) => {
                    const isLast = index === steps.length - 1;
                    const employeeSubmission = checkpoint?.submissions.find(
                      (submission) => submission.submittedByRole === "employee"
                    );
                    const managerSubmission = checkpoint?.submissions.find(
                      (submission) => submission.submittedByRole === "manager"
                    );
                    const isOpen =
                      checkpoint !== undefined &&
                      checkpoint.status !== "blocked" &&
                      checkpoint.status !== "waived" &&
                      checkpoint.status !== "cancelled";
                    const canSubmitEmployee =
                      isOpen && session.userId === probationCase.profileId && !employeeSubmission;
                    const canSubmitManager =
                      isOpen && probationCase.managerProfileId === session.userId && !managerSubmission;
                    const done = checkpoint?.status === "shared" || checkpoint?.status === "waived";
                    const dueDate = checkpoint
                      ? checkpoint.revisedDueDate ?? checkpoint.dueDate
                      : item.date?.toISOString();

                    return (
                      <li key={item.label} className="relative grid grid-cols-[2rem_1fr] gap-3">
                        <div className="flex flex-col items-center">
                          <span
                            className={
                              done
                                ? "grid h-8 w-8 place-items-center rounded-full bg-emerald-600 text-[11px] font-semibold text-white"
                                : checkpoint
                                  ? "grid h-8 w-8 place-items-center rounded-full bg-brand text-[11px] font-semibold text-white"
                                  : "grid h-8 w-8 place-items-center rounded-full border border-ink/20 bg-panel text-[11px] font-semibold text-ink/55"
                            }
                          >
                            {item.label.replace("Day ", "")}
                          </span>
                          {!isLast ? <span aria-hidden className="w-px flex-1 bg-ink/15" /> : null}
                        </div>

                        <div className={isLast ? "pb-0" : "pb-6"}>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <p className="font-medium text-ink">
                              {item.label}
                              <span className="font-normal text-ink/55">
                                {" "}· {checkpoint?.formTitle ?? item.description}
                              </span>
                            </p>
                            {checkpoint ? (
                              <StatusBadge value={checkpoint.status} />
                            ) : (
                              <span className="text-xs text-ink/50">
                                {probationCase.status === "active" || probationCase.status === "extended"
                                  ? "Not opened yet"
                                  : "No record"}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-sm text-ink/60">
                            {checkpoint ? "Due" : "Planned for"} {formatDate(dueDate)}
                            {checkpoint?.revisedDueDate ? (
                              <span className="text-ink/45">
                                {" "}(moved from {formatDate(checkpoint.dueDate)})
                              </span>
                            ) : null}
                          </p>

                          {checkpoint && checkpoint.submissions.length > 0 ? (
                            <div className="mt-3 grid gap-3 md:grid-cols-2">
                              {checkpoint.submissions.map((submission) => (
                                <div
                                  key={submission.id}
                                  className="rounded-lg border border-ink/10 bg-canvas/60 p-3"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="text-sm font-medium text-ink">
                                      {titleCase(submission.submittedByRole)} feedback
                                    </p>
                                    <span
                                      className={
                                        submission.score <= 2
                                          ? "text-sm font-semibold tabular-nums text-rose-700"
                                          : "text-sm font-semibold tabular-nums text-ink"
                                      }
                                    >
                                      {submission.score}/5
                                    </span>
                                  </div>
                                  <p
                                    className={
                                      submission.comments
                                        ? "mt-1 text-sm text-ink/70"
                                        : "mt-1 text-sm italic text-ink/45"
                                    }
                                  >
                                    {submission.comments || "No written comments"}
                                  </p>
                                </div>
                              ))}
                            </div>
                          ) : null}

                          {checkpoint && (canSubmitEmployee || canSubmitManager) ? (
                            <form
                              action={submitProbationFeedbackAction}
                              className="mt-3 grid gap-3 rounded-lg border border-dashed border-ink/15 bg-canvas/40 p-3"
                            >
                              <input type="hidden" name="checkpointId" value={checkpoint.id} />
                              <label className="grid gap-1 text-sm font-medium text-ink">
                                How is it going?
                                <select
                                  name="score"
                                  className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm font-normal outline-none"
                                  defaultValue="3"
                                >
                                  <option value="1">1 - Critical concern</option>
                                  <option value="2">2 - Needs support</option>
                                  <option value="3">3 - On track</option>
                                  <option value="4">4 - Strong progress</option>
                                  <option value="5">5 - Excellent progress</option>
                                </select>
                              </label>
                              <label className="grid gap-1 text-sm font-medium text-ink">
                                Comments
                                <textarea
                                  name="comments"
                                  className="min-h-24 rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm font-normal outline-none"
                                  placeholder={
                                    canSubmitEmployee
                                      ? "Share how probation is going, blockers, and support needed."
                                      : "Capture manager observations, readiness, and risk notes."
                                  }
                                />
                              </label>
                              <SubmitButton className="w-fit rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                                {canSubmitEmployee ? "Submit employee feedback" : "Submit manager feedback"}
                              </SubmitButton>
                            </form>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </article>
            ))}
          </div>
        )}
      </SectionCard>
    </AppShell>
  );
}
