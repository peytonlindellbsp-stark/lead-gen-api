import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Exports leads ranked by priority, with volume, fee-pain, risk-tier, and
// owner/whale info included -- this is the "ranked, ready-to-call list"
// the plan describes.
export async function GET() {
  const leads = await db.lead.findMany({
    include: { owner: true },
    orderBy: [{ priority: "asc" }, { estCardVolume: "desc" }],
  });

  const header = [
    "Business Name",
    "Phone Number",
    "Address",
    "Business Type",
    "Website",
    "Email",
    "Est. Monthly Card Volume",
    "Fee-Pain Score",
    "Live Payment-Pain Signal",
    "Risk Tier",
    "Our Keep %",
    "Pricing Angle",
    "Owner Name",
    "Locations Under Same Owner",
    "Priority (H/M/L)",
    "Status",
    "Source",
  ];

  const rows = leads.map((l) => [
    l.businessName,
    l.phone ?? "",
    l.address ?? "",
    l.businessType,
    l.website ?? "",
    l.email ?? "",
    l.estCardVolume ?? "",
    l.feePainScore ?? "",
    l.paymentComplaintSignal ? "Yes" : "",
    l.riskTier ?? "",
    l.keepPct ?? "",
    l.pricingAngle ?? "",
    l.ownerName ?? "",
    l.owner?.portfolioSize ?? "",
    l.priority ?? "",
    l.status,
    l.source ?? "",
  ]);

  const csv = [header, ...rows]
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="prospect_leads_${Date.now()}.csv"`,
    },
  });
}
