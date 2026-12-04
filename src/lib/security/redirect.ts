/**
 * Strict internal redirect sanitizer to prevent Open Redirect attacks.
 * Only allows relative paths starting with a single `/` (blocks `//evil.com`, `/\evil.com`, protocols, control chars).
 */
export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback: string,
  requiredPrefix?: string,
): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "https://internal.local");
    if (parsed.origin !== "https://internal.local") {
      return fallback;
    }
    const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (normalized === "/login" || normalized === "/admin/login") {
      return fallback;
    }
    if (requiredPrefix && !normalized.startsWith(requiredPrefix)) {
      return fallback;
    }
    return normalized;
  } catch {
    return fallback;
  }
}
