import type { PlaceResult } from "./places";

/**
 * Yelp Fusion Business Search as a second sourcing engine. Google Places
 * and Yelp don't have identical coverage -- running both and deduping by
 * name+address catches independents that only show up strongly on one.
 * https://docs.developer.yelp.com/reference/v3_business_search
 */
export async function searchYelp(
  term: string,
  location: string
): Promise<PlaceResult[]> {
  const apiKey = process.env.YELP_API_KEY;
  if (!apiKey) return []; // optional source -- silently skip if not configured

  const params = new URLSearchParams({ term, location, limit: "50" });
  const res = await fetch(`https://api.yelp.com/v3/businesses/search?${params}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  if (!res.ok) return [];

  const data = await res.json();
  const priceLevelMap: Record<string, PlaceResult["priceLevel"]> = {
    "$": "$", "$$": "$$", "$$$": "$$$", "$$$$": "$$$$",
  };

  return (data.businesses ?? [])
    .filter((b: any) => !b.is_closed)
    .map((b: any) => ({
      placeId: `yelp_${b.id}`, // prefixed so it can't collide with a Google placeId
      name: b.name,
      address: b.location?.display_address?.join(", "),
      phone: b.display_phone,
      website: b.url, // Yelp doesn't expose the business's own site directly; their page is the fallback link
      reviewCount: b.review_count,
      rating: b.rating,
      priceLevel: priceLevelMap[b.price ?? ""] ?? undefined,
    }));
}

/**
 * Merges Google Places + Yelp results, deduping on normalized name+address
 * so the same business found by both sources doesn't get processed twice.
 */
export function mergeSources(googleResults: PlaceResult[], yelpResults: PlaceResult[]): PlaceResult[] {
  const seen = new Set(
    googleResults.map((p) => `${p.name.toLowerCase()}|${(p.address ?? "").toLowerCase().slice(0, 15)}`)
  );

  const uniqueYelp = yelpResults.filter((p) => {
    const key = `${p.name.toLowerCase()}|${(p.address ?? "").toLowerCase().slice(0, 15)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return [...googleResults, ...uniqueYelp];
}
