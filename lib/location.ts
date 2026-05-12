// Extract the country from a LinkedIn location string.
// LinkedIn formats: "City, State, Country" | "City, Country" | "Country"
export function extractCountry(location: string | null | undefined): string | null {
  if (!location) return null;
  const parts = location.split(',').map(p => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  const last = parts[parts.length - 1];
  // Skip ambiguous 2-char US state codes (e.g. "San Francisco, CA")
  if (parts.length === 2 && /^[A-Z]{2}$/.test(last)) return null;
  // Skip generic metro/area strings that aren't country names
  if (/\b(area|region|metro|greater|remote|worldwide|global)\b/i.test(last)) return null;
  return last;
}
