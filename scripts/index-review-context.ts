/**
 * Embeds every goal, goal update, feedback and review record for the AI
 * review helper, and removes embeddings whose record was deleted. Drafts
 * also embed new records on demand, so this is only needed once after the
 * migration, or to catch up in bulk.
 *
 *   npm run rag:index
 *
 * Reads DATABASE_URL and the AI settings (AI_PROVIDER etc.) from .env or .env.local.
 */
import { runAsSystem } from "@/lib/db/helpers";
import { getDbPool } from "@/lib/db/pool";
import {
  deleteOrphanChunks,
  getStoredChunkHashes,
  loadReviewSourceDocuments,
  upsertChunks
} from "@/lib/db/review-context";
import { env, hasEmbeddingEnv } from "@/lib/env";
import { contentHash, documentKey } from "@/lib/rag/documents";
import { embeddingModelName, embedTexts, toVectorLiteral } from "@/lib/rag/ai";

async function main() {
  if (!env.databaseUrl) {
    throw new Error("DATABASE_URL is missing from .env");
  }

  if (!hasEmbeddingEnv()) {
    throw new Error("Set AI_PROVIDER=ollama (or gemini with GEMINI_API_KEY) in .env");
  }

  const profiles = await runAsSystem([], async (client) => {
    const result = await client.query<{ id: string; full_name: string }>(
      "select id, full_name from public.profiles where is_active order by full_name"
    );
    return result.rows;
  });

  let embedded = 0;

  for (const profile of profiles) {
    const { docs, stored } = await runAsSystem(
      { docs: [], stored: new Map<string, string>() },
      async (client) => ({
        docs: await loadReviewSourceDocuments(client, profile.id),
        stored: await getStoredChunkHashes(client, profile.id)
      })
    );
    const stale = docs
      .map((doc) => ({ doc, hash: contentHash(embeddingModelName(), doc.text) }))
      .filter(({ doc, hash }) => stored.get(documentKey(doc)) !== hash);

    if (stale.length === 0) {
      continue;
    }

    const vectors = await embedTexts(stale.map(({ doc }) => doc.text), "document");

    await runAsSystem(undefined, (client) =>
      upsertChunks(
        client,
        stale.map(({ doc, hash }, index) => ({
          doc,
          contentHash: hash,
          embedding: toVectorLiteral(vectors[index]),
          model: embeddingModelName()
        }))
      )
    );

    embedded += stale.length;
    console.log(`${profile.full_name}: embedded ${stale.length} of ${docs.length} records`);
  }

  const removed = await runAsSystem(0, deleteOrphanChunks);
  console.log(`Done. Embedded ${embedded} records, removed ${removed} stale embeddings.`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => getDbPool()?.end());
