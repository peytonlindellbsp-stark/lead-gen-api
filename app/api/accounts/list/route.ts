import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const accounts = await db.account.findMany({
    include: { lead: true },
    orderBy: { closedAt: "desc" },
  });
  return NextResponse.json({ accounts });
}
