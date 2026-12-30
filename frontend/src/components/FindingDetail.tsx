import { useState } from "react";
import { approveFinding, dismissFinding } from "../api";
import type { Finding } from "../types";
import { StatusBadge } from "./StatusBadge";

interface Props {
  scanId: string;
  finding: Finding;
  dryRun: boolean;
  onBack: () => void;
  onUpdated: () => Promise<void>;
}

export function FindingDetail({ scanId, finding, dryRun, onBack, onUpdated }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const [actions, setActions] = useState<Array<{ tool: string; dry_run: boolean }>>([]);

  const { judgement, notice, claim } = finding;
  const canApprove = judgement.verdict !== "unverifiable" && !finding.approved;

  async function handleApprove() {
    setBusy(true);
    setError("");
    try {
      const res = await approveFinding(scanId, finding.id, token);
      setActions(res.actions);
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve");
    } finally {
      setBusy(false);
    }
  }

  async function handleDismiss() {
    setBusy(true);
    setError("");
    try {
      await dismissFinding(scanId, finding.id);
      await onUpdated();
      onBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not dismiss");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-2 rounded border text-sm min-h-[44px] cursor-pointer"
          style={{ borderColor: "rgb(18 40 58 / 0.25)", background: "var(--card)" }}
        >
          ← Back to wall
        </button>
        <StatusBadge verdict={judgement.verdict} />
      </div>

      <div className="space-y-1">
        <h1 className="font-semibold" style={{ fontSize: "var(--step-2)" }}>
          {notice.title}
        </h1>
        <p className="text-xs font-mono" style={{ color: "var(--ink-soft)" }}>
          Category: {claim.category} · Population: {claim.population}
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <section className="pin-card p-5 space-y-3" aria-label="Printed on the wall">
          <h2 className="text-xs font-mono uppercase tracking-wider" style={{ color: "var(--ink-soft)" }}>
            Printed on the wall
          </h2>
          <p
            className={`text-base leading-relaxed ${
              finding.approved && judgement.verdict === "outdated" ? "line-through decoration-2" : ""
            }`}
            style={{ textDecorationColor: "var(--red-pencil)" }}
          >
            {claim.text}
          </p>
          <details className="text-xs" style={{ color: "var(--ink-soft)" }}>
            <summary className="cursor-pointer font-medium">Full transcribed notice</summary>
            <p className="mt-2 whitespace-pre-wrap">{notice.text}</p>
          </details>
        </section>

        <section
          className="pin-card p-5 space-y-3"
          style={{ background: judgement.quote ? "var(--sky)" : "var(--card)" }}
          aria-label="Official source"
        >
          <h2 className="text-xs font-mono uppercase tracking-wider" style={{ color: "var(--ink-soft)" }}>
            Official source
          </h2>
          {judgement.quote ? (
            <blockquote className="text-base leading-relaxed font-medium">
              <span className="evidence-highlight px-1 py-0.5 rounded-sm">{judgement.quote}</span>
            </blockquote>
          ) : (
            <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
              No verifiable official quote matched this claim.
            </p>
          )}
          {judgement.reason && (
            <p className="text-xs" style={{ color: "var(--ink-soft)" }}>
              {judgement.reason}
            </p>
          )}
          {judgement.source_url && (
            <a
              href={judgement.source_url}
              target="_blank"
              rel="noreferrer"
              className="inline-block text-xs font-mono underline break-all"
              style={{ color: "var(--ink)" }}
            >
              Open official source ↗
            </a>
          )}
        </section>
      </div>

      {!dryRun && canApprove && (
        <div className="pin-card p-4 space-y-2">
          <label htmlFor="approve-token" className="block text-xs font-semibold">
            Live mode approval token (`WALLROT_APPROVE_TOKEN`)
          </label>
          <input
            id="approve-token"
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Enter approval token"
            className="w-full max-w-sm px-3 py-2 rounded border text-sm min-h-[44px]"
            style={{ borderColor: "rgb(18 40 58 / 0.25)", background: "var(--paper)" }}
          />
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3 rounded text-sm border"
          style={{ color: "var(--red-pencil)", borderColor: "var(--red-pencil)", background: "rgb(166 61 34 / 0.08)" }}
        >
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {canApprove && (
          <button
            type="button"
            disabled={busy}
            onClick={handleApprove}
            className="px-5 py-2.5 rounded font-semibold text-white min-h-[44px] cursor-pointer disabled:opacity-60"
            style={{ background: "var(--ink)" }}
          >
            {busy ? "Filing…" : "Approve & file"}
          </button>
        )}

        {finding.approved && (
          <span
            className="stamp-filed inline-block px-3 py-1.5 border-2 rounded font-mono text-xs font-bold uppercase"
            style={{ borderColor: "var(--moss)", color: "var(--moss)" }}
          >
            Filed to register
          </span>
        )}

        {finding.approved && judgement.verdict === "outdated" && (
          <a
            href={`/api/scans/${scanId}/findings/${finding.id}/replacement`}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2.5 rounded font-semibold border min-h-[44px] inline-flex items-center"
            style={{ borderColor: "var(--red-pencil)", color: "var(--red-pencil)", background: "var(--card)" }}
          >
            Open printable replacement ↗
          </a>
        )}

        {!finding.approved && (
          <button
            type="button"
            disabled={busy}
            onClick={handleDismiss}
            className="px-4 py-2.5 rounded border text-sm min-h-[44px] cursor-pointer"
            style={{ borderColor: "rgb(18 40 58 / 0.25)", background: "var(--card)" }}
          >
            Dismiss
          </button>
        )}
      </div>

      {actions.length > 0 && (
        <div className="pin-card p-4 text-xs font-mono space-y-1" style={{ color: "var(--ink-soft)" }}>
          <div className="font-semibold" style={{ color: "var(--ink)" }}>
            Actions {actions[0]?.dry_run ? "(dry-run preview)" : "(executed)"}:
          </div>
          {actions.map((a, idx) => (
            <div key={idx}>• {a.tool}</div>
          ))}
        </div>
      )}
    </div>
  );
}
