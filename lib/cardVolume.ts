/**
 * Converts a modeled annual revenue figure into an estimated monthly card
 * volume, using how card-heavy each category typically runs. Then scores
 * "switching pain" -- how much a business is likely bleeding to fixed
 * per-transaction fees, which matters as much as raw volume (a gas
 * station feels a fixed fee far more than a plumbing company at the same
 * dollar volume).
 */

// % of revenue that typically runs on cards, by category. Rough estimates
// -- refine with real numbers as deals close (see lib/calibration.ts).
export const CATEGORY_CARD_SHARE: Record<string, number> = {
  restaurant: 0.90,
  gym: 0.95, // recurring billing skews almost entirely card
  retail: 0.85,
  auto_shop: 0.80,
  plumbing: 0.75, // higher-ticket, more likely to see checks/financing
  gas_station: 0.55, // fuel margins are thin even though volume is high
  liquor_store: 0.80,
  laundromat: 0.60, // still meaningfully cash-driven
  vape_shop: 0.85,
};

// Rough average ticket size by Google price level, USD. Tune per category
// over time -- a "$$$" restaurant ticket isn't the same as a "$$$" retailer.
export const PRICE_LEVEL_AVG_TICKET: Record<string, number> = {
  "$": 15,
  "$$": 30,
  "$$$": 60,
  "$$$$": 110,
};

const TYPICAL_FIXED_FEE_PER_TXN = 0.15; // industry-typical fixed cents-per-swipe component

export function estimateMonthlyCardVolume(
  estRevenueLow: number | null,
  estRevenueHigh: number | null,
  industry: string
): number | null {
  if (!estRevenueLow) return null;
  const avgRevenue = (estRevenueLow + (estRevenueHigh ?? estRevenueLow)) / 2;
  const cardShare = CATEGORY_CARD_SHARE[industry] ?? 0.8;
  return Math.round((avgRevenue * cardShare) / 12);
}

/**
 * 0-100 score: how much of this business's revenue is likely getting eaten
 * by fixed per-transaction fees. High-frequency/low-ticket businesses
 * score high (strong switching pitch); high-ticket/low-frequency score low.
 */
export function estimateFeePainScore(
  monthlyCardVolume: number | null,
  priceLevel: string | null
): number {
  if (!monthlyCardVolume || !priceLevel) return 0;

  const avgTicket = PRICE_LEVEL_AVG_TICKET[priceLevel] ?? 30;
  const monthlyTxns = monthlyCardVolume / avgTicket;
  const monthlyFixedFeeDrag = monthlyTxns * TYPICAL_FIXED_FEE_PER_TXN;
  const dragRatio = monthlyFixedFeeDrag / monthlyCardVolume; // % of volume lost to fixed fees

  // Normalize: ~0.5% drag ratio is low pain, ~2%+ is high pain
  const score = Math.min(100, Math.round((dragRatio / 0.02) * 100));
  return score;
}
