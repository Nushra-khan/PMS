import { env } from "@/lib/env";
import {
  DRAFT_SYSTEM_PROMPT,
  parseDraftResponse,
  RATING_VALUES,
  type DraftSource,
  type ReviewDraft
} from "@/lib/rag/prompt";
import { EMBEDDING_DIMENSIONS } from "@/lib/rag/vectors";

/**
 * Ollama runs open models on this machine (ollama.com), so drafts cost
 * nothing and employee records never leave it. Start the Ollama app, then
 * `ollama pull llama3.2` and `ollama pull nomic-embed-text` once.
 */
async function callOllama<T>(path: string, body: unknown, timeoutMs: number): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${env.ollamaUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error("Ollama took too long to answer. Try again, or use a smaller model.");
    }

    throw new Error(`Could not reach Ollama at ${env.ollamaUrl}. Is the Ollama app running?`);
  }

  const json = (await response.json().catch(() => ({}))) as T & { error?: string };

  if (!response.ok) {
    const model = (body as { model?: string }).model;

    if (response.status === 404 && model) {
      throw new Error(`Ollama doesn't have the model "${model}" yet. Run: ollama pull ${model}`);
    }

    throw new Error(`Ollama request failed (${response.status}): ${json.error ?? "no detail"}`);
  }

  return json;
}

/** nomic-embed-text expects these task prefixes; other models ignore them. */
function withTaskPrefix(text: string, kind: "document" | "query") {
  return env.ollamaEmbeddingModel.startsWith("nomic-embed")
    ? `${kind === "document" ? "search_document" : "search_query"}: ${text}`
    : text;
}

export async function embedWithOllama(texts: string[], kind: "document" | "query") {
  const vectors: number[][] = [];
  const batchSize = 32;

  for (let start = 0; start < texts.length; start += batchSize) {
    const batch = texts.slice(start, start + batchSize);
    const result = await callOllama<{ embeddings?: number[][] }>(
      "/api/embed",
      { model: env.ollamaEmbeddingModel, input: batch.map((text) => withTaskPrefix(text, kind)) },
      120_000
    );

    if (!result.embeddings || result.embeddings.length !== batch.length) {
      throw new Error("Ollama returned the wrong number of embeddings.");
    }

    for (const vector of result.embeddings) {
      if (vector.length !== EMBEDDING_DIMENSIONS) {
        throw new Error(
          `${env.ollamaEmbeddingModel} makes ${vector.length}-dimension embeddings; the database expects ${EMBEDDING_DIMENSIONS}. Use nomic-embed-text.`
        );
      }

      vectors.push(vector);
    }
  }

  return vectors;
}

const DRAFT_JSON_SCHEMA = {
  type: "object",
  properties: {
    draft: { type: "string" },
    suggested_rating: { type: "string", enum: [...RATING_VALUES] },
    cited_refs: { type: "array", items: { type: "string" } }
  },
  required: ["draft", "suggested_rating", "cited_refs"]
};

export async function generateDraftWithOllama(
  userMessage: string,
  sources: DraftSource[]
): Promise<ReviewDraft> {
  const result = await callOllama<{ message?: { content?: string }; done_reason?: string }>(
    "/api/chat",
    {
      model: env.ollamaModel,
      stream: false,
      format: DRAFT_JSON_SCHEMA,
      options: { temperature: 0.3, num_ctx: 8192 },
      messages: [
        { role: "system", content: DRAFT_SYSTEM_PROMPT },
        { role: "user", content: userMessage }
      ]
    },
    // Small local models on a laptop CPU can take a minute or two.
    240_000
  );

  if (result.done_reason === "length") {
    throw new Error("The AI draft was cut off. Please try again.");
  }

  return parseDraftResponse(result.message?.content ?? "", sources);
}
