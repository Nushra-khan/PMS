import { NextResponse } from "next/server";
import { z } from "zod";

import { getSession } from "@/lib/auth/session";
import { DatabaseUnavailableError } from "@/lib/db/helpers";
import { generateReviewDraft, ReviewDraftError } from "@/lib/rag/review-draft";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  cycleId: z.string().uuid(),
  profileId: z.string().uuid()
});

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

/**
 * Drafts a manager review for one employee in one cycle. Nothing is saved:
 * the draft goes back to the form for the manager to edit and submit.
 */
export async function POST(request: Request) {
  // A JSON body cannot be sent cross-site without a CORS preflight, which
  // this route never approves, so this also blocks cross-site requests.
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return fail(415, "Send JSON.");
  }

  const session = await getSession();

  if (!session) {
    return fail(401, "Please sign in again.");
  }

  if (session.role === "employee") {
    return fail(403, "Only managers and admins can draft reviews.");
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    return fail(400, "Cycle or employee reference is invalid.");
  }

  try {
    const draft = await generateReviewDraft(session, parsed.data);
    return NextResponse.json(draft, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ReviewDraftError) {
      return fail(error.status, error.message);
    }

    if (error instanceof DatabaseUnavailableError) {
      return fail(503, "Live database is currently unreachable. Please try again in a moment.");
    }

    console.error(`[review-draft] ${error instanceof Error ? error.message : String(error)}`);
    return fail(502, "The AI draft could not be generated. Please try again or write the review manually.");
  }
}
