import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// POST { leadId, pricingModel: "dual" | "fixed" }
export async function POST(req: NextRequest) {
  const { leadId, pricingModel } = await req.json();
  if (!leadId) return NextResponse.json({ error: "leadId required" }, { status: 400 });

  const lead = await db.lead.update({ where: { id: leadId }, data: { status: "client" } });

  const account = await db.account.create({
    data: { leadId, pricingModel: pricingModel ?? lead.pricingAngle },
  });

  // Mark every draft sent to this lead as "closed" -- whichever framework(s)
  // were used get credit in the performance report.
  await db.emailDraft.updateMany({
    where: { leadId, outcome: { not: "closed" } },
    data: { outcome: "closed" },
  });

  return NextResponse.json({ account });
}
