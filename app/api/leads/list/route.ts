import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const leads = await db.lead.findMany({
    include: { owner: true, rep: true },
    orderBy: [{ priority: "asc" }, { estCardVolume: "desc" }],
    take: 200,
  });
  return NextResponse.json({ leads });
}
