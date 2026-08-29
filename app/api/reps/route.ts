import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const reps = await db.rep.findMany({
    include: {
      leads: { select: { id: true, status: true } },
      manager: { select: { name: true } },
    },
  });
  return NextResponse.json({ reps });
}

// POST { name, overridePct?, managerId? }
export async function POST(req: NextRequest) {
  const { name, overridePct, managerId } = await req.json();
  if (!name) return NextResponse.json({ error: "name required" }, { status: 400 });

  const rep = await db.rep.create({
    data: { name, overridePct: overridePct ? Number(overridePct) : null, managerId: managerId || null },
  });
  return NextResponse.json({ rep });
}
