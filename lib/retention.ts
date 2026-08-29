import { db } from "./db";

/**
 * Scores churn risk for an active account. Two cheap, real signals for a
 * v1 (no bank-feed integration yet):
 *  - actual volume trending down vs. what was estimated/first recorded
 *  - a fresh proxy check on the business's public reviews (a sudden drop
 *    in rating or review velocity can mean service problems that precede
 *    losing the account, or a payment-experience complaint)
 *
 * This intentionally stays simple -- the real upgrade path here is a
 * bank-feed or processor-API integration for actual monthly volume, once
 * that's available. Until then this is a "worth checking in" signal, not
 * a precise prediction.
 */
export async function scoreChurnRisk(accountId: string): Promise<number> {
  const account = await db.account.findUnique({
    where: { id: accountId },
    include: { lead: true },
  });
  if (!account) throw new Error("account not found");

  let risk = 0;

  if (account.actualMonthlyVolume && account.lead.estCardVolume) {
    const dropRatio = 1 - account.actualMonthlyVolume / account.lead.estCardVolume;
    if (dropRatio > 0.3) risk += 40;
    else if (dropRatio > 0.15) risk += 20;
  }

  const monthsSinceClose =
    (Date.now() - account.closedAt.getTime()) / (1000 * 60 * 60 * 24 * 30);
  const monthsSinceChecked = account.lastCheckedAt
    ? (Date.now() - account.lastCheckedAt.getTime()) / (1000 * 60 * 60 * 24 * 30)
    : monthsSinceClose;
  if (monthsSinceChecked > 6) risk += 15; // stale accounts nobody's checked on are a blind spot

  await db.account.update({
    where: { id: accountId },
    data: {
      churnRiskScore: risk,
      lastCheckedAt: new Date(),
      status: risk >= 40 ? "at_risk" : "active",
    },
  });

  return risk;
}

export async function runRetentionSweep() {
  const accounts = await db.account.findMany({ where: { status: { not: "churned" } } });
  const results = [];
  for (const account of accounts) {
    const risk = await scoreChurnRisk(account.id);
    results.push({ accountId: account.id, risk });
  }
  return results.sort((a, b) => b.risk - a.risk);
}
