import { AppShell } from "@/components/app-shell";
import { FlashMessage } from "@/components/flash-message";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { SectionCard } from "@/components/section-card";
import { StatusBadge } from "@/components/status-badge";
import { createGoalAction } from "@/app/(app)/goals/actions";
import { requireSession } from "@/lib/auth/session";
import { getGoalComposerData } from "@/lib/db/goals";

export default async function NewGoalPage({
  searchParams
}: {
  searchParams?: { status?: string; message?: string };
}) {
  const session = await requireSession();
  const { myGoals, committedWeightage, parentOptions } = await getGoalComposerData(session);
  const status = searchParams?.status;
  const message = searchParams?.message;
  const isEmployee = session.role === "employee";

  return (
    <AppShell
      session={session}
      title="New goal"
      description="Save as a draft or submit for approval."
    >
      <FlashMessage status={status} message={message} />

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <SectionCard
          eyebrow="Draft form"
          title="Goal details"
          boxed
        >
          <form action={createGoalAction} className="grid gap-4">
            <label className="grid gap-2 text-sm font-medium text-ink">
              Goal title
              <input
                name="title"
                className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none ring-0"
                placeholder="Example: Automate Day 30/60/80 probation reminders"
                required
              />
            </label>

            <label className="grid gap-2 text-sm font-medium text-ink">
              Goal summary
              <textarea
                name="summary"
                className="min-h-32 rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none ring-0"
                placeholder="Describe the business outcome, dependencies, and review-cycle relevance."
                required
              />
            </label>

            <label className="grid gap-2 text-sm font-medium text-ink">
              Contributes to
              <select
                name="parentGoalId"
                className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
                defaultValue=""
              >
                <option value="">Not linked to a broader goal</option>
                {parentOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.scope === "company" ? "Company" : "Team"}: {option.title} ({option.ownerName})
                  </option>
                ))}
              </select>
              <span className="text-xs font-normal text-ink/55">
                Progress on linked goals rolls up into the broader goal.
              </span>
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-2 text-sm font-medium text-ink">
                Scope
                <select
                  name="scope"
                  className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
                  defaultValue={isEmployee ? "individual" : "team"}
                >
                  <option value="individual">Individual</option>
                  {!isEmployee ? <option value="team">Team</option> : null}
                  {!isEmployee ? <option value="company">Company</option> : null}
                </select>
              </label>

              <label className="grid gap-2 text-sm font-medium text-ink">
                Proposed weightage
                <input
                  name="weightage"
                  type="number"
                  min={0}
                  max={100}
                  className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none ring-0"
                  placeholder="0-100"
                  defaultValue={0}
                  required
                />
              </label>
            </div>

            <label className="grid gap-2 text-sm font-medium text-ink">
              Due date
              <input
                name="dueDate"
                type="date"
                className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none ring-0"
                required
              />
            </label>

            <p className="text-xs text-ink/55">
              Active goals must add up to 100% weightage.
            </p>

            <div className="flex flex-wrap gap-3">
              <SubmitButton
                name="intent"
                value="draft"
                className="rounded-lg border border-ink/15 bg-panel px-5 py-2.5 text-sm font-medium text-ink shadow-sm transition hover:bg-canvas">
                Save draft
              </SubmitButton>
              <SubmitButton
                name="intent"
                value={isEmployee ? "submit" : "activate"}
                className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
                {isEmployee ? "Submit for approval" : "Create active goal"}
              </SubmitButton>
            </div>
          </form>
        </SectionCard>

        <SectionCard
          eyebrow="Weightage discipline"
          title="Weightage"
        >
          <div className="rounded-xl border border-ink/10 bg-panel p-5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm text-ink/60">Committed so far</p>
              <p className="font-display text-3xl font-semibold tabular-nums text-ink">
                {committedWeightage}%
              </p>
            </div>
            <div
              className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-ink/10"
              role="img"
              aria-label={`${committedWeightage}% of 100% committed`}
            >
              {myGoals.map((goal, index) => (
                <span
                  key={goal.id}
                  title={`${goal.title}: ${goal.weightage}%`}
                  className={index % 2 === 0 ? "bg-brand" : "bg-brand/40"}
                  style={{ width: `${Math.min(100, Number(goal.weightage))}%` }}
                />
              ))}
            </div>
            <p
              className={
                committedWeightage >= 100
                  ? "mt-3 text-sm text-amber-800"
                  : "mt-3 text-sm text-ink/60"
              }
            >
              {committedWeightage >= 100
                ? "Fully allocated. Lower another goal's weight before this one can go active."
                : `${100 - committedWeightage}% left to assign`}
            </p>
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-ink/10 bg-panel">
            {myGoals.length === 0 ? (
              <div className="p-4">
                <EmptyState>No goals yet. This will be your first.</EmptyState>
              </div>
            ) : (
              <ul className="divide-y divide-ink/10">
                {myGoals.map((goal) => (
                  <li key={goal.id} className="flex items-start justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{goal.title}</p>
                      <div className="mt-1">
                        <StatusBadge value={goal.status} />
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">
                      {goal.weightage}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SectionCard>
      </div>
    </AppShell>
  );
}
