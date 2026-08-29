import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// A lightweight assistant that answers questions using a snapshot of the
// system's current state -- not a general chatbot, it's scoped to this
// business specifically.
export async function POST(req: NextRequest) {
  const { message, history } = await req.json();
  if (!message) return NextResponse.json({ error: "message required" }, { status: 400 });

  const [totalLeads, highPriority, pendingDrafts, activeAccounts, atRisk, whales, recentRuns] =
    await Promise.all([
      db.lead.count(),
      db.lead.count({ where: { priority: "H" } }),
      db.emailDraft.count({ where: { status: "pending_review" } }),
      db.account.count({ where: { status: "active" } }),
      db.account.count({ where: { status: "at_risk" } }),
      db.owner.count({ where: { portfolioSize: { gt: 1 } } }),
      db.run.findMany({ orderBy: { startedAt: "desc" }, take: 5 }),
    ]);

  const context = `Current system snapshot:
- Total leads: ${totalLeads}
- High priority leads: ${highPriority}
- Drafts awaiting review: ${pendingDrafts}
- Active client accounts: ${activeAccounts}
- At-risk accounts: ${atRisk}
- Multi-location owners found: ${whales}
- Recent runs: ${recentRuns.map((r) => `${r.industry} in ${r.region} (${r.status}, ${r.leadsFound} found)`).join("; ") || "none yet"}`;

  const messages = [
    ...(history ?? []).map((h: any) => ({ role: h.role, content: h.content })),
    { role: "user" as const, content: message },
  ];

  const res = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 500,
    system: `You are the assistant inside this business's client-acquisition system. You have access to a live snapshot of its current data below. Answer questions about the business's pipeline, leads, drafts, and accounts using this data. Be concise and direct -- a few sentences, not an essay, unless asked for detail. If asked something outside this system's data, say so plainly.\n\n${context}`,
    messages,
  });

  const reply = res.content.find((b) => b.type === "text")?.text ?? "";
  return NextResponse.json({ reply });
}
