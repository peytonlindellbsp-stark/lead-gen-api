import { NextRequest, NextResponse } from "next/server";
import { runLeadGenJob } from "@/lib/agent";

export const dynamic = "force-dynamic";

// Called from the Search tab in the browser. Unlike /api/agent/run (meant
// for external automation and protected by AGENT_TRIGGER_SECRET), this one
// has no secret requirement -- it's only reachable by someone already on
// the app itself, same as every other UI page.
export async function POST(req: NextRequest) {
  const { industry, region } = await req.json();
  if (!industry || !region) {
    return NextResponse.json({ error: "industry and region required" }, { status: 400 });
  }

  try {
    const result = await runLeadGenJob(industry, region);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
