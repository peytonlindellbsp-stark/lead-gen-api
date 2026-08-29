"use client";

import { useEffect, useState } from "react";

function ReferralForm({ accountId, defaultRegion, onLogged }: { accountId: string; defaultRegion: string; onLogged: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [region, setRegion] = useState(defaultRegion);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function submit() {
    if (!name.trim() || !region.trim()) return;
    setSaving(true);
    setResult(null);
    const res = await fetch("/api/clients/referral", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountId, referredBusinessName: name, region }),
    });
    const data = await res.json();
    setResult(data.result?.status === "added" ? "Added to Leads." : data.result?.status ?? "Couldn't find that business.");
    setName("");
    setSaving(false);
    onLogged();
  }

  if (!open) {
    return (
      <button className="btn secondary" style={{ padding: "4px 10px", fontSize: 12 }} onClick={() => setOpen(true)}>
        Log referral
      </button>
    );
  }

  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
      <input
        className="field-input"
        style={{ padding: "4px 8px", fontSize: 12, width: 160 }}
        placeholder="Referred business name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        className="field-input"
        style={{ padding: "4px 8px", fontSize: 12, width: 110 }}
        value={region}
        onChange={(e) => setRegion(e.target.value)}
      />
      <button className="btn" style={{ padding: "4px 10px", fontSize: 12 }} disabled={saving} onClick={submit}>
        {saving ? "..." : "Log"}
      </button>
      {result && <span style={{ fontSize: 12, color: "var(--gray-500)" }}>{result}</span>}
    </div>
  );
}

function TeamSection() {
  const [reps, setReps] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [overridePct, setOverridePct] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/reps");
    const data = await res.json();
    setReps(data.reps ?? []);
  }

  useEffect(() => { load(); }, []);

  async function addRep() {
    if (!name.trim()) return;
    setSaving(true);
    await fetch("/api/reps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, overridePct: overridePct || undefined }),
    });
    setName(""); setOverridePct("");
    setSaving(false);
    load();
  }

  return (
    <>
      <h2 className="section-title">Team</h2>
      <div className="card" style={{ maxWidth: 420 }}>
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input className="field-input" placeholder="Rep name" value={name} onChange={(e) => setName(e.target.value)} />
          <input
            className="field-input"
            style={{ width: 100 }}
            placeholder="Override %"
            type="number"
            value={overridePct}
            onChange={(e) => setOverridePct(e.target.value)}
          />
          <button className="btn" disabled={saving} onClick={addRep}>Add</button>
        </div>
      </div>

      {reps.length > 0 && (
        <table className="data-table" style={{ maxWidth: 640 }}>
          <thead><tr><th>Rep</th><th>Override %</th><th>Leads</th><th>Closed</th></tr></thead>
          <tbody>
            {reps.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>{r.overridePct ? `${r.overridePct}%` : "-"}</td>
                <td>{r.leads?.length ?? 0}</td>
                <td>{r.leads?.filter((l: any) => l.status === "client").length ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

export default function ClientsPage() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [pricing, setPricing] = useState("dual");
  const [volume, setVolume] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/accounts/list");
    const data = await res.json();
    setAccounts(data.accounts ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function addClient() {
    if (!name.trim()) return;
    setSaving(true);
    await fetch("/api/clients/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        businessName: name,
        businessType: type,
        pricingModel: pricing,
        actualMonthlyVolume: volume || undefined,
      }),
    });
    setName(""); setType(""); setVolume("");
    setSaving(false);
    setShowAdd(false);
    load();
  }

  return (
    <main className="page">
      <h2 className="section-title" style={{ marginTop: 0 }}>
        Clients {!loading && <span style={{ color: "var(--gray-500)", fontWeight: 400, fontSize: 16 }}>({accounts.length})</span>}
      </h2>

      <button className="btn" style={{ marginBottom: 20 }} onClick={() => setShowAdd(!showAdd)}>
        {showAdd ? "Cancel" : "+ Add existing client"}
      </button>

      {showAdd && (
        <div className="card" style={{ maxWidth: 420 }}>
          <div className="field-group" style={{ maxWidth: "none" }}>
            <label className="field-label">Business name</label>
            <input className="field-input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field-group" style={{ maxWidth: "none" }}>
            <label className="field-label">Category (optional)</label>
            <input className="field-input" value={type} onChange={(e) => setType(e.target.value)} placeholder="e.g. restaurant" />
          </div>
          <div className="field-group" style={{ maxWidth: "none" }}>
            <label className="field-label">Pricing model</label>
            <select className="field-select" value={pricing} onChange={(e) => setPricing(e.target.value)}>
              <option value="dual">Dual pricing</option>
              <option value="fixed">Fixed rate</option>
            </select>
          </div>
          <div className="field-group" style={{ maxWidth: "none" }}>
            <label className="field-label">Actual monthly card volume (optional)</label>
            <input className="field-input" type="number" value={volume} onChange={(e) => setVolume(e.target.value)} />
          </div>
          <button className="btn" disabled={saving} onClick={addClient}>
            {saving ? "Saving..." : "Save client"}
          </button>
        </div>
      )}

      {loading ? (
        <p>Loading...</p>
      ) : accounts.length === 0 ? (
        <p style={{ color: "var(--gray-500)" }}>
          No clients yet -- add existing ones above, or close a lead from the Leads tab.
        </p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Business</th>
              <th>Category</th>
              <th>Pricing</th>
              <th>Volume</th>
              <th>Status</th>
              <th>Closed</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((a) => (
              <tr key={a.id}>
                <td>{a.lead?.businessName}</td>
                <td>{a.lead?.businessType}</td>
                <td>{a.pricingModel ?? "-"}</td>
                <td>{a.actualMonthlyVolume ? `$${a.actualMonthlyVolume.toLocaleString()}/mo` : (a.lead?.estCardVolume ? `~$${a.lead.estCardVolume.toLocaleString()}/mo (est.)` : "-")}</td>
                <td>
                  {a.status === "at_risk"
                    ? <span className="badge risk">at risk</span>
                    : a.status}
                </td>
                <td>{new Date(a.closedAt).toLocaleDateString()}</td>
                <td>
                  <ReferralForm accountId={a.id} defaultRegion={a.lead?.address?.split(",").slice(-2).join(",").trim() ?? ""} onLogged={load} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <TeamSection />
    </main>
  );
}
