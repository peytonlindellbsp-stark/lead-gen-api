import { db } from "./db";
import type { PlaceResult } from "./places";
import { processCandidate } from "./candidateProcessor";

const PRICE_LEVEL_MAP: Record<string, "$" | "$$" | "$$$" | "$$$$"> = {
  PRICE_LEVEL_INEXPENSIVE: "$",
  PRICE_LEVEL_MODERATE: "$$",
  PRICE_LEVEL_EXPENSIVE: "$$$",
  PRICE_LEVEL_VERY_EXPENSIVE: "$$$$",
};

/**
 * Resolves a bare business name (no address) into a full PlaceResult via
 * Google's Text Search, biased toward the given region. This is what lets
 * "I have a list of names from a chamber-of-commerce directory" become
 * real, scoreable leads -- the association itself doesn't have an API,
 * but Places can usually find the actual listing from just the name +
 * region.
 */
async function resolveByName(name: string, region: string): Promise<PlaceResult | null> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) return null;

  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask":
        "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber," +
        "places.websiteUri,places.userRatingCount,places.rating,places.businessStatus,places.priceLevel",
    },
    body: JSON.stringify({ textQuery: `${name} ${region}`, pageSize: 1 }),
  });
  if (!res.ok) return null;

  const data = await res.json();
  const p = data.places?.[0];
  if (!p) return null;

  return {
    placeId: p.id,
    name: p.displayName?.text ?? name,
    address: p.formattedAddress,
    phone: p.nationalPhoneNumber,
    website: p.websiteUri,
    reviewCount: p.userRatingCount,
    rating: p.rating,
    businessStatus: p.businessStatus,
    priceLevel: PRICE_LEVEL_MAP[p.priceLevel] ?? undefined,
  };
}

export interface BulkImportResult {
  name: string;
  status: "added" | "skipped" | "duplicate" | "not_found";
  reason?: string;
}

export async function runBulkImport(
  names: string[],
  industry: string,
  region: string,
  sourceLabel = "bulk_import",
  referredByClient?: string
): Promise<BulkImportResult[]> {
  const run = await db.run.create({ data: { industry, region: `${region} (${sourceLabel})` } });
  const results: BulkImportResult[] = [];
  let found = 0;

  for (const rawName of names) {
    const name = rawName.trim();
    if (!name) continue;

    const place = await resolveByName(name, region);
    if (!place) {
      results.push({ name, status: "not_found" });
      continue;
    }

    const result = await processCandidate(place, industry, run.id, sourceLabel, { referredByClient });
    if (result.status === "added") found += 1;
    results.push({ name, status: result.status, reason: result.reason });

    await new Promise((r) => setTimeout(r, 250));
  }

  await db.run.update({
    where: { id: run.id },
    data: { status: "done", leadsFound: found, finishedAt: new Date() },
  });

  return results;
}
