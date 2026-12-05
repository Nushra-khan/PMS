"use client";

/// <reference types="react-dom/canary" />
import { ButtonHTMLAttributes, MouseEvent } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

type SubmitButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> & {
  /** Asks before submitting, for steps that are hard to undo. */
  confirmMessage?: string;
};

/** A submit button that shows a spinner and blocks double submits while its form saves. */
export function SubmitButton({ confirmMessage, className, children, disabled, onClick, ...props }: SubmitButtonProps) {
  const { pending } = useFormStatus();

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (confirmMessage && !window.confirm(confirmMessage)) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }

  return (
    <button
      {...props}
      type="submit"
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      onClick={handleClick}
      className={cn("inline-flex items-center justify-center gap-2 disabled:opacity-60", className)}
    >
      {pending ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
}
