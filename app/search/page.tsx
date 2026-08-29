"use client";

import { useState } from "react";

const INDUSTRIES = [
  "plumbing", "restaurant", "gas_station", "gym", "auto_shop",
  "vape_shop", "liquor_store", "laundromat",
];

function BulkImportCard() {
  const [names, setNames] = useState("");
  const [industry, setIndustry] = useState("plumbing");
  const [region, setRegion] = useState("Denver, CO");
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<any[] | null>(null);

  async function run() {
    const nameList = names.split("\n").map((n) => n.trim()).filter(Boolean);
    if (nameList.length === 0) return;
    setRunning(true);
    setResults(null);
    const res = await fetch("/api/ui/bulk-import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ names: nameList, industry, region }),
    });
    const data = await res.json();
    setResults(data.results ?? []);
    setRunning(false);
  }

  return (
    <div className="card" style={{ maxWidth: 520 }}>
      <h3 style={{ marginTop: 0, fontSize: 16 }}>Bulk import from a list</h3>
      <p style={{ fontSize: 13, color: "var(--gray-500)", marginTop: 0 }}>
        Have a list of business names from a chamber of commerce or trade
        association directory? Paste them below, one per line -- each gets
        looked up and run through the same scoring pipeline as a regular search.
      </p>
      <div className="field-group" style={{ maxWidth: "none" }}>
        <label className="field-label">Business names (one per line)</label>
        <textarea
          className="field-textarea"
          rows={6}
          value={names}
          onChange={(e) => setNames(e.target.value)}
          placeholder={"Denver Plumbing Co\nMountain View Plumbers\n..."}
        />
      </div>
      <div style={{ display: "flex", gap: 12 }}>
        <div className="field-group" style={{ maxWidth: 200 }}>
          <label className="field-label">Category</label>
          <select className="field-select" value={industry} onChange={(e) => setIndustry(e.target.value)}>
            {INDUSTRIES.map((i) => <option key={i} value={i}>{i.replace(/_/g, " ")}</option>)}
          </select>
        </div>
        <div className="field-group" style={{ maxWidth: 200 }}>
          <label className="field-label">Region</label>
          <input className="field-input" value={region} onChange={(e) => setRegion(e.target.value)} />
        </div>
      </div>
      <button className="btn" onClick={run} disabled={running}>
        {running ? "Importing..." : "Import & Score"}
      </button>

      {results && (
        <table className="data-table" style={{ marginTop: 16 }}>
          <thead><tr><th>Name</th><th>Result</th></tr></thead>
          <tbody>
            {results.map((r, i) => (
              <tr key={i}>
                <td>{r.name}</td>
                <td>{r.status === "added" ? "✓ added" : r.status === "not_found" ? "not found" : r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function SearchPage() {
  const [mode, setMode] = useState<"single" | "batch">("single");
  const [industry, setIndustry] = useState("plumbing");
  const [customIndustry, setCustomIndustry] = useState("");
  const [region, setRegion] = useState("Denver, CO");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const effectiveIndustry = customIndustry.trim() || industry;

  async function runSearch() {
    setRunning(true);
    setResult(null);
    setError(null);
    try {
      const endpoint = mode === "single" ? "/api/ui/run-search" : "/api/ui/run-batch";
      const body =
        mode === "single"
          ? { industry: effectiveIndustry, region }
          : { industry: effectiveIndustry };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Search failed");
      setResult(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }

  return (
    <main className="page">
      <h2 className="section-title" style={{ marginTop: 0 }}>New Search</h2>
      <p style={{ color: "var(--gray-500)", marginBottom: 24 }}>
        Finds independently-owned businesses matching your criteria, estimates
        their card volume, and drafts outreach -- same pipeline as before, just
        no terminal required.
      </p>

      <div className="card" style={{ maxWidth: 520 }}>
        <div className="field-group" style={{ maxWidth: "none" }}>
          <label className="field-label">Scope</label>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              className={`btn ${mode === "single" ? "" : "secondary"}`}
              onClick={() => setMode("single")}
            >
              Single region
            </button>
            <button
              className={`btn ${mode === "batch" ? "" : "secondary"}`}
              onClick={() => setMode("batch")}
            >
              Nationwide sweep (10 metros)
            </button>
          </div>
        </div>

        <div className="field-group" style={{ maxWidth: "none" }}>
          <label className="field-label">Industry</label>
          <select
            className="field-select"
            value={industry}
            onChange={(e) => { setIndustry(e.target.value); setCustomIndustry(""); }}
          >
            {INDUSTRIES.map((i) => (
              <option key={i} value={i}>{i.replace(/_/g, " ")}</option>
            ))}
          </select>
          <div style={{ marginTop: 8 }}>
            <label className="field-label">...or type any other industry</label>
            <input
              className="field-input"
              placeholder="e.g. nail_salon, dry_cleaner"
              value={customIndustry}
              onChange={(e) => setCustomIndustry(e.target.value)}
            />
          </div>
        </div>

        {mode === "single" && (
          <div className="field-group" style={{ maxWidth: "none" }}>
            <label className="field-label">Region</label>
            <input
              className="field-input"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder="City, State"
            />
          </div>
        )}

        <button className="btn" onClick={runSearch} disabled={running}>
          {running ? "Running... this can take a minute or two" : "Run Search"}
        </button>
      </div>

      {error && (
        <div className="card" style={{ borderColor: "var(--red-600)", color: "var(--red-600)" }}>
          {error}
        </div>
      )}

      {result && (
        <div className="card" style={{ borderColor: "var(--green-600)" }}>
          <strong>Done.</strong>{" "}
          {mode === "single"
            ? `Found ${result.leadsFound} leads.`
            : `Ran ${result.results?.length ?? 0} metros -- see breakdown below.`}
          {mode === "batch" && (
            <table className="data-table" style={{ marginTop: 12 }}>
              <thead><tr><th>Region</th><th>Leads found</th></tr></thead>
              <tbody>
                {result.results?.map((r: any, i: number) => (
                  <tr key={i}>
                    <td>{r.region}</td>
                    <td>{r.leadsFound ?? r.error ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <h2 className="section-title">Bulk Import</h2>
      <BulkImportCard />
    </main>
  );
}
