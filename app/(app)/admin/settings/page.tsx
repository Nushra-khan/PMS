import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import { FlashMessage } from "@/components/flash-message";
import { SubmitButton } from "@/components/submit-button";
import { SectionCard } from "@/components/section-card";
import { updateAdminSettingsAction } from "@/app/(app)/admin/actions";
import { requireSession } from "@/lib/auth/session";
import { getAdminSettingsPageData } from "@/lib/db/admin";

export default async function AdminSettingsPage({
  searchParams
}: {
  searchParams?: { status?: string; message?: string };
}) {
  const session = await requireSession(["admin"]);
  const {
    settings,
    secondaryAdminName,
    successorAdminName,
    adminProfiles
  } = await getAdminSettingsPageData();
  const status = searchParams?.status;
  const message = searchParams?.message;

  return (
    <AppShell
      session={session}
      title="Settings"
      description="Thresholds and rules that apply across the workspace."
    >
      <FlashMessage status={status} message={message} />

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <SectionCard
          eyebrow="Core controls"
          title="Guardrails"
          boxed
        >
          <dl className="divide-y divide-ink/10">
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink/60">Red-flag threshold</dt>
              <dd className="text-right font-medium text-ink">{"<="} {settings.redFlagThreshold}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink/60">Goal approval escalation</dt>
              <dd className="text-right font-medium text-ink">{settings.goalApprovalEscalationBusinessDays} business days</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink/60">Probation escalation</dt>
              <dd className="text-right font-medium text-ink">{settings.probationEscalationDays} calendar days</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink/60">Secondary Admin contact</dt>
              <dd className="text-right font-medium text-ink">{secondaryAdminName}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink/60">Successor Admin</dt>
              <dd className="text-right font-medium text-ink">{successorAdminName}</dd>
            </div>
          </dl>

          <form action={updateAdminSettingsAction} className="mt-6 grid gap-4">
            <label className="grid gap-2 text-sm font-medium text-ink">
              Red-flag threshold
              <input
                name="redFlagThreshold"
                type="number"
                min={1}
                max={5}
                defaultValue={settings.redFlagThreshold}
                className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
              />
            </label>

            <label className="grid gap-2 text-sm font-medium text-ink">
              Goal approval escalation business days
              <input
                name="goalApprovalEscalationBusinessDays"
                type="number"
                min={1}
                max={30}
                defaultValue={settings.goalApprovalEscalationBusinessDays}
                className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
              />
            </label>

            <label className="grid gap-2 text-sm font-medium text-ink">
              Probation escalation days
              <input
                name="probationEscalationDays"
                type="number"
                min={1}
                max={30}
                defaultValue={settings.probationEscalationDays}
                className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
              />
            </label>

            <label className="grid gap-2 text-sm font-medium text-ink">
              Secondary Admin
              <select
                name="secondaryAdminProfileId"
                defaultValue={settings.secondaryAdminProfileId}
                className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
              >
                <option value="">Not configured</option>
                {adminProfiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-2 text-sm font-medium text-ink">
              Successor Admin
              <select
                name="successorAdminProfileId"
                defaultValue={settings.successorAdminProfileId}
                className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm outline-none"
              >
                <option value="">Not configured</option>
                {adminProfiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name}
                  </option>
                ))}
              </select>
            </label>

            <SubmitButton
              className="w-fit rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong">
              Update settings
            </SubmitButton>
          </form>
        </SectionCard>

        <SectionCard
          eyebrow="Control center"
          title="Admin tools"
        >
          <div className="space-y-4">
            <Link
              href="/admin/cycles"
              className="block rounded-xl border border-ink/10 bg-panel p-5 transition hover:-translate-y-0.5 hover:border-tide/35"
            >
              <p className="text-lg font-semibold text-ink">Cycle operations</p>
              <p className="mt-1 text-sm text-ink/60">Dates, enrollment and stuck reviews.</p>
            </Link>
            <Link
              href="/admin/probation"
              className="block rounded-xl border border-ink/10 bg-panel p-5 transition hover:-translate-y-0.5 hover:border-tide/35"
            >
              <p className="text-lg font-semibold text-ink">Probation operations</p>
              <p className="mt-1 text-sm text-ink/60">Checkpoints, escalations and decisions.</p>
            </Link>
          </div>
        </SectionCard>
      </div>
    </AppShell>
  );
}
