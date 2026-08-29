import { PlaceResult } from "./places";

/**
 * Category revenue baselines (rough, from public industry-average sources
 * like IBISWorld summaries / SBA stats). Update these as you learn better
 * numbers -- they're only used to break ties between candidates, not as a
 * hard cutoff.
 */
export const CATEGORY_REVENUE_FLOOR: Record<string, number> = {
  restaurant: 700_000,
  gas_station: 3_000_000, // fuel volume inflates revenue vs margin
  gym: 250_000,
  retail: 350_000,
  auto_shop: 500_000,
  vape_shop: 300_000,
  liquor_store: 900_000,
  laundromat: 200_000,
};

export interface ProxyScore {
  score: number; // 0-100, cheap composite
  passesGate: boolean; // worth spending a paid revenue lookup on?
  reasons: string[];
}

/**
 * Cheap, free-data-only pre-filter. Run this on every candidate. Only
 * candidates that pass the gate get a paid Data Axle / D&B lookup in
 * revenueEstimate.ts -- keeps per-lead cost down when scope is wide open.
 */
export function scoreProxy(place: PlaceResult, industry: string): ProxyScore {
  const reasons: string[] = [];
  let score = 0;

  const reviews = place.reviewCount ?? 0;
  if (reviews >= 400) { score += 35; reasons.push(`${reviews} reviews (high)`); }
  else if (reviews >= 150) { score += 20; reasons.push(`${reviews} reviews (moderate)`); }
  else if (reviews >= 50) { score += 8; reasons.push(`${reviews} reviews (low)`); }
  else { reasons.push(`${reviews} reviews (too few to judge)`); }

  if (place.rating && place.rating >= 4.0) { score += 10; }

  const floor = CATEGORY_REVENUE_FLOOR[industry];
  if (floor && floor >= 700_000) { score += 20; reasons.push(`${industry} category baseline is high-volume`); }
  else if (floor) { score += 10; }

  const passesGate = score >= 35; // tune this threshold against your budget

  return { score, passesGate, reasons };
}
