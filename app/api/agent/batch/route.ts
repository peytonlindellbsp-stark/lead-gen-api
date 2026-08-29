import { NextRequest, NextResponse } from "next/server";
import { runBatch, buildStarterBatch } from "@/lib/batchRunner";

// POST { industry: "plumbing", metros?: ["Denver, CO", ...] }
// Omitting metros uses the starter metro list in lib/batchRunner.ts.
//
// Note: this holds the request open for the whole sweep, which will hit
// serverless execution limits at real scale. Fine for a first batch of
// ~10 metros; for a true nationwide sweep, swap this for a queue
// (Vercel Queues / Inngest) that calls runLeadGenJob per job instead.
export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-trigger-secret");
  if (secret !== process.env.AGENT_TRIGGER_SECRET) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { industry, metros } = await req.json();
  if (!industry) return NextResponse.json({ error: "industry required" }, { status: 400 });

  const jobs = buildStarterBatch(industry, metros);
  const results = await runBatch(jobs);

  return NextResponse.json({ results });
}
