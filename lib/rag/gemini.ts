import { env } from "@/lib/env";
import {
  DRAFT_SYSTEM_PROMPT,
  parseDraftResponse,
  RATING_VALUES,
  type DraftSource,
  type ReviewDraft
} from "@/lib/rag/prompt";
import { EMBEDDING_DIMENSIONS } from "@/lib/rag/vectors";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const EMBED_BATCH_SIZE = 50;

type GeminiError = { error?: { message?: string; status?: string } };

async function callGemini<T>(path: string, body: unknown): Promise<T> {
  if (!env.geminiApiKey) {
    throw new Error("GEMINI_API_KEY is not set.");
  }

  const response = await fetch(`${API_BASE}/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // Sent as a header, never in the URL, so it does not end up in logs.
      "x-goog-api-key": env.geminiApiKey
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000)
  });
  const json = (await response.json().catch(() => ({}))) as T & GeminiError;

  if (!response.ok) {
    const reason = response.status === 429 ? "free-tier rate limit reached, try again in a minute" : json.error?.message;
    throw new Error(`Gemini request failed (${response.status}): ${reason ?? "no detail"}`);
  }

  return json;
}

/**
 * Embeds texts with Gemini. RETRIEVAL_DOCUMENT is for stored records,
 * RETRIEVAL_QUERY for the search text; the model tunes each side differently.
 */
export async function embedWithGemini(texts: string[], kind: "document" | "query") {
  const model = `models/${env.geminiEmbeddingModel}`;
  const taskType = kind === "document" ? "RETRIEVAL_DOCUMENT" : "RETRIEVAL_QUERY";
  const vectors: number[][] = [];

  for (let start = 0; start < texts.length; start += EMBED_BATCH_SIZE) {
    const batch = texts.slice(start, start + EMBED_BATCH_SIZE);
    const result = await callGemini<{ embeddings?: Array<{ values: number[] }> }>(
      `${model}:batchEmbedContents`,
      {
        requests: batch.map((text) => ({
          model,
          content: { parts: [{ text }] },
          taskType,
          outputDimensionality: EMBEDDING_DIMENSIONS
        }))
      }
    );

    if (!result.embeddings || result.embeddings.length !== batch.length) {
      throw new Error("Gemini returned the wrong number of embeddings.");
    }

    for (const { values } of result.embeddings) {
      if (values.length !== EMBEDDING_DIMENSIONS) {
        throw new Error(`Expected ${EMBEDDING_DIMENSIONS}-dimension embeddings from ${env.geminiEmbeddingModel}.`);
      }

      vectors.push(values);
    }
  }

  return vectors;
}

/** Gemini's structured-output schema (an OpenAPI subset). */
const DRAFT_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    draft: { type: "STRING", description: "The review text, with [S#] citations." },
    suggested_rating: { type: "STRING", enum: [...RATING_VALUES] },
    cited_refs: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "Every reference cited in the draft, like S1."
    }
  },
  required: ["draft", "suggested_rating", "cited_refs"],
  propertyOrdering: ["draft", "suggested_rating", "cited_refs"]
};

type GenerateResponse = {
  candidates?: Array<{
    finishReason?: string;
    content?: { parts?: Array<{ text?: string }> };
  }>;
  promptFeedback?: { blockReason?: string };
};

/** Asks Gemini for a review draft grounded in the given records. */
export async function generateDraftWithGemini(
  userMessage: string,
  sources: DraftSource[]
): Promise<ReviewDraft> {
  const result = await callGemini<GenerateResponse>(`models/${env.geminiModel}:generateContent`, {
    systemInstruction: { parts: [{ text: DRAFT_SYSTEM_PROMPT }] },
    contents: [{ role: "user", parts: [{ text: userMessage }] }],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 4096,
      responseMimeType: "application/json",
      responseSchema: DRAFT_RESPONSE_SCHEMA
    }
  });

  const candidate = result.candidates?.[0];

  if (result.promptFeedback?.blockReason || candidate?.finishReason === "SAFETY") {
    throw new Error("The AI declined to draft this review. Please write it manually.");
  }

  if (candidate?.finishReason === "MAX_TOKENS") {
    throw new Error("The AI draft was cut off. Please try again.");
  }

  const text = candidate?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  return parseDraftResponse(text, sources);
}
