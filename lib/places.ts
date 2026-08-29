/**
 * Thin wrapper around the Places API (New) textSearch endpoint.
 * Docs: https://developers.google.com/maps/documentation/places/web-service/text-search
 */

export interface PlaceResult {
  placeId: string;
  name: string;
  address?: string;
  phone?: string;
  website?: string;
  reviewCount?: number;
  rating?: number;
  businessStatus?: string;
  priceLevel?: "$" | "$$" | "$$$" | "$$$$";
}

const PRICE_LEVEL_MAP: Record<string, "$" | "$$" | "$$$" | "$$$$"> = {
  PRICE_LEVEL_INEXPENSIVE: "$",
  PRICE_LEVEL_MODERATE: "$$",
  PRICE_LEVEL_EXPENSIVE: "$$$",
  PRICE_LEVEL_VERY_EXPENSIVE: "$$$$",
};

export async function searchPlaces(
  query: string,
  opts: { pageToken?: string } = {}
): Promise<{ results: PlaceResult[]; nextPageToken?: string }> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) throw new Error("GOOGLE_PLACES_API_KEY not set");

  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask":
        "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber," +
        "places.websiteUri,places.userRatingCount,places.rating,places.businessStatus," +
        "places.priceLevel,nextPageToken",
    },
    body: JSON.stringify({
      textQuery: query,
      pageToken: opts.pageToken,
      pageSize: 20,
    }),
  });

  if (!res.ok) {
    throw new Error(`Places API error ${res.status}: ${await res.text()}`);
  }

  const data = await res.json();
  const results: PlaceResult[] = (data.places ?? []).map((p: any) => ({
    placeId: p.id,
    name: p.displayName?.text,
    address: p.formattedAddress,
    phone: p.nationalPhoneNumber,
    website: p.websiteUri,
    reviewCount: p.userRatingCount,
    rating: p.rating,
    businessStatus: p.businessStatus,
    priceLevel: PRICE_LEVEL_MAP[p.priceLevel] ?? undefined,
  }));

  return { results, nextPageToken: data.nextPageToken };
}

/**
 * Optional hand-tuned templates for categories you've learned respond well
 * to specific phrasing (e.g. "independent gas station convenience store").
 * Anything not in this map falls back to a generic "{industry} in {region},
 * independently owned" query -- scope is intentionally open now; scoreProxy()
 * + classifyLead() (see proxyScore.ts / agent.ts) are what actually decide
 * if a candidate is worth keeping, not this template list.
 */
export const INDUSTRY_QUERY_TEMPLATES: Record<string, string[]> = {
  plumbing: ["independently owned plumbing company in {region}", "local plumber in {region}"],
  restaurant: [
    "independent full-service restaurant with bar in {region}",
    "locally owned restaurant in {region}",
  ],
  gas_station: ["independent gas station convenience store in {region}"],
  gym: ["boutique fitness studio in {region}", "CrossFit gym in {region}"],
};

export function buildQueries(industry: string, region: string): string[] {
  const templates = INDUSTRY_QUERY_TEMPLATES[industry] ?? [
    `independently owned ${industry.replace(/_/g, " ")} in {region}`,
  ];
  return templates.map((t) => t.replace("{region}", region));
}
