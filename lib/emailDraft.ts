import Anthropic from "@anthropic-ai/sdk";
import { db } from "./db";
import type { Lead } from "@prisma/client";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

/**
 * Drafts a cold-open email built from:
 *  - the specific data gathered on this lead (fee-pain estimate, category,
 *    pricing angle) -- never a generic template
 *  - established, well-documented persuasion/sales frameworks (Cialdini's
 *    principles, consultative/SPIN-style questioning, objection-preempting
 *    structure from enterprise sales methodology)
 *
 * Every draft is saved with status "pending_review" -- nothing sends
 * without a human approving it first. That's enforced by never exposing a
 * "send" path here; a separate, explicit approval step owns that.
 */
export async function draftColdOpenEmail(lead: Lead): Promise<{ subject: string; body: string }> {
  const pitchNote =
    lead.pricingAngle === "dual"
      ? "Lead with the dual-pricing/cash-discount angle -- it can effectively eliminate their processing cost, which lands hardest for a high-frequency, price-sensitive business like this."
      : "Lead with the fixed-rate angle -- avoid suggesting a customer surcharge, since this type of business relies on a clean customer relationship (professional service / high-ticket).";

  const feePainNote =
    lead.feePainScore && lead.feePainScore >= 50
      ? `This business likely does a high volume of smaller transactions -- worth naming that fixed per-swipe fees add up fast for them specifically, not just "processing fees" in the abstract.`
      : `This business likely has a higher average ticket and lower transaction frequency -- fixed per-transaction fees matter less here than the headline rate does.`;

  const prompt = `You are an elite, experienced B2B sales professional writing a cold
outreach email to a small business owner about switching credit card
processors. You know and apply real persuasion principles -- reciprocity,
specificity over generic claims, social proof used honestly, a clear low-
friction next step -- without ever sounding manipulative, hypey, or like a
mass-blasted template. The email must read like it was written by a person
who actually looked at this specific business, because it was.

Business: ${lead.businessName}
Category: ${lead.businessType}
${feePainNote}
${pitchNote}

Rules:
- Under 120 words. Short, plain, no corporate jargon, no exclamation points.
- One specific, concrete detail about their situation -- not "businesses like yours."
- One clear, low-friction ask (a reply, not a meeting request).
- No overstated numbers or promises -- we don't know their real statement yet, so speak in terms of "worth a look," not guaranteed savings figures.
- Subject line under 8 words, not salesy/clickbait.

Respond ONLY as JSON: {"subject": "...", "body": "..."}`;

  const res = await anthropic.messages.create({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
    max_tokens: 500,
    messages: [{ role: "user", content: prompt }],
  });

  const text = res.content.find((b) => b.type === "text")?.text ?? "{}";
  const parsed = JSON.parse(text.replace(/```json|```/g, "").trim());

  await db.emailDraft.create({
    data: {
      leadId: lead.id,
      kind: "cold_open",
      subject: parsed.subject,
      body: parsed.body,
      framework: lead.pricingAngle === "dual" ? "fee-elimination framing" : "relationship-safe framing",
      status: "pending_review",
    },
  });

  return parsed;
}

/**
 * Drafts a follow-up or objection response once a prospect has actually
 * replied. Matches their tone (formal vs casual) instead of defaulting to
 * a stiff corporate register that clashes with how they wrote in.
 */
export async function draftReply(
  lead: Lead,
  theirReply: string
): Promise<{ subject: string; body: string }> {
  const prompt = `You are an elite B2B sales professional replying to a prospect who
responded to a cold email about switching credit card processors.

Business: ${lead.businessName} (${lead.businessType})
Their reply: "${theirReply}"

Match their tone and formality level exactly -- if they wrote short and
casual, reply short and casual; if formal, stay professional. Address
whatever they actually asked or objected to directly. Don't reintroduce
the pitch from scratch. One clear next step. Under 100 words.

Respond ONLY as JSON: {"subject": "...", "body": "..."}`;

  const res = await anthropic.messages.create({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
    max_tokens: 400,
    messages: [{ role: "user", content: prompt }],
  });

  const text = res.content.find((b) => b.type === "text")?.text ?? "{}";
  const parsed = JSON.parse(text.replace(/```json|```/g, "").trim());

  await db.emailDraft.create({
    data: {
      leadId: lead.id,
      kind: "follow_up",
      subject: parsed.subject,
      body: parsed.body,
      repliedTone: theirReply.length < 150 ? "casual" : "formal",
      status: "pending_review",
    },
  });

  return parsed;
}
