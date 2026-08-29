import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// POST { decision: "approved" | "rejected" }
// This endpoint only marks a draft approved -- it deliberately does NOT
// send anything itself. Actual sending should be a separate, explicit
// action (e.g. triggered from your email tool of choice) so "approved in
// the system" and "sent to the prospect" can never silently become the
// same click.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { decision } = await req.json();
  if (!["approved", "rejected"].includes(decision)) {
    return NextResponse.json({ error: "decision must be approved or rejected" }, { status: 400 });
  }

  const draft = await db.emailDraft.update({
    where: { id: params.id },
    data: { status: decision },
  });

  return NextResponse.json({ draft });
}
