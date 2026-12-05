"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, X, XCircle } from "lucide-react";

import { cn } from "@/lib/utils";

type FlashMessageProps = {
  status?: string;
  message?: string;
};

/**
 * Shows the result of a form action (passed back as ?status=&message=) as a
 * small toast, then tidies the URL so a refresh does not show it again.
 * Successes fade after a few seconds; errors stay until closed.
 */
export function FlashMessage({ status, message }: FlashMessageProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Keep the last message: tidying the URL re-renders this with no props.
  const [shown, setShown] = useState(status && message ? { status, message } : null);
  const isError = shown?.status === "error";

  useEffect(() => {
    if (!status || !message) {
      return;
    }

    setShown({ status, message });

    const params = new URLSearchParams(searchParams?.toString());
    params.delete("status");
    params.delete("message");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });

    if (status !== "error") {
      const timer = window.setTimeout(() => setShown(null), 5000);
      return () => window.clearTimeout(timer);
    }
    // Only react to a new message, not to the URL tidy-up above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, message]);

  if (!shown) {
    return null;
  }

  return (
    <div
      role={isError ? "alert" : "status"}
      className={cn(
        "fixed bottom-4 right-4 z-50 flex max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lift",
        isError ? "border-rose-200 bg-rose-50 text-rose-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"
      )}
    >
      {isError ? (
        <XCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <p className="flex-1">{shown.message}</p>
      <button
        type="button"
        onClick={() => setShown(null)}
        aria-label="Dismiss"
        className="-mr-1 rounded p-0.5 opacity-60 transition hover:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
