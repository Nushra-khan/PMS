"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type AuthMode = "sign_in" | "sign_up" | "forgot_password";

export function AuthPanel() {
  const router = useRouter();
  const supabase = createBrowserSupabaseClient();
  const [mode, setMode] = useState<AuthMode>("sign_in");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMessage(null);
    setFeedback(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) {
      setErrorMessage("Supabase environment variables are missing.");
      setFeedback(null);
      return;
    }

    setErrorMessage(null);
    setFeedback(null);

    if (mode === "forgot_password") {
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      // Same message whether or not the account exists, so emails can't be probed.
      setFeedback("If an account exists for that email, a password reset link is on its way.");
      return;
    }

    if (mode === "sign_in") {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      startTransition(() => {
        router.push("/dashboard");
        router.refresh();
      });
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        // The confirmation email must land on the callback, which signs the user in.
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: {
          full_name: fullName
        }
      }
    });

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    if (data.session) {
      startTransition(() => {
        router.push("/dashboard");
        router.refresh();
      });
      return;
    }

    setFeedback(
      "Check your email for a confirmation link to finish signing up. If you already have an account, sign in instead."
    );
    setMode("sign_in");
  }

  return (
    <section className="rounded-xl border border-ink/10 bg-panel p-6 shadow-soft sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">
        {mode === "sign_up"
          ? "Create your account"
          : mode === "forgot_password"
            ? "Reset your password"
            : "Welcome back"}
      </h1>
      <p className="mt-2 text-sm leading-6 text-ink/60">
        {mode === "forgot_password"
          ? "Enter your work email and we will send you a link to choose a new password."
          : "Sign in or create your account with your work email to open your PMS workspace."}
      </p>

      {mode !== "forgot_password" ? (
        <div className="mt-6 grid grid-cols-2 rounded-lg bg-canvas p-1 ring-1 ring-inset ring-ink/10">
          <button
            type="button"
            onClick={() => switchMode("sign_in")}
            aria-pressed={mode === "sign_in"}
            className={cn(
              "rounded-md px-4 py-2 text-sm font-medium transition",
              mode === "sign_in" ? "bg-panel text-ink shadow-soft" : "text-ink/60 hover:text-ink"
            )}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => switchMode("sign_up")}
            aria-pressed={mode === "sign_up"}
            className={cn(
              "rounded-md px-4 py-2 text-sm font-medium transition",
              mode === "sign_up" ? "bg-panel text-ink shadow-soft" : "text-ink/60 hover:text-ink"
            )}
          >
            Sign up
          </button>
        </div>
      ) : null}

      <form className="mt-6 grid gap-4" onSubmit={handleSubmit}>
        {mode === "sign_up" ? (
          <label className="grid gap-2 text-sm font-medium text-ink">
            Full name
            <input
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm font-normal outline-none"
              placeholder="Your full name"
              required
            />
          </label>
        ) : null}

        <label className="grid gap-2 text-sm font-medium text-ink">
          Email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm font-normal outline-none"
            placeholder="name@company.com"
            required
          />
        </label>

        {mode !== "forgot_password" ? (
          <label className="grid gap-2 text-sm font-medium text-ink">
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="rounded-lg border border-ink/15 bg-panel px-3.5 py-2.5 text-sm font-normal outline-none"
              placeholder="Minimum 6 characters"
              required
              minLength={6}
            />
          </label>
        ) : null}

        {mode === "sign_in" ? (
          <button
            type="button"
            onClick={() => switchMode("forgot_password")}
            className="justify-self-start text-sm font-medium text-brand-strong underline-offset-4 hover:underline"
          >
            Forgot password?
          </button>
        ) : null}

        {mode === "forgot_password" ? (
          <button
            type="button"
            onClick={() => switchMode("sign_in")}
            className="justify-self-start text-sm font-medium text-brand-strong underline-offset-4 hover:underline"
          >
            Back to sign in
          </button>
        ) : null}

        {feedback ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            {feedback}
          </div>
        ) : null}

        {errorMessage ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
            {errorMessage}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending
            ? "Working..."
            : mode === "sign_in"
              ? "Sign in to PMS"
              : mode === "forgot_password"
                ? "Email me a reset link"
                : "Create account"}
        </button>
      </form>
    </section>
  );
}
