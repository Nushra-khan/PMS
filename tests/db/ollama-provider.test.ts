/**
 * The local Ollama provider, against a fake Ollama server. No database or
 * network is needed; it lives with the tsx-run tests for the @/ imports.
 */
process.env.AI_PROVIDER = "ollama";

import assert from "node:assert/strict";
import { after, test } from "node:test";

const realFetch = globalThis.fetch;
const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
let mode: "ok" | "down" | "missing-model" = "ok";

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const body = JSON.parse(String(init?.body ?? "{}"));
  calls.push({ url, body });

  if (mode === "down") {
    throw new TypeError("fetch failed");
  }

  if (mode === "missing-model") {
    return Response.json({ error: `model "${body.model}" not found` }, { status: 404 });
  }

  if (url.endsWith("/api/embed")) {
    return Response.json({ embeddings: (body.input as string[]).map(() => new Array(768).fill(0.5)) });
  }

  return Response.json({
    done_reason: "stop",
    message: {
      role: "assistant",
      content: JSON.stringify({ draft: "Did well [S1].", suggested_rating: "above_expectations", cited_refs: ["S1"] })
    }
  });
}) as typeof fetch;

after(() => {
  globalThis.fetch = realFetch;
});

test("Ollama turns the helper on without any key", async () => {
  const { hasReviewDraftEnv } = await import("@/lib/env");
  const { draftModelName, embeddingModelName } = await import("@/lib/rag/ai");
  assert.equal(hasReviewDraftEnv(), true);
  assert.equal(draftModelName(), "ollama:llama3.2");
  assert.equal(embeddingModelName(), "ollama:nomic-embed-text");
});

test("embeddings use nomic's task prefixes and the local server", async () => {
  mode = "ok";
  calls.length = 0;
  const { embedTexts } = await import("@/lib/rag/ai");
  const vectors = await embedTexts(["a goal"], "document");
  await embedTexts(["the query"], "query");

  assert.equal(vectors[0].length, 768);
  assert.equal(calls[0].url, "http://localhost:11434/api/embed");
  assert.deepEqual(calls[0].body.input, ["search_document: a goal"]);
  assert.deepEqual(calls[1].body.input, ["search_query: the query"]);
});

test("drafts come back parsed, with a JSON schema sent to the model", async () => {
  mode = "ok";
  calls.length = 0;
  const { generateDraft } = await import("@/lib/rag/ai");
  const draft = await generateDraft("records", [
    { ref: "S1", label: "Goal", sourceTable: "goals", sourceId: "g1", occurredAt: "2026-01-01T00:00:00.000Z" }
  ]);

  assert.equal(draft.plainDraft, "Did well.");
  assert.equal(draft.suggestedRating, "above_expectations");
  assert.equal(calls[0].body.stream, false);
  assert.equal((calls[0].body.format as { type: string }).type, "object");
});

test("clear messages when Ollama is not running or a model is missing", async () => {
  const { embedTexts, generateDraft } = await import("@/lib/rag/ai");

  mode = "down";
  await assert.rejects(embedTexts(["x"], "query"), /Is the Ollama app running\?/);

  mode = "missing-model";
  await assert.rejects(generateDraft("x", []), /ollama pull llama3\.2/);
});
