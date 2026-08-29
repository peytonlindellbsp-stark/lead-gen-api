import { NextResponse } from "next/server";
import { runRetentionSweep } from "@/lib/retention";

export const dynamic = "force-dynamic";

export async function GET() {
  const results = await runRetentionSweep();
  return NextResponse.json({ results });
}
