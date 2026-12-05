import { canManageEnrollment, getEnrollmentContext } from "@/lib/db/reviews";
import { runWithClient } from "@/lib/db/helpers";
import {
  getStoredChunkHashes,
  loadReviewSourceDocuments,
  searchChunks,
  upsertChunks
} from "@/lib/db/review-context";
import { withSystemRole } from "@/lib/db/user-context";
import { insertAuditLog } from "@/lib/db/workflow-events";
import { hasEmbeddingEnv, hasReviewDraftEnv } from "@/lib/env";
import { draftModelName, embeddingModelName, embedTexts, generateDraft, toVectorLiteral } from "@/lib/rag/ai";
import {
  contentHash,
  documentKey,
  mostRecent,
  partitionDocuments,
  reviewQueryText,
  type SourceDocument
} from "@/lib/rag/documents";
import { buildDraftPrompt, type ReviewDraft } from "@/lib/rag/prompt";
import type { AppSession } from "@/lib/types";

/** How many ranked records go into a draft next to the pinned ones. */
const RETRIEVED_LIMIT = 12;
const PINNED_GOAL_LIMIT = 15;

export class ReviewDraftError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "ReviewDraftError";
  }
}

type Context = {
  employeeName: string;
  employeeTitle: string;
  cycleLabel: string;
  goalWindowLabel: string;
  docs: SourceDocument[];
  storedHashes: Map<string, string>;
};

/** Loads everything the draft needs, as the signed-in user, after checking access. */
async function loadContext(session: AppSession, cycleId: string, profileId: string) {
  return runWithClient<Context | null>(null, async (client) => {
    const enrollment = await getEnrollmentContext(client, cycleId, profileId);

    if (!enrollment) {
      throw new ReviewDraftError("Review enrollment was not found.", 404);
    }

    if (!(await canManageEnrollment(client, session, enrollment))) {
      throw new ReviewDraftError("Only this employee's manager or an admin can draft their review.", 403);
    }

    const details = await client.query<{ title: string; goal_window_label: string }>(
      `
        select profiles.title, cycles.goal_window_label
        from public.profiles profiles, public.review_cycles cycles
        where profiles.id = $1 and cycles.id = $2
      `,
      [profileId, cycleId]
    );

    const docs = await loadReviewSourceDocuments(client, profileId);
    const storedHashes = hasEmbeddingEnv()
      ? await getStoredChunkHashes(client, profileId)
      : new Map<string, string>();

    return {
      employeeName: enrollment.employeeName,
      employeeTitle: details.rows[0]?.title ?? "",
      cycleLabel: enrollment.cycleLabel,
      goalWindowLabel: details.rows[0]?.goal_window_label ?? "",
      docs,
      storedHashes
    };
  });
}

/**
 * Embeds new or changed records, then ranks the pool against the query.
 * Network calls run outside any database transaction.
 */
async function rankWithEmbeddings(
  profileId: string,
  context: Context,
  pool: SourceDocument[],
  queryText: string
) {
  const model = embeddingModelName();
  const stale = context.docs
    .map((doc) => ({ doc, hash: contentHash(model, doc.text) }))
    .filter(({ doc, hash }) => context.storedHashes.get(documentKey(doc)) !== hash);

  const [[queryVector], docVectors] = await Promise.all([
    embedTexts([queryText], "query"),
    stale.length ? embedTexts(stale.map(({ doc }) => doc.text), "document") : Promise.resolve([])
  ]);

  const poolKeys = new Set(pool.map(documentKey));

  const ranked = await runWithClient([], async (client) => {
    await upsertChunks(
      client,
      stale.map(({ doc, hash }, index) => ({
        doc,
        contentHash: hash,
        embedding: toVectorLiteral(docVectors[index]),
        model
      }))
    );

    // Ask for extra rows: pinned records are ranked too and dropped below.
    return searchChunks(client, profileId, toVectorLiteral(queryVector), RETRIEVED_LIMIT * 3);
  });

  const byKey = new Map(pool.map((doc) => [documentKey(doc), doc]));

  return ranked
    .filter((row) => poolKeys.has(row.key))
    .map((row) => byKey.get(row.key)!)
    .slice(0, RETRIEVED_LIMIT);
}

export async function generateReviewDraft(
  session: AppSession,
  input: { cycleId: string; profileId: string }
): Promise<ReviewDraft & { retrieval: "embeddings" | "recent" }> {
  if (!hasReviewDraftEnv()) {
    throw new ReviewDraftError("The AI review helper is not set up. Set AI_PROVIDER in .env (see .env.example).", 503);
  }

  const context = await loadContext(session, input.cycleId, input.profileId);

  if (!context) {
    throw new ReviewDraftError("Database connection is not configured yet.", 503);
  }

  const { pinned: pinnedAll, pool } = partitionDocuments(context.docs, input.cycleId);
  const pinned = [
    ...pinnedAll.filter((doc) => doc.sourceTable === "goals").slice(0, PINNED_GOAL_LIMIT),
    ...pinnedAll.filter((doc) => doc.sourceTable !== "goals")
  ];
  const queryText = reviewQueryText({
    employeeName: context.employeeName,
    employeeTitle: context.employeeTitle,
    cycleLabel: context.cycleLabel,
    goalWindowLabel: context.goalWindowLabel,
    goalTitles: pinned
      .filter((doc) => doc.sourceTable === "goals")
      .map((doc) => doc.text.match(/^Goal "([^"]*)"/)?.[1] ?? "")
      .filter(Boolean)
  });

  let retrieved: SourceDocument[];
  let retrieval: "embeddings" | "recent" = "recent";

  if (hasEmbeddingEnv() && pool.length > 0) {
    try {
      retrieved = await rankWithEmbeddings(input.profileId, context, pool, queryText);
      retrieval = "embeddings";
    } catch (error) {
      // Embeddings are an improvement, not a requirement: fall back to recency.
      console.error(`[review-draft] retrieval failed, using recent records: ${String(error)}`);
      retrieved = mostRecent(pool, RETRIEVED_LIMIT);
    }
  } else {
    retrieved = mostRecent(pool, RETRIEVED_LIMIT);
  }

  const prompt = buildDraftPrompt({
    employeeName: context.employeeName,
    employeeTitle: context.employeeTitle,
    cycleLabel: context.cycleLabel,
    goalWindowLabel: context.goalWindowLabel,
    pinned,
    retrieved
  });

  const draft = await generateDraft(prompt.user, prompt.sources);

  await runWithClient(undefined, async (client) => {
    await withSystemRole(client, () =>
      insertAuditLog(client, {
        actorProfileId: session.userId,
        entityType: "review_draft",
        entityId: null,
        action: "generate_ai_review_draft",
        summary: `${session.profile.name} generated an AI draft of ${context.employeeName}'s review for ${context.cycleLabel}.`,
        metadata: {
          cycleId: input.cycleId,
          profileId: input.profileId,
          model: draftModelName(),
          retrieval,
          sourceCount: prompt.sources.length
        }
      })
    );
  });

  return { ...draft, retrieval };
}
