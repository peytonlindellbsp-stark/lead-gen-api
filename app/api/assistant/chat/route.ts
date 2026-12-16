import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

type Msg = { role: "user" | "assistant"; content: string };

// A lightweight assistant that answers questions using a snapshot of the
// system's current state -- not a general chatbot, it's scoped to this
// business specifically.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message = typeof body?.message === "string" ? body.message.slice(0, 2000) : "";
    if (!message) return NextResponse.json({ error: "message required" }, { status: 400 });

    const history: Msg[] = (Array.isArray(body?.history) ? body.history : [])
      .filter((h: any) => (h?.role === "user" || h?.role === "assistant") && typeof h?.content === "string")
      .slice(-10)
      .map((h: any) => ({ role: h.role, content: h.content.slice(0, 2000) }));
    while (history.length && history[0].role !== "user") history.shift();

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

    const res = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 500,
      system: `You are the assistant inside this business's client-acquisition system. You have access to a live snapshot of its current data below. Answer questions about the business's pipeline, leads, drafts, and accounts using this data. Be concise and direct -- a few sentences, not an essay, unless asked for detail. If asked something outside this system's data, say so plainly.\n\n${context}`,
      messages: [...history, { role: "user" as const, content: message }],
    });

    const reply = res.content.find((b) => b.type === "text")?.text ?? "";
    return NextResponse.json({ reply });
  } catch (err) {
    console.error("assistant chat error:", err);
    return NextResponse.json({ error: "The assistant is unavailable right now. Please try again." }, { status: 500 });
  }
}
