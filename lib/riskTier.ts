/**
 * Maps a business category to a rough processor risk tier and our
 * resulting profit split (per the 50-80% range Jace gave us). These are
 * placeholder estimates -- replace with Pinnacle's actual tier breakdown
 * once confirmed. Nothing here is a prohibited-category list; it's just
 * "how the deal splits," which is a different question from "can this
 * business even be underwritten at all."
 */
export type RiskTier = "low" | "medium" | "high";

export const CATEGORY_RISK_TIER: Record<string, RiskTier> = {
  plumbing: "low",
  restaurant: "low",
  retail: "low",
  gym: "low",
  auto_shop: "low",
  gas_station: "medium",
  liquor_store: "medium",
  laundromat: "low",
  vape_shop: "high",
};

// Rough keep-% midpoint per tier, within the 50-80% range. Tune against
// Pinnacle's real numbers once confirmed.
export const TIER_KEEP_PCT: Record<RiskTier, number> = {
  low: 80,
  medium: 65,
  high: 50,
};

export function getRiskTier(industry: string): RiskTier {
  return CATEGORY_RISK_TIER[industry] ?? "medium"; // unknown categories default to medium, not a free pass to "low"
}

export function getKeepPct(tier: RiskTier): number {
  return TIER_KEEP_PCT[tier];
}

/**
 * Decides which pricing angle to lead with in outreach: dual pricing
 * (surcharge model) suits high-frequency/low-ticket businesses since it
 * can near-zero their fee pain; fixed rate suits businesses where
 * surcharging customers could hurt the relationship (professional
 * services, high-ticket, appointment-based).
 */
const CUSTOMER_FACING_LOW_FREQUENCY = ["plumbing", "auto_shop"];

export function getPricingAngle(industry: string, feePainScore: number): "dual" | "fixed" {
  if (CUSTOMER_FACING_LOW_FREQUENCY.includes(industry)) return "fixed";
  return feePainScore >= 50 ? "dual" : "fixed";
}
