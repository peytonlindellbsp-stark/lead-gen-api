import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// GET: list drafts awaiting human review
export async function GET() {
  const drafts = await db.emailDraft.findMany({
    where: { status: "pending_review" },
    include: { lead: { select: { businessName: true, email: true, priority: true } } },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ drafts });
}
