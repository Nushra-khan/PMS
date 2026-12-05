import { notFound } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { FlashMessage } from "@/components/flash-message";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { ManagerReviewFields } from "@/components/manager-review-fields";
import { DataTable } from "@/components/data-table";
import { SectionCard } from "@/components/section-card";
import { StatusBadge } from "@/components/status-badge";
import {
  submitReviewAction,
  updateDiscussionStatusAction
} from "@/app/(app)/reviews/actions";
import { requireSession } from "@/lib/auth/session";
import { getCycleDetailPageData } from "@/lib/db/reviews";
import { hasReviewDraftEnv } from "@/lib/env";
import { formatDate, titleCase } from "@/lib/utils";

export default async function CycleDetailPage({
  params,
  searchParams
}: {
  params: { cycleId: string };
  searchParams?: { status?: string; message?: string };
}) {
  const session = await requireSession();
  const detail = await getCycleDetailPageData(session, params.cycleId);

  if (!detail) {
    notFound();
  }

  const { cycle, enrollments, submissions } = detail;
  const aiDraftsEnabled = hasReviewDraftEnv();
  const status = searchParams?.status;
  const message = searchParams?.message;
  const actionableEnrollments = enrollments.filter(
    (enrollment) =>
      session.userId === enrollment.profileId ||
      (session.role !== "employee" &&
        (session.userId === enrollment.managerProfileId || session.role === "admin"))
  );

  return (
    <AppShell
      session={session}
      title={cycle.label}
      description="Dates, participants and submissions for this cycle."
    >
      <FlashMessage status={status} message={message} />

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <SectionCard
          eyebrow="Cycle frame"
          title="Key dates"
          boxed
        >
          <div className="space-y-4">
            <div className="rounded-xl border border-ink/10 bg-panel p-4">
              <p className="text-sm text-ink/60">Window</p>
              <p className="mt-2 text-xl font-semibold text-ink">
                {cycle.goalWindowLabel}
              </p>
            </div>
            <div className="rounded-xl border border-ink/10 bg-panel p-4">
              <p className="text-sm text-ink/60">Trigger</p>
              <p className="mt-2 text-xl font-semibold text-ink">
                {formatDate(cycle.triggerDate)}
              </p>
            </div>
            <div className="rounded-xl border border-ink/10 bg-panel p-4">
              <p className="text-sm text-ink/60">Close</p>
              <p className="mt-2 text-xl font-semibold text-ink">
                {formatDate(cycle.closeDate)}
              </p>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          eyebrow="Participant readiness"
          title="Participants"
        >
          {enrollments.length === 0 ? (
            <EmptyState>No one is enrolled in this cycle yet.</EmptyState>
          ) : (
            <DataTable
              headers={["Employee", "Review status", "Discussion", "Final rating"]}
              rows={enrollments.map((enrollment) => [
                enrollment.employeeName,
                <StatusBadge
                  key={`${enrollment.id}-status`}
                  value={enrollment.reviewStatus}
                />,
                <StatusBadge
                  key={`${enrollment.id}-discussion`}
                  value={enrollment.discussionStatus}
                />,
                enrollment.finalRating ? titleCase(enrollment.finalRating) : "Pending"
              ])}
            />
          )}

          <div className="mt-5">
            {submissions.length === 0 ? (
              <EmptyState>No reviews submitted yet.</EmptyState>
            ) : (
              <DataTable
                headers={["Submission type", "Profile", "Reviewer", "Status", "Timestamp"]}
                rows={submissions.map((submission) => [
                  titleCase(submission.submissionType),
                  submission.profileName,
                  submission.reviewerName,
                  <StatusBadge
                    key={`${submission.id}-submission`}
                    value={submission.status}
                  />,
                  formatDate(submission.submittedAt)
                ])}
              />
            )}
          </div>
        </SectionCard>
      </div>

      <SectionCard
        eyebrow="Action lane"
        title="Reviews and discussions"
      >
        {actionableEnrollments.length === 0 ? (
          <EmptyState>Nothing for you to do in this cycle.</EmptyState>
        ) : (
          <div className="space-y-5">
            {actionableEnrollments.map((enrollment) => {
              const selfSubmission = submissions.find(
                (submission) =>
                  submission.profileId === enrollment.profileId &&
                  submission.submissionType === "self_review"
              );
              const managerSubmission = submissions.find(
                (submission) =>
                  submission.profileId === enrollment.profileId &&
                  submission.submissionType === "manager_review"
              );
              const canSubmitSelf = session.userId === enrollment.profileId;
              const canSubmitManager =
                session.role !== "employee" &&
                (session.userId === enrollment.managerProfileId || session.role === "admin");
              const canManageDiscussion = canSubmitManager;

              return (
                <article
                  key={enrollment.id}
                  className="rounded-xl border border-ink/10 bg-panel p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-lg font-semibold text-ink">
                        {enrollment.employeeName}
                      </p>
                      <p className="text-sm text-ink/65">
                        Manager: {enrollment.managerName}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <StatusBadge value={enrollment.reviewStatus} />
                      <StatusBadge value={enrollment.discussionStatus} />
                    </div>
                  </div>

                  <div className="mt-5 grid gap-4 xl:grid-cols-3">
                    <div className="rounded-xl border border-ink/10 bg-canvas/70 p-4">
                      <p className="text-sm font-medium text-brand">
                        Self review
                      </p>
                      {selfSubmission ? (
                        <div className="mt-3 space-y-2 text-sm text-ink/70">
                          <p>
                            Submitted:{" "}
                            {selfSubmission.rating
                              ? titleCase(selfSubmission.rating)
                              : "No rating"}
                          </p>
                          <p>{formatDate(selfSubmission.submittedAt)}</p>
                        </div>
                      ) : canSubmitSelf ? (
                        <form action={submitReviewAction} className="mt-3 grid gap-3">
                          <input type="hidden" name="cycleId" value={cycle.id} />
                          <input
                            type="hidden"
                            name="profileId"
                            value={enrollment.profileId}
                          />
                          <input
                            type="hidden"
                            name="submissionType"
                            value="self_review"
                          />
                          <select
                            name="rating"
                            className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                            defaultValue="meets_expectations"
                          >
                            <option value="below_expectations">Below expectations</option>
                            <option value="meets_expectations">Meets expectations</option>
                            <option value="above_expectations">Above expectations</option>
                          </select>
                          <textarea
                            name="comments"
                            className="min-h-28 rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                            placeholder="Summarize delivery, impact, and support needed."
                            required
                          />
                          <SubmitButton
                            className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                            Submit self review
                          </SubmitButton>
                        </form>
                      ) : (
                        <p className="mt-3 text-sm leading-6 text-ink/70">No self-review needed.</p>
                      )}
                    </div>

                    <div className="rounded-xl border border-ink/10 bg-canvas/70 p-4">
                      <p className="text-sm font-medium text-brand">
                        Manager review
                      </p>
                      {managerSubmission ? (
                        <div className="mt-3 space-y-2 text-sm text-ink/70">
                          <p>
                            Submitted:{" "}
                            {managerSubmission.rating
                              ? titleCase(managerSubmission.rating)
                              : "No rating"}
                          </p>
                          <p>{formatDate(managerSubmission.submittedAt)}</p>
                        </div>
                      ) : canSubmitManager ? (
                        <form action={submitReviewAction} className="mt-3 grid gap-3">
                          <input type="hidden" name="cycleId" value={cycle.id} />
                          <input
                            type="hidden"
                            name="profileId"
                            value={enrollment.profileId}
                          />
                          <input
                            type="hidden"
                            name="submissionType"
                            value="manager_review"
                          />
                          <ManagerReviewFields
                            cycleId={cycle.id}
                            profileId={enrollment.profileId}
                            employeeName={enrollment.employeeName}
                            aiEnabled={aiDraftsEnabled}
                          />
                          <SubmitButton
                            className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                            Submit manager review
                          </SubmitButton>
                        </form>
                      ) : (
                        <p className="mt-3 text-sm leading-6 text-ink/70">No manager review needed.</p>
                      )}
                    </div>

                    <div className="rounded-xl border border-ink/10 bg-canvas/70 p-4">
                      <p className="text-sm font-medium text-brand">
                        Discussion status
                      </p>
                      <p className="mt-3 text-sm leading-6 text-ink/70">
                        Current state: {titleCase(enrollment.discussionStatus)}
                      </p>
                      {canManageDiscussion ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <form action={updateDiscussionStatusAction}>
                            <input type="hidden" name="cycleId" value={cycle.id} />
                            <input
                              type="hidden"
                              name="profileId"
                              value={enrollment.profileId}
                            />
                            <input
                              type="hidden"
                              name="discussionStatus"
                              value="scheduled"
                            />
                            <SubmitButton
                              className="rounded-lg border border-ink/15 bg-panel px-4 py-2 text-sm font-medium text-ink shadow-sm transition hover:bg-canvas">
                              Mark scheduled
                            </SubmitButton>
                          </form>
                          <form action={updateDiscussionStatusAction}>
                            <input type="hidden" name="cycleId" value={cycle.id} />
                            <input
                              type="hidden"
                              name="profileId"
                              value={enrollment.profileId}
                            />
                            <input
                              type="hidden"
                              name="discussionStatus"
                              value="completed"
                            />
                            <SubmitButton
                              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                              Mark completed
                            </SubmitButton>
                          </form>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </SectionCard>
    </AppShell>
  );
}
