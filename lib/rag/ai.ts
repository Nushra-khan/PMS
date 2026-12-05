/**
 * Picks the AI provider for the review helper from AI_PROVIDER in .env:
 * "ollama" (free, runs locally) or "gemini" (Google's API).
 */
import { env } from "@/lib/env";
import { embedWithGemini, generateDraftWithGemini } from "@/lib/rag/gemini";
import { embedWithOllama, generateDraftWithOllama } from "@/lib/rag/ollama";
import type { DraftSource, ReviewDraft } from "@/lib/rag/prompt";

export { toVectorLiteral } from "@/lib/rag/vectors";

const isOllama = () => env.aiProvider === "ollama";

export function embeddingModelName() {
  return isOllama() ? `ollama:${env.ollamaEmbeddingModel}` : env.geminiEmbeddingModel;
}

export function draftModelName() {
  return isOllama() ? `ollama:${env.ollamaModel}` : env.geminiModel;
}

export function embedTexts(texts: string[], kind: "document" | "query") {
  return isOllama() ? embedWithOllama(texts, kind) : embedWithGemini(texts, kind);
}

export function generateDraft(userMessage: string, sources: DraftSource[]): Promise<ReviewDraft> {
  return isOllama()
    ? generateDraftWithOllama(userMessage, sources)
    : generateDraftWithGemini(userMessage, sources);
}
