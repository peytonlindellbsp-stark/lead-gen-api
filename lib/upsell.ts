import { db } from "./db";

/**
 * Scans the closed-account book for upsell opportunities: things Pinnacle
 * offers that a given client doesn't have yet. Simple boolean flags for
 * now (lib/db fields on Account) -- upgrade to pulling this from a real
 * Pinnacle product catalog/API once one exists.
 */
export interface UpsellOpportunity {
  accountId: string;
  businessName: string;
  opportunities: string[];
}

type UpsellFlag = "hasHardwareUpgrade" | "hasGiftCards" | "hasAtm" | "fastFunding";

const UPSELL_CHECKS: { flag: UpsellFlag; label: string }[] = [
  { flag: "hasHardwareUpgrade", label: "POS hardware upgrade" },
  { flag: "hasGiftCards", label: "Gift card program" },
  { flag: "hasAtm", label: "ATM placement" },
  { flag: "fastFunding", label: "Faster funding tier" },
];

// Category-based relevance -- no point flagging ATM placement for a
// service business with no walk-in customers, for example.
const CATEGORY_IRRELEVANT_UPSELLS: Record<string, string[]> = {
  plumbing: ["Gift card program", "ATM placement"],
  auto_shop: ["Gift card program"],
};

export async function scanUpsellOpportunities(): Promise<UpsellOpportunity[]> {
  const accounts = await db.account.findMany({
    where: { status: "active" },
    include: { lead: true },
  });

  const results: UpsellOpportunity[] = [];

  for (const account of accounts) {
    const irrelevant = CATEGORY_IRRELEVANT_UPSELLS[account.lead.businessType] ?? [];
    const opportunities = UPSELL_CHECKS.filter((check) => !account[check.flag])
      .map((check) => check.label)
      .filter((label) => !irrelevant.includes(label));

    if (opportunities.length > 0) {
      results.push({
        accountId: account.id,
        businessName: account.lead.businessName,
        opportunities,
      });
    }
  }

  return results;
}
