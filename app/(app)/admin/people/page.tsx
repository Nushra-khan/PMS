import { ChevronRight } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { FlashMessage } from "@/components/flash-message";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { Avatar } from "@/components/avatar";
import { ListFilters } from "@/components/list-filters";
import { StatStrip } from "@/components/stat-strip";
import { SectionCard } from "@/components/section-card";
import {
  updatePersonDetailsAction,
  updatePersonManagerAction,
  updatePersonRolesAction
} from "@/app/(app)/admin/people/actions";
import { requireSession } from "@/lib/auth/session";
import { getPeoplePageData } from "@/lib/db/people";
import { Role } from "@/lib/types";

const ROLE_LABELS: Record<Role, string> = {
  employee: "Employee",
  manager: "Manager",
  admin: "Admin (HR)"
};

const inputClass = "rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none";
const buttonClass =
  "rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-strong";

export default async function AdminPeoplePage({
  searchParams
}: {
  searchParams?: { status?: string; message?: string; q?: string; show?: string };
}) {
  const session = await requireSession(["admin"]);
  const { people, teams } = await getPeoplePageData();
  const query = searchParams?.q?.trim() ?? "";
  const needle = query.toLowerCase();
  const peopleFilters: Array<{ value: string; label: string; test: (person: (typeof people)[number]) => boolean }> = [
    { value: "", label: "Everyone", test: () => true },
    { value: "employee", label: "Employees", test: (person) => person.roles.includes("employee") },
    { value: "manager", label: "Managers", test: (person) => person.roles.includes("manager") },
    { value: "admin", label: "Admins", test: (person) => person.roles.includes("admin") },
    {
      value: "no_manager",
      label: "No manager",
      test: (person) => person.isActive && !person.managerId && !person.roles.includes("admin")
    },
    { value: "inactive", label: "Inactive", test: (person) => !person.isActive }
  ];
  const activeFilter = peopleFilters.find((filter) => filter.value === searchParams?.show) ?? peopleFilters[0];
  const visible = people.filter(
    (person) =>
      activeFilter.test(person) &&
      (!needle ||
        [person.name, person.email, person.title, person.department, person.teamName ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(needle))
  );
  const managers = people.filter(
    (person) => person.isActive && person.roles.some((role) => role === "manager" || role === "admin")
  );
  const activeCount = people.filter((person) => person.isActive).length;
  const noManagerCount = people.filter(
    (person) => person.isActive && !person.managerId && !person.roles.includes("admin")
  ).length;

  return (
    <AppShell
      session={session}
      title="People"
      description="Roles, managers and teams for everyone."
    >
      <FlashMessage status={searchParams?.status} message={searchParams?.message} />

      <StatStrip
        items={[
          { label: "Active people", value: activeCount },
          { label: "Managers and Admins", value: managers.length },
          { label: "Missing a manager", value: noManagerCount }
        ]}
      />

      <SectionCard
        eyebrow="Directory"
        title="Directory"
        description="Open a person to change their roles, manager or job details."
      >
        <ListFilters
          basePath="/admin/people"
          query={query}
          placeholder="Search by name, email, title or team"
          chipParam="show"
          active={activeFilter.value}
          chips={peopleFilters.map((filter) => ({
            value: filter.value,
            label: filter.label,
            count: people.filter(filter.test).length
          }))}
        />

        {visible.length === 0 ? (
          <EmptyState action={{ href: "/admin/people", label: "Clear filters" }}>
            No people match.
          </EmptyState>
        ) : (
          <div className="divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10 bg-panel">
            {visible.map((person) => (
              <details key={person.id} className="group">
                <summary className="flex cursor-pointer list-none items-start gap-3 px-5 py-4 transition hover:bg-brand-soft/30 [&::-webkit-details-marker]:hidden">
                  <ChevronRight className="mt-3 h-4 w-4 shrink-0 text-ink/40 transition group-open:rotate-90" />
                  <div className="flex flex-1 flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Avatar name={person.name} size="md" />
                    <div>
                    <p className="font-medium text-ink">
                      {person.name}
                      {!person.isActive ? (
                        <span className="ml-2 rounded-md bg-cerulean/25 px-2 py-0.5 text-xs font-medium text-ink/70">
                          Inactive
                        </span>
                      ) : null}
                    </p>
                    <p className="text-sm text-ink/65">
                      {person.email} · {person.title} · {person.teamName ?? "No team"}
                    </p>
                    <p className="text-xs text-ink/50">
                      Manager: {person.managerName ?? "None"} · Joined {person.dateOfJoining}
                      {person.hasLogin ? "" : " · Has not signed in yet"}
                    </p>
                  </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {person.roles.map((role) => (
                      <span
                        key={role}
                        className="rounded-md bg-canvas px-2 py-0.5 text-xs font-medium text-ink/60 ring-1 ring-inset ring-ink/10"
                      >
                        {ROLE_LABELS[role]}
                      </span>
                    ))}
                  </div>
                  </div>
                </summary>
                <div className="border-t border-ink/10 bg-canvas/40 px-5 py-4">

                <div className="grid gap-3 lg:grid-cols-[1fr_1fr]">
                  <form action={updatePersonRolesAction} className="flex flex-wrap items-center gap-3">
                    <input type="hidden" name="profileId" value={person.id} />
                    {(["manager", "admin"] as Role[]).map((role) => (
                      <label key={role} className="flex items-center gap-2 text-sm text-ink">
                        <input
                          type="checkbox"
                          name="roles"
                          value={role}
                          defaultChecked={person.roles.includes(role)}
                        />
                        {ROLE_LABELS[role]}
                      </label>
                    ))}
                    <SubmitButton className={buttonClass}>
                      Save roles
                    </SubmitButton>
                  </form>

                  <form action={updatePersonManagerAction} className="flex flex-wrap items-center gap-3">
                    <input type="hidden" name="profileId" value={person.id} />
                    <select
                      name="managerProfileId"
                      defaultValue={person.managerId ?? ""}
                      className={inputClass}
                    >
                      <option value="">No manager</option>
                      {managers
                        .filter((manager) => manager.id !== person.id)
                        .map((manager) => (
                          <option key={manager.id} value={manager.id}>
                            {manager.name}
                          </option>
                        ))}
                    </select>
                    <SubmitButton className={buttonClass}>
                      Save manager
                    </SubmitButton>
                  </form>
                </div>

                <details className="mt-4 rounded-xl border border-dashed border-ink/15 bg-panel p-4">
                  <summary className="cursor-pointer text-sm font-medium text-ink">
                    Edit job details
                  </summary>
                  <form action={updatePersonDetailsAction} className="mt-4 grid gap-3 md:grid-cols-2">
                    <input type="hidden" name="profileId" value={person.id} />
                    <label className="grid gap-1 text-sm text-ink">
                      Job title
                      <input name="title" defaultValue={person.title} className={inputClass} required />
                    </label>
                    <label className="grid gap-1 text-sm text-ink">
                      Department
                      <input
                        name="department"
                        defaultValue={person.department}
                        className={inputClass}
                        required
                      />
                    </label>
                    <label className="grid gap-1 text-sm text-ink">
                      Team
                      <select name="teamId" defaultValue={person.teamId ?? ""} className={inputClass}>
                        <option value="">No team</option>
                        {teams.map((team) => (
                          <option key={team.id} value={team.id}>
                            {team.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1 text-sm text-ink">
                      Review track
                      <select name="reviewTrack" defaultValue={person.reviewTrack} className={inputClass}>
                        <option value="biannual">Bi-annual</option>
                        <option value="quarterly">Quarterly</option>
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-sm text-ink">
                      <input type="checkbox" name="isActive" defaultChecked={person.isActive} />
                      Active
                    </label>
                    <div className="flex justify-end">
                      <SubmitButton className={buttonClass}>
                        Save details
                      </SubmitButton>
                    </div>
                  </form>
                </details>
                </div>
              </details>
            ))}
          </div>
        )}
      </SectionCard>
    </AppShell>
  );
}
