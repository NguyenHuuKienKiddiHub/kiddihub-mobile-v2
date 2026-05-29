/**
 * Strips JSON-encoding artifacts from backend avatar strings.
 * Ported verbatim-in-spirit from the legacy src/utils/avatarUtils.ts.
 */
export function cleanAvatarUrl(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  let value = raw.trim();
  try {
    // Some backend rows store the URL as a JSON-encoded string.
    const parsed = JSON.parse(value);
    if (typeof parsed === 'string') value = parsed;
  } catch {
    // not JSON — use as-is
  }
  return value.replace(/^"+|"+$/g, '') || undefined;
}
