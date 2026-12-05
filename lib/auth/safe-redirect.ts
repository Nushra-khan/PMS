/**
 * Only allow redirects to paths on this site. Browsers read "/\evil.com" as
 * "//evil.com", so backslashes and control characters are refused too, and the
 * result must still resolve to this origin.
 */
export function safeNextPath(value: string | null, origin = "http://localhost") {
  const fallback = "/dashboard";

  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f]/.test(value)) {
    return fallback;
  }

  try {
    return new URL(value, origin).origin === new URL(origin).origin ? value : fallback;
  } catch {
    return fallback;
  }
}
