import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Takes an existing draft + a plain-English instruction ("make this more
// casual", "lead with the fee-pain angle instead") and produces a revised
// version -- the interactive part of the Salesman tab. Still saved as a
// new pending_review draft, same human-review rule as everything else.
export async function POST(req: NextRequest) {
  const { draftId, instruction } = await req.json();
  if (!draftId || !instruction) {
    return NextResponse.json({ error: "draftId and instruction required" }, { status: 400 });
  }

  const original = await db.emailDraft.findUnique({
    where: { id: draftId },
    include: { lead: true },
  });
  if (!original) return NextResponse.json({ error: "draft not found" }, { status: 404 });

  const prompt = `You are an elite B2B sales professional. Here is an email you
previously drafted, and an instruction for how to revise it. Apply the
instruction while keeping the core facts about the business intact.

Business: ${original.lead.businessName} (${original.lead.businessType})
Original subject: ${original.subject}
Original body: ${original.body}

Instruction: ${instruction}

Respond ONLY as JSON: {"subject": "...", "body": "..."}`;

  const res = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 500,
    messages: [{ role: "user", content: prompt }],
  });

  const text = res.content.find((b) => b.type === "text")?.text ?? "{}";
  const parsed = JSON.parse(text.replace(/```json|```/g, "").trim());

  const draft = await db.emailDraft.create({
    data: {
      leadId: original.leadId,
      kind: original.kind,
      subject: parsed.subject,
      body: parsed.body,
      framework: `revised: ${instruction}`,
      status: "pending_review",
    },
  });

  return NextResponse.json({ draft });
}
