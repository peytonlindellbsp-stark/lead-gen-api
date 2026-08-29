import { NextRequest, NextResponse } from "next/server";
import { runLeadGenJob } from "@/lib/agent";

// POST { industry: "restaurant" | "gas_station" | "gym" | "retail" | "auto_shop", region: "Denver, CO" }
export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-trigger-secret");
  if (secret !== process.env.AGENT_TRIGGER_SECRET) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { industry, region } = await req.json();
  if (!industry || !region) {
    return NextResponse.json({ error: "industry and region required" }, { status: 400 });
  }

  // Fire and let it run; for long jobs move this to a queue (e.g. Vercel
  // Queues / Inngest) instead of holding the serverless function open.
  const result = await runLeadGenJob(industry, region);
  return NextResponse.json(result);
}
