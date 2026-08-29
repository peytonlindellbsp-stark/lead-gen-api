import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const drafts = await db.emailDraft.findMany({
    where: { kind: "cold_open" },
    select: { framework: true, outcome: true },
  });

  const byFramework: Record<string, { sent: number; replied: number; closed: number }> = {};

  for (const d of drafts) {
    const key = d.framework ?? "unknown";
    if (!byFramework[key]) byFramework[key] = { sent: 0, replied: 0, closed: 0 };
    byFramework[key].sent += 1;
    if (d.outcome === "replied" || d.outcome === "closed") byFramework[key].replied += 1;
    if (d.outcome === "closed") byFramework[key].closed += 1;
  }

  const rows = Object.entries(byFramework).map(([framework, stats]) => ({
    framework,
    ...stats,
    replyRate: stats.sent > 0 ? Math.round((stats.replied / stats.sent) * 100) : 0,
    closeRate: stats.sent > 0 ? Math.round((stats.closed / stats.sent) * 100) : 0,
  }));

  rows.sort((a, b) => b.closeRate - a.closeRate || b.replyRate - a.replyRate);

  return NextResponse.json({ rows, totalDrafted: drafts.length });
}
