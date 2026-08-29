import { NextRequest, NextResponse } from "next/server";
import { runBatch, buildStarterBatch } from "@/lib/batchRunner";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const { industry, metros } = await req.json();
  if (!industry) return NextResponse.json({ error: "industry required" }, { status: 400 });

  try {
    const jobs = buildStarterBatch(industry, metros);
    const results = await runBatch(jobs);
    return NextResponse.json({ results });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
