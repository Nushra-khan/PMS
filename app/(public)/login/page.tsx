import { AuthLayout } from "@/components/auth-layout";
import { AuthPanel } from "@/components/auth-panel";

export default function LoginPage({
  searchParams
}: {
  searchParams?: { error?: string };
}) {
  return (
    <AuthLayout>
      <div className="space-y-4">
        {searchParams?.error === "link_expired" ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            We couldn&apos;t sign you in with that email link. If you were confirming your account,
            try signing in below. If you were resetting your password, request a new link.
          </div>
        ) : null}
        <AuthPanel />
      </div>
    </AuthLayout>
  );
}
