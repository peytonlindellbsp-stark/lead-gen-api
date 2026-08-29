import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { draftReply } from "@/lib/emailDraft";

// POST { leadId, theirReply: string }
export async function POST(req: NextRequest) {
  const { leadId, theirReply } = await req.json();
  if (!leadId || !theirReply) {
    return NextResponse.json({ error: "leadId and theirReply required" }, { status: 400 });
  }

  const lead = await db.lead.findUnique({ where: { id: leadId } });
  if (!lead) return NextResponse.json({ error: "lead not found" }, { status: 404 });

  await db.lead.update({ where: { id: leadId }, data: { status: "responded" } });

  // Mark the most recent cold-open draft for this lead as "replied" --
  // this is what makes framework performance reporting real data instead
  // of a field nobody sets.
  const lastColdOpen = await db.emailDraft.findFirst({
    where: { leadId, kind: "cold_open" },
    orderBy: { createdAt: "desc" },
  });
  if (lastColdOpen && !lastColdOpen.outcome) {
    await db.emailDraft.update({ where: { id: lastColdOpen.id }, data: { outcome: "replied" } });
  }

  const draft = await draftReply(lead, theirReply);
  return NextResponse.json({ draft });
}
