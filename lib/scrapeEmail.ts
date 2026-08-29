import * as cheerio from "cheerio";

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const CANDIDATE_PATHS = ["", "/contact", "/contact-us", "/about", "/about-us"];
const IGNORE_DOMAINS = ["sentry.io", "wixpress.com", "example.com", "godaddy.com"];

async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LeadGenBot/1.0)" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

function extractEmails(html: string): string[] {
  const $ = cheerio.load(html);

  // mailto: links first -- highest confidence
  const mailtoEmails = $("a[href^='mailto:']")
    .map((_, el) => $(el).attr("href")?.replace("mailto:", "").split("?")[0])
    .get()
    .filter(Boolean) as string[];

  const bodyText = $("body").text();
  const bodyEmails = bodyText.match(EMAIL_REGEX) ?? [];

  const all = [...mailtoEmails, ...bodyEmails].filter(
    (e) => !IGNORE_DOMAINS.some((d) => e.toLowerCase().includes(d))
  );

  return Array.from(new Set(all));
}

/**
 * Tries the homepage + a few common contact-page paths and returns the
 * first plausible email found. Returns null if nothing turns up (caller
 * should fall back to a paid email-finder API).
 */
export async function scrapeEmailFromWebsite(websiteUrl: string): Promise<string | null> {
  let base: URL;
  try {
    base = new URL(websiteUrl);
  } catch {
    return null;
  }

  for (const path of CANDIDATE_PATHS) {
    const html = await fetchHtml(new URL(path, base).toString());
    if (!html) continue;
    const emails = extractEmails(html);
    if (emails.length > 0) return emails[0];
  }

  return null;
}
