import { useEffect, useState } from "react";
import { fetchRegister } from "../api";
import type { RegisterEntry } from "../types";
import { StatusBadge } from "./StatusBadge";

export function Register() {
  const [entries, setEntries] = useState<RegisterEntry[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchRegister(filter)
      .then(setEntries)
      .finally(() => setLoading(false));
  }, [filter]);

  function exportCsv() {
    const header = ["checked_at", "recheck_at", "country", "notice_title", "verdict", "claim_text", "quote", "source_url"];
    const rows = entries.map((e) =>
      header.map((k) => `"${String(e[k as keyof RegisterEntry] ?? "").replace(/"/g, '""')}"`).join(",")
    );
    const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "wallrot-register.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-semibold" style={{ fontSize: "var(--step-2)" }}>
            Notice Register
          </h1>
          <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
            Approved checks and 180-day re-check dates, persisted across restarts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter by verdict"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="px-3 py-2 rounded border text-sm min-h-[44px]"
            style={{ borderColor: "rgb(18 40 58 / 0.25)", background: "var(--card)" }}
          >
            <option value="">All verdicts</option>
            <option value="outdated">Outdated</option>
            <option value="current">Current</option>
          </select>
          <button
            type="button"
            onClick={exportCsv}
            disabled={entries.length === 0}
            className="px-4 py-2 rounded font-semibold border text-sm min-h-[44px] cursor-pointer disabled:opacity-50"
            style={{ borderColor: "var(--ink)", background: "var(--card)" }}
          >
            Export CSV
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm" style={{ color: "var(--ink-soft)" }}>Loading register…</p>
      ) : entries.length === 0 ? (
        <div className="pin-card p-8 text-center text-sm" style={{ color: "var(--ink-soft)" }}>
          No approved notices yet. Open a scan and approve a finding to log it here.
        </div>
      ) : (
        <div className="pin-card overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b text-xs font-mono uppercase" style={{ borderColor: "rgb(18 40 58 / 0.12)", color: "var(--ink-soft)" }}>
                <th className="p-3">Notice</th>
                <th className="p-3">Verdict</th>
                <th className="p-3">Country</th>
                <th className="p-3">Checked</th>
                <th className="p-3">Re-check</th>
                <th className="p-3">Source</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id} className="border-b last:border-b-0" style={{ borderColor: "rgb(18 40 58 / 0.08)" }}>
                  <td className="p-3 font-medium">
                    <div>{e.notice_title}</div>
                    <div className="text-xs line-clamp-1" style={{ color: "var(--ink-soft)" }}>{e.claim_text}</div>
                  </td>
                  <td className="p-3"><StatusBadge verdict={e.verdict} /></td>
                  <td className="p-3 font-mono text-xs">{e.country}</td>
                  <td className="p-3 font-mono text-xs">{e.checked_at}</td>
                  <td className="p-3 font-mono text-xs">{e.recheck_at}</td>
                  <td className="p-3 text-xs">
                    {e.source_url && (
                      <a href={e.source_url} target="_blank" rel="noreferrer" className="underline">
                        Source ↗
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
