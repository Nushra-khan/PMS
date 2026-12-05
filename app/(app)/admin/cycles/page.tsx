import {
  createReviewCycleAction,
  enrollReviewCycleParticipantsAction,
  manageReviewEnrollmentAdminAction,
  updateReviewCycleScheduleAction
} from "@/app/(app)/admin/actions";
import { AppShell } from "@/components/app-shell";
import { FlashMessage } from "@/components/flash-message";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { DataTable } from "@/components/data-table";
import { SectionCard } from "@/components/section-card";
import { StatusBadge } from "@/components/status-badge";
import { requireSession } from "@/lib/auth/session";
import {
  getReviewEnrollmentProfileOptions,
  getReviewReviewerOptions,
  getReviewsPageData
} from "@/lib/db/reviews";
import { formatDate } from "@/lib/utils";

export default async function AdminCyclesPage({
  searchParams
}: {
  searchParams?: { status?: string; message?: string };
}) {
  const session = await requireSession(["admin"]);
  const { cycles, enrollments } = await getReviewsPageData(session);
  const [reviewerOptions, profileOptions] = await Promise.all([
    getReviewReviewerOptions(),
    getReviewEnrollmentProfileOptions()
  ]);
  const status = searchParams?.status;
  const message = searchParams?.message;

  return (
    <AppShell
      session={session}
      title="Review cycles"
      description="Create cycles, enroll people and manage deadlines."
    >
      <FlashMessage status={status} message={message} />

      <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <SectionCard
          eyebrow="Setup"
          title="Create review cycle"
          description="Set up a biannual or quarterly cycle."
          boxed
        >
          <form action={createReviewCycleAction} className="grid gap-4">
            <label className="grid min-w-0 gap-2 text-sm font-medium text-ink">
              Cycle label
              <input
                name="label"
                className="w-full min-w-0 rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
                placeholder="Example: FY26 H1 Review"
                required
              />
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid min-w-0 gap-2 text-sm font-medium text-ink">
                Cycle type
                <select
                  name="cycleType"
                  defaultValue="biannual"
                  className="w-full min-w-0 rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
                >
                  <option value="biannual">Biannual</option>
                  <option value="quarterly">Quarterly</option>
                </select>
              </label>

              <label className="grid min-w-0 gap-2 text-sm font-medium text-ink">
                Goal window
                <input
                  name="goalWindowLabel"
                  className="w-full min-w-0 rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
                  placeholder="Example: Jan-Jun goals"
                  required
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="grid min-w-0 gap-2 text-sm font-medium text-ink">
                Trigger date
                <input
                  name="triggerDate"
                  type="date"
                  className="w-full min-w-0 rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
                  required
                />
              </label>

              <label className="grid min-w-0 gap-2 text-sm font-medium text-ink">
                Close date
                <input
                  name="closeDate"
                  type="date"
                  className="w-full min-w-0 rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
                  required
                />
              </label>

              <label className="grid min-w-0 gap-2 text-sm font-medium text-ink">
                Finalize from
                <input
                  name="finalizeFrom"
                  type="date"
                  className="w-full min-w-0 rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-sm text-ink/70">
              <input
                name="isActive"
                type="checkbox"
                className="h-4 w-4 rounded border-ink/20"
              />
              Make this the active review cycle
            </label>

            <SubmitButton
              className="w-fit rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
              Create cycle
            </SubmitButton>
          </form>
        </SectionCard>

        <SectionCard
          eyebrow="Enrollment"
          title="Enroll employees"
          description="Add people to a cycle and pick their reviewer."
        >
          {cycles.length === 0 || profileOptions.length === 0 ? (
            <EmptyState>Create a cycle first, then enroll people.</EmptyState>
          ) : (
            <form action={enrollReviewCycleParticipantsAction} className="grid gap-4">
              <label className="grid gap-2 text-sm font-medium text-ink">
                Review cycle
                <select
                  name="cycleId"
                  defaultValue={cycles.find((cycle) => cycle.isActive)?.id ?? cycles[0]?.id}
                  className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
                >
                  {cycles.map((cycle) => (
                    <option key={cycle.id} value={cycle.id}>
                      {cycle.label}
                    </option>
                  ))}
                </select>
              </label>

              <fieldset className="grid gap-2">
                <legend className="mb-2 text-sm font-medium text-ink">Employees</legend>
                <div className="max-h-64 divide-y divide-ink/10 overflow-y-auto rounded-lg border border-ink/15 bg-panel">
                  {profileOptions.map((profile) => (
                    <label
                      key={profile.id}
                      className="flex cursor-pointer items-start gap-3 px-3.5 py-2.5 text-sm transition hover:bg-brand-soft/40 has-[:checked]:bg-brand-soft/60"
                    >
                      <input
                        type="checkbox"
                        name="profileIds"
                        value={profile.id}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink/30 accent-[rgb(var(--brand))]"
                      />
                      <span className="min-w-0">
                        <span className="block font-medium text-ink">{profile.name}</span>
                        <span className="block text-xs text-ink/55">
                          {profile.department}
                          {" · "}
                          {profile.managerName ? `Manager: ${profile.managerName}` : "No manager yet"}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
                <span className="text-xs text-ink/55">Tick everyone to enroll in this cycle.</span>
              </fieldset>

              <label className="grid gap-2 text-sm font-medium text-ink">
                Acting reviewer override
                <select
                  name="managerProfileId"
                  defaultValue=""
                  className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
                >
                  <option value="">Use each employee&apos;s assigned manager</option>
                  {reviewerOptions.map((reviewer) => (
                    <option key={reviewer.id} value={reviewer.id}>
                      {reviewer.name}
                    </option>
                  ))}
                </select>
              </label>

              <SubmitButton
                className="w-fit rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                Save enrollments
              </SubmitButton>
            </form>
          )}
        </SectionCard>
      </section>

      <SectionCard
        eyebrow="Launch controls"
        title="Cycle schedule"
        description="Change close dates or set the active cycle."
      >
        {cycles.length === 0 ? (
          <EmptyState>No review cycles yet. Create one above to get started.</EmptyState>
        ) : (
          <DataTable
            headers={["Cycle", "Track", "Window", "Status", "Update"]}
            rows={cycles.map((cycle) => [
              <div key={`${cycle.id}-cycle`}>
                <p className="font-medium text-ink">{cycle.label}</p>
                <p className="text-xs text-ink/55">{cycle.goalWindowLabel}</p>
              </div>,
              cycle.cycleType,
              <div key={`${cycle.id}-window`} className="space-y-1">
                <p>Trigger: {formatDate(cycle.triggerDate)}</p>
                <p>Close: {formatDate(cycle.closeDate)}</p>
                <p>Finalize: {cycle.finalizeFrom ? formatDate(cycle.finalizeFrom) : "N/A"}</p>
              </div>,
              <StatusBadge
                key={`${cycle.id}-active`}
                value={cycle.isActive ? "active" : "not_active"}
              />,
              <form
                key={`${cycle.id}-form`}
                action={updateReviewCycleScheduleAction}
                className="grid min-w-72 gap-2"
              >
                <input type="hidden" name="cycleId" value={cycle.id} />
                <label className="grid gap-1 text-sm text-ink/60">
                  Close
                  <input
                    name="closeDate"
                    type="date"
                    defaultValue={cycle.closeDate}
                    className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm normal-case tracking-normal text-ink outline-none"
                  />
                </label>
                <label className="grid gap-1 text-sm text-ink/60">
                  Finalize from
                  <input
                    name="finalizeFrom"
                    type="date"
                    defaultValue={cycle.finalizeFrom}
                    className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm normal-case tracking-normal text-ink outline-none"
                  />
                </label>
                <label className="flex items-center gap-2 text-sm text-ink/70">
                  <input
                    name="isActive"
                    type="checkbox"
                    defaultChecked={cycle.isActive}
                    className="h-4 w-4 rounded border-ink/20"
                  />
                  Active cycle
                </label>
                <SubmitButton
                  className="w-fit rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                  Save schedule
                </SubmitButton>
              </form>
            ])}
          />
        )}
      </SectionCard>

      <SectionCard
        eyebrow="Finalization watch"
        title="Enrollment compliance"
        description="Waive, reopen or reassign reviews that are stuck."
      >
        {enrollments.length === 0 ? (
          <EmptyState>No one is enrolled yet.</EmptyState>
        ) : (
          <DataTable
            headers={["Employee", "Cycle", "Status", "Manager", "Admin action", "Reviewer"]}
            rows={enrollments.map((enrollment) => [
              enrollment.employeeName,
              enrollment.cycleLabel,
              <div key={`${enrollment.id}-statuses`} className="space-y-2">
                <StatusBadge value={enrollment.reviewStatus} />
                <StatusBadge value={enrollment.discussionStatus} />
              </div>,
              enrollment.managerName,
              <form
                key={`${enrollment.id}-admin-action`}
                action={manageReviewEnrollmentAdminAction}
                className="grid min-w-72 gap-2"
              >
                <input type="hidden" name="cycleId" value={enrollment.cycleId} />
                <input type="hidden" name="profileId" value={enrollment.profileId} />
                <select
                  name="intent"
                  defaultValue="finalize"
                  className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                >
                  <option value="finalize">Finalize review</option>
                  <option value="reopen">Reopen workflow</option>
                  <option value="waive">Waive review</option>
                </select>
                <select
                  name="rating"
                  defaultValue={enrollment.finalRating ?? ""}
                  className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                >
                  <option value="">No rating</option>
                  <option value="below_expectations">Below expectations</option>
                  <option value="meets_expectations">Meets expectations</option>
                  <option value="above_expectations">Above expectations</option>
                </select>
                <input
                  name="notes"
                  className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                  placeholder="Admin note"
                />
                <SubmitButton
                  className="w-fit rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-strong"
                  confirmMessage="Apply this action to the enrollment?">
                  Save action
                </SubmitButton>
              </form>,
              <form
                key={`${enrollment.id}-reviewer`}
                action={manageReviewEnrollmentAdminAction}
                className="grid min-w-72 gap-2"
              >
                <input type="hidden" name="cycleId" value={enrollment.cycleId} />
                <input type="hidden" name="profileId" value={enrollment.profileId} />
                <input type="hidden" name="intent" value="reassign_manager" />
                <select
                  name="managerProfileId"
                  defaultValue={enrollment.managerProfileId}
                  className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                >
                  {reviewerOptions.map((reviewer) => (
                    <option key={reviewer.id} value={reviewer.id}>
                      {reviewer.name}
                    </option>
                  ))}
                </select>
                <input
                  name="notes"
                  className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                  placeholder="Reason for acting reviewer"
                />
                <SubmitButton
                  className="w-fit rounded-lg border border-ink/15 bg-panel px-4 py-2 text-xs font-medium text-ink shadow-sm transition hover:bg-canvas">
                  Assign reviewer
                </SubmitButton>
              </form>
            ])}
          />
        )}
      </SectionCard>
    </AppShell>
  );
}
