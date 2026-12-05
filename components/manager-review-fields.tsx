"use client";

import { useState } from "react";
import { Loader2, Sparkles, Undo2 } from "lucide-react";

import type { ReviewDraft } from "@/lib/rag/prompt";

const RATING_LABELS: Record<string, string> = {
  below_expectations: "Below expectations",
  meets_expectations: "Meets expectations",
  above_expectations: "Above expectations"
};

type Props = {
  cycleId: string;
  profileId: string;
  employeeName: string;
  /** False when no AI provider is set up, which hides the AI button. */
  aiEnabled: boolean;
};

function formatDay(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) || date.getTime() === 0
    ? ""
    : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Rating and comments for a manager review, with an optional AI draft built
 * from the employee's goals, updates, feedback and past reviews. The draft
 * only fills the form; the manager edits it and submits as usual.
 */
export function ManagerReviewFields({ cycleId, profileId, employeeName, aiEnabled }: Props) {
  const [rating, setRating] = useState("meets_expectations");
  const [comments, setComments] = useState("");
  const [previous, setPrevious] = useState<string | null>(null);
  const [draft, setDraft] = useState<ReviewDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function requestDraft() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/reviews/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cycleId, profileId })
      });
      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(body.error ?? "The AI draft could not be generated.");
      }

      const result = body as ReviewDraft;
      setPrevious(comments);
      setComments(result.plainDraft);
      setDraft(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The AI draft could not be generated.");
    } finally {
      setLoading(false);
    }
  }

  function undoDraft() {
    setComments(previous ?? "");
    setPrevious(null);
    setDraft(null);
  }

  return (
    <>
      <select
        name="rating"
        value={rating}
        onChange={(event) => setRating(event.target.value)}
        className="rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
      >
        <option value="below_expectations">Below expectations</option>
        <option value="meets_expectations">Meets expectations</option>
        <option value="above_expectations">Above expectations</option>
      </select>

      {aiEnabled ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={requestDraft}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand/30 bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand-strong transition hover:border-brand/60 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden />
            )}
            {loading ? "Drafting…" : draft ? "Draft again" : "Draft with AI"}
          </button>
          {draft && previous !== null ? (
            <button
              type="button"
              onClick={undoDraft}
              className="inline-flex items-center gap-1 text-sm text-ink/60 underline-offset-2 hover:text-ink hover:underline"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden />
              Undo
            </button>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <textarea
        name="comments"
        value={comments}
        onChange={(event) => setComments(event.target.value)}
        className="min-h-28 rounded-lg border border-ink/15 bg-panel px-3 py-2 text-sm outline-none"
        placeholder="Capture final review notes and expected next steps."
        aria-label={`Manager review comments for ${employeeName}`}
        required
      />

      {draft ? (
        <div className="space-y-2 rounded-lg border border-brand/20 bg-brand-soft/40 p-3 text-sm text-ink/75">
          <p>
            <span className="font-medium text-ink">AI draft.</span> Check each point against the
            sources and edit before you submit. Nothing is saved until you do.
          </p>
          <p className="flex flex-wrap items-center gap-2">
            Suggested rating: {RATING_LABELS[draft.suggestedRating]}
            {rating !== draft.suggestedRating ? (
              <button
                type="button"
                onClick={() => setRating(draft.suggestedRating)}
                className="text-brand-strong underline underline-offset-2"
              >
                Use it
              </button>
            ) : null}
          </p>
          <details>
            <summary className="cursor-pointer text-brand-strong">
              Sources ({draft.sourcesUsed.length})
            </summary>
            <p className="mt-2 whitespace-pre-line leading-6">{draft.draft}</p>
            <ul className="mt-2 space-y-1">
              {draft.sourcesUsed.map((source) => (
                <li key={source.ref}>
                  [{source.ref}] {source.label}
                  {formatDay(source.occurredAt) ? `, ${formatDay(source.occurredAt)}` : ""}
                </li>
              ))}
            </ul>
          </details>
        </div>
      ) : null}
    </>
  );
}
