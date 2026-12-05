function parsePort(value: string | undefined) {
  const port = Number(value);
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : 0;
}

export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabasePublishableKey:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  cronSecret: process.env.CRON_SECRET ?? "",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  emailFrom:
    process.env.EMAIL_FROM ??
    process.env.SMTP_FROM_EMAIL ??
    "no-reply@pms.local",
  smtpHost: process.env.SMTP_HOST ?? "",
  smtpPort: parsePort(process.env.SMTP_PORT),
  smtpUser: process.env.SMTP_USER ?? "",
  smtpPass: process.env.SMTP_PASS ?? "",
  smtpFromEmail: process.env.SMTP_FROM_EMAIL ?? "",
  smtpFromName: process.env.SMTP_FROM_NAME ?? "PMS",
  smtpSecure: process.env.SMTP_SECURE === "true",
  emailBatchSize: Number(process.env.EMAIL_BATCH_SIZE ?? 25),
  // AI review helper. Server-only: never prefix these with NEXT_PUBLIC_.
  // "ollama" runs models on this machine for free; "gemini" uses Google's API.
  aiProvider: (process.env.AI_PROVIDER ?? (process.env.GEMINI_API_KEY ? "gemini" : "")).toLowerCase(),
  ollamaUrl: (process.env.OLLAMA_URL ?? "http://localhost:11434").replace(/\/+$/, ""),
  ollamaModel: process.env.OLLAMA_MODEL ?? "llama3.2",
  ollamaEmbeddingModel: process.env.OLLAMA_EMBEDDING_MODEL ?? "nomic-embed-text",
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-3.6-flash",
  geminiEmbeddingModel: process.env.GEMINI_EMBEDDING_MODEL ?? "gemini-embedding-001"
};

export function hasSupabaseEnv() {
  return Boolean(env.supabaseUrl && env.supabasePublishableKey);
}

/**
 * The review helper is on when AI_PROVIDER is "ollama", or "gemini" with a
 * key. Both providers also do the embeddings.
 */
export function hasReviewDraftEnv() {
  return env.aiProvider === "ollama" || (env.aiProvider === "gemini" && Boolean(env.geminiApiKey));
}

export function hasEmbeddingEnv() {
  return hasReviewDraftEnv();
}
