import Anthropic from "@anthropic-ai/sdk";
import { db } from "./db";
import type { PlaceResult } from "./places";
import { isLikelyChain } from "./chainFilter";
import { scrapeEmailFromWebsite } from "./scrapeEmail";
import { findEmailViaHunter } from "./hunter";
import { scoreProxy } from "./proxyScore";
import { lookupRevenueEstimate } from "./revenueEstimate";
import { estimateMonthlyCardVolume, estimateFeePainScore } from "./cardVolume";
import { getRiskTier, getKeepPct, getPricingAngle } from "./riskTier";
import { lookupOwner, resolveAndLinkOwner } from "./ownerResolution";
import { isSuppressed } from "./suppression";
import { draftColdOpenEmail } from "./emailDraft";
import { scanReviewsForPaymentSignals, fetchRecentReviewTexts } from "./reviewSignals";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MONTHLY_CARD_VOLUME_FLOOR = 10_000;

async function classifyLead(
  place: PlaceResult,
  industry: string,
  proxyReasons: string[],
  revenue: { estRevenueLow: number | null; estRevenueHigh: number | null } | null
): Promise<{ isChain: boolean; priority: "H" | "M" | "L"; reason: string }> {
  const revenueLine = revenue?.estRevenueLow
    ? `Modeled annual revenue estimate: $${revenue.estRevenueLow.toLocaleString()}–$${(revenue.estRevenueHigh ?? revenue.estRevenueLow).toLocaleString()}`
    : "No revenue estimate available (relying on proxy signals only)";

  const prompt = `You're screening a business as a cold-outreach lead for a credit
card processing pitch. Category isn't restricted to a fixed list -- any
non-chain (independent, or small owner-operated group, not a national/major
regional franchise) business with genuinely high card-transaction volume is
a good lead.

Business: ${place.name}
Category: ${industry}
Address: ${place.address ?? "unknown"}
Google review count: ${place.reviewCount ?? "unknown"}
Rating: ${place.rating ?? "unknown"}
Free-signal notes: ${proxyReasons.join("; ")}
${revenueLine}

Criteria for priority:
- HIGH: clearly independent, strong volume signals (reviews AND/OR modeled
  revenue), category genuinely does high card volume
- MEDIUM: independent, decent signals, but not a standout
- LOW: borderline independent, weak volume signals, or might be a regional
  chain/franchise -- flag for human review rather than auto-reject

Respond ONLY as JSON: {"isChain": bool, "priority": "H"|"M"|"L", "reason": "one short sentence"}`;

  const res = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 200,
    messages: [{ role: "user", content: prompt }],
  });

  const text = res.content.find((b) => b.type === "text")?.text ?? "{}";
  try {
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    return { isChain: false, priority: "L", reason: "classification failed, default low" };
  }
}

export interface ProcessResult {
  status: "added" | "skipped" | "duplicate";
  reason?: string;
  leadId?: string;
}

/**
 * Runs one candidate business through the full pipeline: chain filter,
 * proxy gate, revenue estimate, qualifying floor, risk tier, timing
 * signal, owner resolution, email enrichment, suppression check, and
 * draft generation. Shared by search runs, bulk import, and referral
 * intake so every entry point gets identical scoring.
 */
export async function processCandidate(
  place: PlaceResult,
  industry: string,
  runId: string | null,
  source: string,
  extra: { referredByClient?: string } = {}
): Promise<ProcessResult> {
  if (place.placeId) {
    const existing = await db.lead.findUnique({ where: { placeId: place.placeId } });
    if (existing) return { status: "duplicate" };
  }

  if (await isLikelyChain(place.name)) {
    return { status: "skipped", reason: "chain heuristic" };
  }

  const proxy = scoreProxy(place, industry);
  if (!proxy.passesGate) {
    return { status: "skipped", reason: `proxy score ${proxy.score} below gate` };
  }

  const revenue = place.address ? await lookupRevenueEstimate(place.name, place.address) : null;

  const { isChain, priority, reason } = await classifyLead(place, industry, proxy.reasons, revenue);
  if (isChain) return { status: "skipped", reason: `agent flagged chain: ${reason}` };

  let email: string | null = null;
  let emailSource: string | null = null;
  if (place.website) {
    email = await scrapeEmailFromWebsite(place.website);
    emailSource = email ? "site_scrape" : null;
    if (!email) {
      email = await findEmailViaHunter(place.website);
      emailSource = email ? "hunter" : null;
    }
  }

  if (email && (await isSuppressed(email))) {
    return { status: "skipped", reason: "suppressed" };
  }

  const estCardVolume = estimateMonthlyCardVolume(
    revenue?.estRevenueLow ?? null,
    revenue?.estRevenueHigh ?? null,
    industry
  );
  const feePainScore = estimateFeePainScore(estCardVolume, place.priceLevel ?? null);

  if (estCardVolume !== null && estCardVolume < MONTHLY_CARD_VOLUME_FLOOR) {
    return { status: "skipped", reason: `est. card volume $${estCardVolume}/mo below floor` };
  }

  const riskTier = getRiskTier(industry);
  const keepPct = getKeepPct(riskTier);
  const pricingAngle = getPricingAngle(industry, feePainScore);

  const reviewTexts = place.placeId ? await fetchRecentReviewTexts(place.placeId) : [];
  const paymentComplaintSignal = scanReviewsForPaymentSignals(reviewTexts);
  const boostedPriority = paymentComplaintSignal && priority === "M" ? "H" : priority;

  const lead = await db.lead.create({
    data: {
      businessName: place.name,
      phone: place.phone,
      address: place.address,
      businessType: industry,
      website: place.website,
      email,
      emailSource,
      reviewCount: place.reviewCount,
      priceLevel: place.priceLevel ?? null,
      estRevenueLow: revenue?.estRevenueLow ?? null,
      estRevenueHigh: revenue?.estRevenueHigh ?? null,
      estCardVolume,
      feePainScore,
      paymentComplaintSignal,
      riskTier,
      keepPct,
      pricingAngle,
      priority: boostedPriority,
      source,
      placeId: place.placeId || undefined,
      runId: runId ?? undefined,
      referredByClient: extra.referredByClient,
    },
  });

  let whaleNote: string | undefined;
  if (boostedPriority !== "L" && place.address) {
    const state = place.address.match(/,\s*([A-Z]{2})\s+\d{5}/)?.[1];
    if (state) {
      const ownerResult = await lookupOwner(place.name, state);
      if (ownerResult?.ownerName) {
        const owner = await resolveAndLinkOwner(lead.id, ownerResult.ownerName, ownerResult.registeredAddress);
        if (owner.portfolioSize > 1) whaleNote = `WHALE ALERT: ${ownerResult.ownerName} linked to ${owner.portfolioSize} locations`;
      }
    }
  }

  if (email) await draftColdOpenEmail(lead);

  return {
    status: "added",
    leadId: lead.id,
    reason: `[${boostedPriority}, ${riskTier} risk, ~$${estCardVolume ?? "?"}/mo${paymentComplaintSignal ? ", PAYMENT PAIN SIGNAL" : ""}]${whaleNote ? " " + whaleNote : ""}`,
  };
}
