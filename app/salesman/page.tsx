"use client";

import { useEffect, useState } from "react";

export default function SalesmanPage() {
  const [drafts, setDrafts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");
  const [refining, setRefining] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/drafts");
    const data = await res.json();
    setDrafts(data.drafts ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function decide(id: string, decision: "approved" | "rejected") {
    await fetch(`/api/drafts/${id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (selected === id) setSelected(null);
    load();
  }

  async function refine(draftId: string) {
    if (!instruction.trim()) return;
    setRefining(true);
    await fetch("/api/drafts/regenerate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draftId, instruction }),
    });
    setInstruction("");
    setRefining(false);
    load();
  }

  const active = drafts.find((d) => d.id === selected);

  return (
    <main className="page">
      <h2 className="section-title" style={{ marginTop: 0 }}>Salesman</h2>
      <p style={{ color: "var(--gray-500)", marginBottom: 24 }}>
        Every draft here reads like it was written by someone who looked at that
        specific business, because it was -- built from proven persuasion
        frameworks plus the actual data found on each lead. Nothing sends until
        you approve it.
      </p>

      {loading ? (
        <p>Loading...</p>
      ) : drafts.length === 0 ? (
        <p style={{ color: "var(--gray-500)" }}>No drafts pending review.</p>
      ) : (
        <div style={{ display: "flex", gap: 20 }}>
          <div style={{ flex: "0 0 320px" }}>
            {drafts.map((d) => (
              <div
                key={d.id}
                className={`card ${selected === d.id ? "selected" : ""}`}
                style={{ cursor: "pointer", padding: 14 }}
                onClick={() => setSelected(d.id)}
              >
                <div style={{ fontWeight: 600, fontSize: 14 }}>{d.lead?.businessName}</div>
                <div style={{ fontSize: 12, color: "var(--gray-500)", marginTop: 4 }}>{d.subject}</div>
                {d.lead?.priority && <span className={`pill priority-${d.lead.priority}`} style={{ marginTop: 6 }}>{d.lead.priority}</span>}
              </div>
            ))}
          </div>

          <div style={{ flex: 1 }}>
            {active ? (
              <div className="card">
                <div className="field-label">Subject</div>
                <p style={{ fontWeight: 600, marginTop: 0 }}>{active.subject}</p>
                <div className="field-label">Body</div>
                <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{active.body}</p>

                <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                  <button className="btn" onClick={() => decide(active.id, "approved")}>Approve</button>
                  <button className="btn secondary" onClick={() => decide(active.id, "rejected")}>Reject</button>
                </div>

                <div style={{ marginTop: 20, borderTop: "1px solid var(--gray-200)", paddingTop: 16 }}>
                  <div className="field-label">Refine this draft</div>
                  <div className="chat-input-row" style={{ padding: 0, border: "none" }}>
                    <input
                      className="field-input"
                      placeholder="e.g. make this more casual, lead with the fee-pain angle instead"
                      value={instruction}
                      onChange={(e) => setInstruction(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && refine(active.id)}
                    />
                    <button className="btn" disabled={refining} onClick={() => refine(active.id)}>
                      {refining ? "..." : "Revise"}
                    </button>
                  </div>
                  <p style={{ fontSize: 12, color: "var(--gray-500)", marginTop: 8 }}>
                    Creates a new version for review -- the original stays untouched.
                  </p>
                </div>
              </div>
            ) : (
              <p style={{ color: "var(--gray-500)" }}>Select a draft on the left to review it.</p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
