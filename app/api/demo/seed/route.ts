import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const DAY = 86400000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);

type LeadSeed = {
  name: string; type: string; city: string; state: string;
  pri: "H" | "M" | "L"; tier: "low" | "medium" | "high"; angle: "dual" | "fixed";
  pain: number; revLow: number; revHigh: number; reviews: number; price: string;
  run: number; source: string; status: string; complaint?: boolean; owner?: "A" | "B";
};

// All names, owners and contact details below are fictional.
const LEADS: LeadSeed[] = [
  { name: "Northside Auto Care", type: "auto_shop", city: "Columbus", state: "OH", pri: "H", tier: "medium", angle: "fixed", pain: 62, revLow: 650000, revHigh: 900000, reviews: 214, price: "$$", run: 0, source: "google_places", status: "contacted", complaint: true, owner: "A" },
  { name: "Eastgate Tire & Brake", type: "auto_shop", city: "Columbus", state: "OH", pri: "H", tier: "medium", angle: "fixed", pain: 58, revLow: 540000, revHigh: 760000, reviews: 168, price: "$$", run: 0, source: "google_places", status: "new", owner: "A" },
  { name: "Riverbend Auto Repair", type: "auto_shop", city: "Dayton", state: "OH", pri: "M", tier: "medium", angle: "fixed", pain: 47, revLow: 420000, revHigh: 600000, reviews: 96, price: "$$", run: 0, source: "yelp", status: "responded" },
  { name: "Copperline Plumbing", type: "plumbing", city: "Austin", state: "TX", pri: "H", tier: "low", angle: "fixed", pain: 35, revLow: 780000, revHigh: 1100000, reviews: 142, price: "$$$", run: 1, source: "google_places", status: "client" },
  { name: "Lone Star Rooter", type: "plumbing", city: "Austin", state: "TX", pri: "M", tier: "low", angle: "fixed", pain: 31, revLow: 510000, revHigh: 720000, reviews: 77, price: "$$", run: 1, source: "google_places", status: "new" },
  { name: "Brightwater Plumbing & Heat", type: "plumbing", city: "Round Rock", state: "TX", pri: "M", tier: "low", angle: "fixed", pain: 29, revLow: 460000, revHigh: 650000, reviews: 63, price: "$$", run: 1, source: "yelp", status: "contacted" },
  { name: "Corner Cask Liquor", type: "liquor_store", city: "Tampa", state: "FL", pri: "H", tier: "high", angle: "dual", pain: 78, revLow: 1200000, revHigh: 1600000, reviews: 305, price: "$$", run: 2, source: "google_places", status: "client", complaint: true, owner: "B" },
  { name: "Bayshore Wine & Spirits", type: "liquor_store", city: "Tampa", state: "FL", pri: "H", tier: "high", angle: "dual", pain: 74, revLow: 980000, revHigh: 1300000, reviews: 188, price: "$$", run: 2, source: "google_places", status: "contacted", complaint: true, owner: "B" },
  { name: "Palmetto Package Store", type: "liquor_store", city: "Clearwater", state: "FL", pri: "M", tier: "high", angle: "dual", pain: 69, revLow: 720000, revHigh: 950000, reviews: 121, price: "$$", run: 2, source: "yelp", status: "new" },
  { name: "Sunrise Brew Cafe", type: "coffee_shop", city: "Tampa", state: "FL", pri: "M", tier: "medium", angle: "dual", pain: 71, revLow: 380000, revHigh: 520000, reviews: 402, price: "$", run: 2, source: "google_places", status: "responded" },
  { name: "Mill Street Coffee Co.", type: "coffee_shop", city: "Columbus", state: "OH", pri: "L", tier: "medium", angle: "dual", pain: 55, revLow: 260000, revHigh: 340000, reviews: 89, price: "$", run: 0, source: "yelp", status: "new" },
  { name: "Harbor City Auto Glass", type: "auto_shop", city: "Dayton", state: "OH", pri: "L", tier: "medium", angle: "fixed", pain: 40, revLow: 300000, revHigh: 410000, reviews: 52, price: "$$", run: 0, source: "referral", status: "client" },
];

const draftBody = (name: string, type: string) =>
  `Hi,\n\nI came across ${name} while looking at local ${type.replace(/_/g, " ")} businesses. Shops like yours often pay more in card fees than they realize, especially on lots of smaller tickets.\n\nWould it be worth a quick look at your last statement to see where you stand? A reply is all I need.\n\nThanks,\nSample Rep`;

// Seeds fictional sample data. Only runs when DEMO_MODE=true and the database has no leads yet.
export async function GET() {
  if (process.env.DEMO_MODE !== "true") {
    return NextResponse.json({ error: "Demo mode is off." }, { status: 403 });
  }
  try {
    if ((await db.lead.count()) > 0) {
      return NextResponse.json({ ok: true, message: "Already seeded." });
    }

    const runs = [
      await db.run.create({ data: { industry: "auto_shop", region: "Columbus, OH", status: "done", leadsFound: 5, startedAt: daysAgo(9), finishedAt: daysAgo(9), log: "Sample run: 5 added, 14 skipped (chains, duplicates)." } }),
      await db.run.create({ data: { industry: "plumbing", region: "Austin, TX", status: "done", leadsFound: 3, startedAt: daysAgo(6), finishedAt: daysAgo(6), log: "Sample run: 3 added, 9 skipped (chains, duplicates)." } }),
      await db.run.create({ data: { industry: "liquor_store", region: "Tampa, FL", status: "done", leadsFound: 4, startedAt: daysAgo(3), finishedAt: daysAgo(3), log: "Sample run: 4 added, 11 skipped (chains, duplicates)." } }),
    ];
    const ownerA = await db.owner.create({ data: { name: "Jordan Ellis", matchKey: "demo-jordan-ellis", portfolioSize: 2 } });
    const ownerB = await db.owner.create({ data: { name: "Priya Shah", matchKey: "demo-priya-shah", portfolioSize: 2 } });
    const rep = await db.rep.create({ data: { name: "Sample Rep" } });
    const partner = await db.referralPartner.create({ data: { name: "Sample Accounting Group", type: "accountant" } });

    const created: { id: string; seed: LeadSeed }[] = [];
    for (let i = 0; i < LEADS.length; i++) {
      const s = LEADS[i];
      const slug = s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const avgRev = (s.revLow + s.revHigh) / 2;
      const lead = await db.lead.create({
        data: {
          businessName: s.name,
          businessType: s.type,
          phone: `(555) 555-01${String(i).padStart(2, "0")}`,
          address: `${100 + i * 17} Main St`,
          city: s.city,
          state: s.state,
          website: `https://${slug}.example`,
          email: `hello@${slug}.example`,
          emailSource: "site_scrape",
          reviewCount: s.reviews,
          priceLevel: s.price,
          weeklyHoursOpen: 60,
          estRevenueLow: s.revLow,
          estRevenueHigh: s.revHigh,
          estCardVolume: Math.round((avgRev * 0.75) / 12),
          feePainScore: s.pain,
          paymentComplaintSignal: !!s.complaint,
          riskTier: s.tier,
          keepPct: s.tier === "low" ? 50 : s.tier === "medium" ? 40 : 30,
          pricingAngle: s.angle,
          ownerName: s.owner === "A" ? "Jordan Ellis" : s.owner === "B" ? "Priya Shah" : undefined,
          ownerId: s.owner === "A" ? ownerA.id : s.owner === "B" ? ownerB.id : undefined,
          priority: s.pri,
          source: s.source,
          status: s.status,
          runId: runs[s.run].id,
          repId: rep.id,
          referralPartnerId: s.source === "referral" ? partner.id : undefined,
          createdAt: daysAgo(12 - s.run * 3 - (i % 3)),
        },
      });
      created.push({ id: lead.id, seed: s });
    }

    // Outreach drafts in a mix of states
    const draftLeads = [0, 1, 2, 5, 7, 8, 9, 10];
    const draftStatus = ["pending_review", "pending_review", "approved", "pending_review", "sent", "pending_review", "pending_review", "rejected"];
    for (let d = 0; d < draftLeads.length; d++) {
      const l = created[draftLeads[d]];
      await db.emailDraft.create({
        data: {
          leadId: l.id,
          kind: "cold_open",
          subject: "Quick question about card fees",
          body: draftBody(l.seed.name, l.seed.type),
          framework: l.seed.angle === "dual" ? "fee-elimination framing" : "relationship-safe framing",
          status: draftStatus[d],
          outcome: draftStatus[d] === "sent" ? "replied" : undefined,
        },
      });
    }

    // Closed accounts
    const accountStatus: Record<string, { status: string; churn: number }> = {
      "Copperline Plumbing": { status: "active", churn: 18 },
      "Corner Cask Liquor": { status: "active", churn: 25 },
      "Harbor City Auto Glass": { status: "at_risk", churn: 71 },
    };
    for (let c = 0; c < created.length; c++) {
      const info = accountStatus[created[c].seed.name];
      if (!info) continue;
      const s = created[c].seed;
      await db.account.create({
        data: {
          leadId: created[c].id,
          closedAt: daysAgo(40),
          actualMonthlyVolume: Math.round(((s.revLow + s.revHigh) / 2 * 0.7) / 12),
          pricingModel: s.angle,
          churnRiskScore: info.churn,
          lastCheckedAt: daysAgo(4),
          status: info.status,
        },
      });
    }

    return NextResponse.json({ ok: true, message: "Seeded fictional sample data.", leads: LEADS.length });
  } catch (err) {
    console.error("demo seed error:", err);
    return NextResponse.json({ error: "Seeding failed. Check the deployment logs." }, { status: 500 });
  }
}
