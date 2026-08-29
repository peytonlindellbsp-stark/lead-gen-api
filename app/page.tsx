import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const TARGET_MONTHLY_INCOME = 83_000; // ~$1M/year

export default async function Home() {
  const [leadCount, highPriorityCount, whaleOwners, pendingDrafts, atRiskAccounts, paymentSignalCount, runs] =
    await Promise.all([
      db.lead.count(),
      db.lead.count({ where: { priority: "H" } }),
      db.owner.findMany({ where: { portfolioSize: { gt: 1 } }, orderBy: { portfolioSize: "desc" }, take: 10 }),
      db.emailDraft.count({ where: { status: "pending_review" } }),
      db.account.count({ where: { status: "at_risk" } }),
      db.lead.count({ where: { paymentComplaintSignal: true, status: "new" } }),
      db.run.findMany({ orderBy: { startedAt: "desc" }, take: 10 }),
    ]);

  const accountsWithLead = await db.account.findMany({
    where: { status: "active" },
    include: { lead: true },
  });
  const committedMRR = accountsWithLead.reduce((sum, a) => {
    const volume = a.actualMonthlyVolume ?? a.lead.estCardVolume ?? 0;
    const rate = a.pricingModel === "dual" ? 0.04 : 0.03;
    const keep = (a.lead.keepPct ?? 65) / 100;
    return sum + volume * rate * keep;
  }, 0);

  const gapToGoal = Math.max(0, TARGET_MONTHLY_INCOME - committedMRR);

  return (
    <main className="page">
      <section className="stat-grid">
        <Stat label="Committed MRR" value={`$${Math.round(committedMRR).toLocaleString()}`} tone="positive" />
        <Stat label="Gap to $83k/mo goal" value={`$${Math.round(gapToGoal).toLocaleString()}`} />
        <Stat label="Total leads" value={leadCount} />
        <Stat label="High priority" value={highPriorityCount} />
        <Stat label="Active accounts" value={accountsWithLead.length} />
        <Stat label="At-risk accounts" value={atRiskAccounts} tone={atRiskAccounts > 0 ? "warn" : undefined} />
        <Stat label="Drafts awaiting review" value={pendingDrafts} tone={pendingDrafts > 0 ? "warn" : undefined} />
        <Stat label="Live payment-pain signals" value={paymentSignalCount} tone={paymentSignalCount > 0 ? "positive" : undefined} />
      </section>

      {whaleOwners.length > 0 && (
        <>
          <h2 className="section-title">Whale Alerts — Multi-Location Owners</h2>
          <table className="data-table">
            <thead>
              <tr>
                <th>Owner</th>
                <th>Locations found</th>
              </tr>
            </thead>
            <tbody>
              {whaleOwners.map((o) => (
                <tr key={o.id}>
                  <td>{o.name} <span className="badge whale">whale</span></td>
                  <td>{o.portfolioSize}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <div style={{ marginTop: 32 }}>
        <a href="/api/leads/export" className="btn" style={{ marginRight: 12 }}>
          Export CSV
        </a>
        <a href="/salesman" className="btn secondary">
          Review pending drafts
        </a>
      </div>

      <h2 className="section-title">Recent runs</h2>
      <table className="data-table">
        <thead>
          <tr>
            <th>Industry</th>
            <th>Region</th>
            <th>Status</th>
            <th>Leads found</th>
            <th>Started</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.id}>
              <td>{r.industry}</td>
              <td>{r.region}</td>
              <td>{r.status}</td>
              <td>{r.leadsFound}</td>
              <td>{r.startedAt.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="hint">
        Run a new search from the <a href="/search">Search</a> tab -- no
        terminal needed.
      </p>
    </main>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: "warn" | "positive";
}) {
  return (
    <div className={`stat-card ${tone ?? ""}`}>
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${tone ?? ""}`}>{value}</div>
    </div>
  );
}
