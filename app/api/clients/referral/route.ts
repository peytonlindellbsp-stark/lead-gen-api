import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { runBulkImport } from "@/lib/bulkImport";

export const dynamic = "force-dynamic";

// POST { accountId, referredBusinessName, region, industry? }
// The classic "who else do you know" moment after a close -- logs it as a
// real, scored lead instead of a note that gets forgotten.
export async function POST(req: NextRequest) {
  const { accountId, referredBusinessName, region, industry } = await req.json();
  if (!accountId || !referredBusinessName || !region) {
    return NextResponse.json({ error: "accountId, referredBusinessName, and region required" }, { status: 400 });
  }

  const account = await db.account.findUnique({ where: { id: accountId }, include: { lead: true } });
  if (!account) return NextResponse.json({ error: "account not found" }, { status: 404 });

  const results = await runBulkImport(
    [referredBusinessName],
    industry || account.lead.businessType,
    region,
    "referral",
    account.lead.businessName
  );

  return NextResponse.json({ result: results[0] });
}
