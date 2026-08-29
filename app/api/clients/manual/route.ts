import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Creates a minimal Lead (source: "manual") plus an Account together, for
// entering clients you already had before this system existed.
export async function POST(req: NextRequest) {
  const { businessName, businessType, pricingModel, actualMonthlyVolume } = await req.json();
  if (!businessName) return NextResponse.json({ error: "businessName required" }, { status: 400 });

  const lead = await db.lead.create({
    data: {
      businessName,
      businessType: businessType || "other",
      status: "client",
      source: "manual",
    },
  });

  const account = await db.account.create({
    data: {
      leadId: lead.id,
      pricingModel: pricingModel || null,
      actualMonthlyVolume: actualMonthlyVolume ? Number(actualMonthlyVolume) : null,
    },
  });

  return NextResponse.json({ lead, account });
}
