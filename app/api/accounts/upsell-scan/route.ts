import { NextResponse } from "next/server";
import { scanUpsellOpportunities } from "@/lib/upsell";

export const dynamic = "force-dynamic";

export async function GET() {
  const opportunities = await scanUpsellOpportunities();
  return NextResponse.json({ opportunities });
}
