import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// POST { leadId, repId }
export async function POST(req: NextRequest) {
  const { leadId, repId } = await req.json();
  if (!leadId) return NextResponse.json({ error: "leadId required" }, { status: 400 });

  const lead = await db.lead.update({
    where: { id: leadId },
    data: { repId: repId || null },
  });
  return NextResponse.json({ lead });
}
