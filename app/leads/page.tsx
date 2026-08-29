"use client";

import { useEffect, useState } from "react";

export default function LeadsPage() {
  const [leads, setLeads] = useState<any[]>([]);
  const [reps, setReps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [closingId, setClosingId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const [leadsRes, repsRes] = await Promise.all([
      fetch("/api/leads/list"),
      fetch("/api/reps"),
    ]);
    const leadsData = await leadsRes.json();
    const repsData = await repsRes.json();
    setLeads(leadsData.leads ?? []);
    setReps(repsData.reps ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function closeDeal(leadId: string, pricingAngle: string | null) {
    setClosingId(leadId);
    await fetch("/api/leads/close", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, pricingModel: pricingAngle ?? "dual" }),
    });
    setClosingId(null);
    load();
  }

  async function assignRep(leadId: string, repId: string) {
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, repId } : l)));
    await fetch("/api/leads/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, repId }),
    });
  }

  return (
    <main className="page">
      <h2 className="section-title" style={{ marginTop: 0 }}>
        Leads {!loading && <span style={{ color: "var(--gray-500)", fontWeight: 400, fontSize: 16 }}>({leads.length})</span>}
      </h2>

      {loading ? (
        <p>Loading...</p>
      ) : leads.length === 0 ? (
        <p style={{ color: "var(--gray-500)" }}>
          No leads yet -- run a search from the Search tab to populate this list.
        </p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Business</th>
              <th>Category</th>
              <th>Est. Volume</th>
              <th>Fee-Pain</th>
              <th>Risk</th>
              <th>Owner</th>
              <th>Priority</th>
              <th>Rep</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id}>
                <td>
                  {l.businessName}
                  {l.paymentComplaintSignal && <span className="badge risk" style={{ marginLeft: 6 }}>live pain signal</span>}
                  {l.referredByClient && <span className="badge whale" style={{ marginLeft: 6 }}>referred by {l.referredByClient}</span>}
                </td>
                <td>{l.businessType}</td>
                <td>{l.estCardVolume ? `$${l.estCardVolume.toLocaleString()}/mo` : "-"}</td>
                <td>{l.feePainScore ?? "-"}</td>
                <td>{l.riskTier ?? "-"}</td>
                <td>
                  {l.ownerName ?? "-"}
                  {l.owner?.portfolioSize > 1 && <span className="badge whale" style={{ marginLeft: 6 }}>x{l.owner.portfolioSize}</span>}
                </td>
                <td><span className={`pill priority-${l.priority ?? "L"}`}>{l.priority ?? "-"}</span></td>
                <td>
                  <select
                    className="field-select"
                    style={{ padding: "4px 6px", fontSize: 12, width: 120 }}
                    value={l.repId ?? ""}
                    onChange={(e) => assignRep(l.id, e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {reps.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </td>
                <td>{l.status}</td>
                <td>
                  {l.status !== "client" && (
                    <button
                      className="btn secondary"
                      style={{ padding: "4px 10px", fontSize: 12 }}
                      disabled={closingId === l.id}
                      onClick={() => closeDeal(l.id, l.pricingAngle)}
                    >
                      Mark closed
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
