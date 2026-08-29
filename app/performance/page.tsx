"use client";

import { useEffect, useState } from "react";

export default function PerformancePage() {
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/drafts/performance")
      .then((r) => r.json())
      .then((d) => { setRows(d.rows ?? []); setTotal(d.totalDrafted ?? 0); setLoading(false); });
  }, []);

  return (
    <main className="page">
      <h2 className="section-title" style={{ marginTop: 0 }}>Framework Performance</h2>
      <p style={{ color: "var(--gray-500)", marginBottom: 24 }}>
        Which pitch angle actually gets replies and closes -- {total} cold-open drafts logged so far.
        Numbers get meaningful once enough emails have actually been sent and
        replied to; early on, treat this as a starting signal, not a verdict.
      </p>

      {loading ? (
        <p>Loading...</p>
      ) : rows.length === 0 ? (
        <p style={{ color: "var(--gray-500)" }}>No drafts logged yet.</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Framework</th>
              <th>Sent</th>
              <th>Replied</th>
              <th>Reply rate</th>
              <th>Closed</th>
              <th>Close rate</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.framework}>
                <td>{r.framework}</td>
                <td>{r.sent}</td>
                <td>{r.replied}</td>
                <td>{r.replyRate}%</td>
                <td>{r.closed}</td>
                <td style={{ fontWeight: 600 }}>{r.closeRate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
