import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// POST { name, type: "accountant" | "bookkeeper" | "pos_vendor" | "other", contact?, notes? }
export async function POST(req: NextRequest) {
  const { name, type, contact, notes } = await req.json();
  if (!name || !type) return NextResponse.json({ error: "name and type required" }, { status: 400 });

  const partner = await db.referralPartner.create({ data: { name, type, contact, notes } });
  return NextResponse.json({ partner });
}

export async function GET() {
  const partners = await db.referralPartner.findMany({
    include: { leads: { select: { id: true, businessName: true, status: true } } },
  });
  return NextResponse.json({ partners });
}
