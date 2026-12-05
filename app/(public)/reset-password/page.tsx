import { AuthLayout } from "@/components/auth-layout";
import { ResetPasswordForm } from "@/components/reset-password-form";

export const dynamic = "force-dynamic";

export default function ResetPasswordPage() {
  return (
    <AuthLayout>
      <section className="rounded-xl border border-ink/10 bg-panel p-6 shadow-soft sm:p-8">
        <p className="text-sm font-medium text-brand">
          Account recovery
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
          Choose a new password
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink/60">
          You opened a reset link from your email. Pick a new password of at least 8
          characters.
        </p>
        <div className="mt-6">
          <ResetPasswordForm />
        </div>
      </section>
    </AuthLayout>
  );
}
