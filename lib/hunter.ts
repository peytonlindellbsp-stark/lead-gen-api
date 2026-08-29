/**
 * Fallback email finder using Hunter.io's Domain Search endpoint.
 * Only called when site-scraping (lib/scrapeEmail.ts) comes up empty --
 * it costs API credits, scraping doesn't.
 */
export async function findEmailViaHunter(domain: string): Promise<string | null> {
  const apiKey = process.env.HUNTER_API_KEY;
  if (!apiKey) return null;

  const cleanDomain = domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "");

  const res = await fetch(
    `https://api.hunter.io/v2/domain-search?domain=${cleanDomain}&api_key=${apiKey}&limit=3`
  );
  if (!res.ok) return null;

  const data = await res.json();
  // Prefer a generic/role email (info@, contact@) over a named person's
  // email for cold B2B outreach.
  const emails: any[] = data?.data?.emails ?? [];
  const generic = emails.find((e) =>
    ["info", "contact", "sales", "hello", "office"].includes(e.value?.split("@")[0])
  );
  return (generic ?? emails[0])?.value ?? null;
}
