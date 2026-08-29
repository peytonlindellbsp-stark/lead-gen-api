import { NextRequest, NextResponse } from "next/server";
import { addSuppression } from "@/lib/suppression";

// POST { email?, domain?, reason: "opted_out" | "bounced" | "manual" }
export async function POST(req: NextRequest) {
  const { email, domain, reason } = await req.json();
  if (!email && !domain) {
    return NextResponse.json({ error: "email or domain required" }, { status: 400 });
  }
  const entry = await addSuppression({ email, domain }, reason ?? "manual");
  return NextResponse.json({ entry });
}
