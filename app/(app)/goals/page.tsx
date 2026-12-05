import Link from "next/link";
import { ChevronRight } from "lucide-react";

import {
  archiveGoalAction,
  editGoalAction,
  postGoalUpdateAction,
  reassignGoalAction,
  resubmitGoalAction
} from "@/app/(app)/goals/actions";
import { AppShell } from "@/components/app-shell";
import { FlashMessage } from "@/components/flash-message";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { PersonName } from "@/components/avatar";
import { DataTable } from "@/components/data-table";
import { ListFilters } from "@/components/list-filters";
import { ProgressBar } from "@/components/progress-bar";
import { SectionCard } from "@/components/section-card";
import { StatusBadge } from "@/components/status-badge";
import { requireSession } from "@/lib/auth/session";
import { getGoalOwnerOptions, getGoalPageData } from "@/lib/db/goals";
import { formatDate, formatDateTime } from "@/lib/utils";

export default async function GoalsPage({
  searchParams
}: {
  searchParams?: { status?: string; message?: string; q?: string; show?: string };
}) {
  const session = await requireSession();
  const { goals, updates, rollups } = await getGoalPageData(session);
  const ownerOptions = await getGoalOwnerOptions(session);
  const status = searchParams?.status;
  const message = searchParams?.message;
  const canLead = session.role === "manager" || session.role === "admin";
  const query = searchParams?.q?.trim() ?? "";
  const show = searchParams?.show ?? "";
  const goalFilters: Array<{ value: string; label: string; test: (goal: (typeof goals)[number]) => boolean }> = [
    { value: "", label: "All", test: (goal) => goal.status !== "archived" },
    { value: "mine", label: "Mine", test: (goal) => goal.ownerProfileId === session.userId && goal.status !== "archived" },
    { value: "active", label: "Active", test: (goal) => goal.status === "active" },
    { value: "pending_approval", label: "Waiting approval", test: (goal) => goal.status === "pending_approval" },
    { value: "draft", label: "Drafts", test: (goal) => goal.status === "draft" },
    { value: "completed", label: "Completed", test: (goal) => goal.status === "completed" },
    { value: "archived", label: "Archived", test: (goal) => goal.status === "archived" }
  ];
  const activeFilter = goalFilters.find((filter) => filter.value === show) ?? goalFilters[0];
  const needle = query.toLowerCase();
  const visibleGoals = goals.filter(
    (goal) =>
      activeFilter.test(goal) &&
      (!needle || `${goal.title} ${goal.summary} ${goal.ownerName}`.toLowerCase().includes(needle))
  );
  const updateableGoalIds = new Set(
    goals
      .filter(
        (goal) =>
          (goal.status === "active" || goal.status === "completed") &&
          (canLead || goal.ownerProfileId === session.userId)
      )
      .map((goal) => goal.id)
  );
  const resubmittableGoalIds = new Set(
    goals
      .filter((goal) => goal.status === "draft" && goal.ownerProfileId === session.userId)
      .map((goal) => goal.id)
  );
  const archivableGoalIds = new Set(
    goals
      .filter((goal) => {
        if (canLead) {
          return goal.status !== "archived";
        }

        return (
          goal.ownerProfileId === session.userId &&
          (goal.status === "draft" || goal.status === "completed")
        );
      })
      .map((goal) => goal.id)
  );
  // Follows the same filter and search as the table above, so both lists agree.
  const actionableGoals = visibleGoals.filter(
    (goal) =>
      updateableGoalIds.has(goal.id) ||
      resubmittableGoalIds.has(goal.id) ||
      archivableGoalIds.has(goal.id)
  );

  return (
    <AppShell
      session={session}
      title="Goals"
      description="Company, team and personal goals in one place."
    >
      <FlashMessage status={status} message={message} />

      <SectionCard
        eyebrow="Create and govern"
        title="All goals"
      >
        <div className="mb-5 flex flex-wrap gap-3">
          <Link
            href="/goals/new"
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong"
          >
            Draft new goal
          </Link>
          {(session.role === "manager" || session.role === "admin") && (
            <Link
              href="/goals/approvals"
              className="rounded-lg border border-ink/15 bg-panel px-5 py-2.5 text-sm font-medium text-ink shadow-sm transition hover:bg-canvas"
            >
              Review approval queue
            </Link>
          )}
        </div>

        {goals.length > 0 ? (
          <ListFilters
            basePath="/goals"
            query={query}
            placeholder="Search goals or people"
            chipParam="show"
            active={activeFilter.value}
            chips={goalFilters.map((filter) => ({
              value: filter.value,
              label: filter.label,
              count: goals.filter(filter.test).length
            }))}
          />
        ) : null}

        {goals.length === 0 ? (
          <EmptyState action={{ href: "/goals/new", label: "Create a goal" }}>No goals yet.</EmptyState>
        ) : visibleGoals.length === 0 ? (
          <EmptyState action={{ href: "/goals", label: "Clear filters" }}>No goals match.</EmptyState>
        ) : (
          <DataTable
            headers={["Goal", "Owner", "Status", "Weight", "Due", "Progress"]}
            rows={visibleGoals.map((goal) => [
              <div key={`${goal.id}-goal`}>
                <p className="font-medium text-ink">{goal.title}</p>
                <p className="text-xs text-ink/55">
                  <span className="capitalize">{goal.scope}</span> goal · {goal.summary}
                </p>
              </div>,
              <PersonName key={`${goal.id}-owner`} name={goal.ownerName} />,
              <StatusBadge key={`${goal.id}-status`} value={goal.status} />,
              `${goal.weightage}%`,
              formatDate(goal.dueDate),
              <div key={`${goal.id}-progress`}>
                <ProgressBar value={goal.completionPct} />
                {rollups[goal.id] ? (
                  <p className="text-xs text-ink/55">
                    Roll-up {rollups[goal.id].completionPct}% from{" "}
                    {rollups[goal.id].childCount} linked goal
                    {rollups[goal.id].childCount === 1 ? "" : "s"}
                  </p>
                ) : null}
              </div>
            ])}
          />
        )}
      </SectionCard>

      <SectionCard
        eyebrow="Live actions"
        title="Manage goals"
        description={
          activeFilter.value || query
            ? "Showing the goals that match your filter. Open one to log progress, edit, reassign or archive it."
            : "Open a goal to log progress, edit, reassign or archive it."
        }
      >
        {actionableGoals.length === 0 ? (
          <EmptyState>Nothing to update right now.</EmptyState>
        ) : (
          <div className="divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-panel">
            {actionableGoals.map((goal) => {
              const canPostUpdate = updateableGoalIds.has(goal.id);
              const canResubmit = resubmittableGoalIds.has(goal.id);
              const canArchive = archivableGoalIds.has(goal.id);

              return (
                <details key={goal.id} className="group">
                  <summary className="flex cursor-pointer list-none items-start gap-3 px-5 py-4 transition hover:bg-brand-soft/30 [&::-webkit-details-marker]:hidden">
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-ink/40 transition group-open:rotate-90" />
                    <div className="flex flex-1 flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-ink">{goal.title}</p>
                      <p className="text-sm text-ink/65">
                        {goal.ownerName} · <span className="capitalize">{goal.scope}</span> · due{" "}
                        {formatDate(goal.dueDate)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge value={goal.status} />
                      <span className="rounded-md bg-canvas px-2 py-0.5 text-xs font-medium text-ink/60 ring-1 ring-inset ring-ink/10">
                        {goal.completionPct}% complete
                      </span>
                    </div>
                  </div>
                  </summary>
                  <div className="border-t border-ink/10 bg-canvas/40 px-5 pb-5 pt-1">

                  {goal.status !== "archived" &&
                  (canLead ||
                    (goal.ownerProfileId === session.userId &&
                      (goal.status === "draft" || goal.status === "pending_approval"))) ? (
                    <details className="mt-4 rounded-xl border border-dashed border-ink/15 bg-panel p-4">
                      <summary className="cursor-pointer text-sm font-medium text-ink">
                        Edit goal details
                      </summary>
                      <form action={editGoalAction} className="mt-4 grid gap-3">
                        <input type="hidden" name="goalId" value={goal.id} />
                        <div className="grid gap-3 md:grid-cols-[1fr_170px_150px]">
                          <input
                            name="title"
                            defaultValue={goal.title}
                            className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                            placeholder="Goal title"
                            required
                          />
                          <select
                            name="scope"
                            defaultValue={goal.scope}
                            className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                          >
                            {session.role === "admin" ? (
                              <option value="company">Company</option>
                            ) : null}
                            {session.role !== "employee" ? (
                              <option value="team">Team</option>
                            ) : null}
                            <option value="individual">Individual</option>
                          </select>
                          <input
                            name="weightage"
                            type="number"
                            min={0}
                            max={100}
                            defaultValue={goal.weightage}
                            className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                            placeholder="Weightage"
                          />
                        </div>
                        <textarea
                          name="summary"
                          defaultValue={goal.summary}
                          className="min-h-24 rounded-lg border border-ink/15 bg-panel px-4 py-3 text-sm outline-none"
                          placeholder="Goal summary"
                          required
                        />
                        <div className="flex flex-wrap items-end gap-3">
                          <label className="grid gap-2 text-sm text-ink/60">
                            Due date
                            <input
                              name="dueDate"
                              type="date"
                              defaultValue={goal.dueDate}
                              className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm normal-case tracking-normal text-ink outline-none"
                            />
                          </label>
                          <SubmitButton
                            className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                            Save goal changes
                          </SubmitButton>
                        </div>
                      </form>
                    </details>
                  ) : null}

                  {canLead &&
                  ownerOptions.length > 1 &&
                  goal.status !== "completed" &&
                  goal.status !== "archived" ? (
                    <form
                      action={reassignGoalAction}
                      className="mt-4 grid gap-3 rounded-xl border border-dashed border-ink/15 bg-panel p-4"
                    >
                      <input type="hidden" name="goalId" value={goal.id} />
                      <div>
                        <p className="text-sm font-medium text-ink">Reassign owner</p>
                        <p className="mt-1 text-xs leading-6 text-ink/60">
                          Active goals return to approval after reassignment so owner and
                          weightage rules stay auditable.
                        </p>
                      </div>
                      <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
                        <select
                          name="ownerProfileId"
                          defaultValue={goal.ownerProfileId}
                          className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                        >
                          {ownerOptions.map((profile) => (
                            <option key={profile.id} value={profile.id}>
                              {profile.name} - {profile.department}
                            </option>
                          ))}
                        </select>
                        <input
                          name="notes"
                          className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                          placeholder="Reason for reassignment"
                        />
                        <SubmitButton
                          className="rounded-lg border border-ink/15 bg-panel px-5 py-2 text-sm font-medium text-ink shadow-sm transition hover:bg-canvas">
                          Reassign
                        </SubmitButton>
                      </div>
                    </form>
                  ) : null}

                  {canPostUpdate ? (
                    <form action={postGoalUpdateAction} className="mt-4 grid gap-3">
                      <input type="hidden" name="goalId" value={goal.id} />
                      <div className="grid gap-3 md:grid-cols-[180px_180px_1fr]">
                        <select
                          name="kind"
                          defaultValue={goal.completionPct >= 100 ? "completion" : "progress"}
                          className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                        >
                          <option value="progress">Progress update</option>
                          <option value="blocker">Blocker</option>
                          <option value="nudge">Manager nudge</option>
                          <option value="completion">Completion note</option>
                        </select>
                        <input
                          name="completionPct"
                          type="number"
                          min={goal.completionPct}
                          max={100}
                          defaultValue={goal.completionPct}
                          className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                          placeholder="Completion %"
                        />
                        <SubmitButton
                          className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                          Post update
                        </SubmitButton>
                      </div>
                      <textarea
                        name="body"
                        className="min-h-24 rounded-lg border border-ink/15 bg-panel px-4 py-3 text-sm outline-none"
                        placeholder="Share the latest progress, blockers, next step, or completion context."
                        required
                      />
                    </form>
                  ) : null}

                  {canResubmit || canArchive ? (
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {canResubmit ? (
                        <form
                          action={resubmitGoalAction}
                          className="grid gap-3 rounded-xl border border-dashed border-ink/15 bg-panel p-4"
                        >
                          <input type="hidden" name="goalId" value={goal.id} />
                          <div>
                            <p className="text-sm font-medium text-ink">Resubmit for approval</p>
                            <p className="mt-1 text-xs leading-6 text-ink/60">
                              Use this after revising a draft that was sent back.
                            </p>
                          </div>
                          <input
                            name="notes"
                            className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                            placeholder="What changed before resubmission?"
                          />
                          <SubmitButton
                            className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                            Resubmit goal
                          </SubmitButton>
                        </form>
                      ) : (
                        <div />
                      )}

                      {canArchive ? (
                        <form
                          action={archiveGoalAction}
                          className="grid gap-3 rounded-xl border border-dashed border-ink/15 bg-panel p-4"
                        >
                          <input type="hidden" name="goalId" value={goal.id} />
                          <div>
                            <p className="text-sm font-medium text-ink">Archive goal</p>
                            <p className="mt-1 text-xs leading-6 text-ink/60">
                              Archive stale drafts or close out completed work without deleting its history.
                            </p>
                          </div>
                          <input
                            name="notes"
                            className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
                            placeholder="Optional archive note"
                          />
                          <SubmitButton
                            className="rounded-lg border border-ink/15 bg-panel px-5 py-2 text-sm font-medium text-ink shadow-sm transition hover:bg-canvas"
                            confirmMessage="Archive this goal? Its history is kept.">
                            Archive goal
                          </SubmitButton>
                        </form>
                      ) : null}
                    </div>
                  ) : null}
                
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </SectionCard>

      <SectionCard
        eyebrow="Recent updates"
        title="Recent updates"
      >
        {updates.length === 0 ? (
          <EmptyState>No updates yet.</EmptyState>
        ) : (
          <div className="divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-panel">
            {updates.map((update) => (
              <article
                key={update.id}
                className="px-5 py-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <StatusBadge value={update.kind} />
                    <p className="mt-2 text-sm font-medium text-ink">
                      {update.goalTitle}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-ink/65">{update.postedByName}</p>
                    <p className="text-xs text-ink/55">
                      {formatDateTime(update.postedAt)}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-6 text-ink/75">{update.body}</p>
              </article>
            ))}
          </div>
        )}
      </SectionCard>
    </AppShell>
  );
}
