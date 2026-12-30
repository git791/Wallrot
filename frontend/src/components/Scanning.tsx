import { useEffect, useState } from "react";
import { getScan, subscribeScanEvents } from "../api";
import type { Finding, Notice } from "../types";
import { StatusBadge } from "./StatusBadge";

interface Props {
  scanId: string;
  frameCount: number;
  onComplete: () => void;
}

export function Scanning({ scanId, frameCount, onComplete }: Props) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<"running" | "done" | "failed">("running");

  useEffect(() => {
    const stop = subscribeScanEvents(
      scanId,
      (ev) => {
        if (ev.type === "notice" && ev.data) {
          setNotices((prev) => [...prev, ev.data as Notice]);
        } else if (ev.type === "finding" && ev.data) {
          setFindings((prev) => [...prev, ev.data as Finding]);
        } else if (ev.type === "error" && ev.data) {
          const msg = (ev.data as { error?: string }).error || "Step error";
          setErrors((prev) => [...prev, msg]);
        } else if (ev.type === "done" || ev.type === "failed") {
          setStatus(ev.type);
          if (ev.type === "done") {
            setTimeout(onComplete, 450);
          }
        }
      },
      async () => {
        try {
          const snap = await getScan(scanId);
          setStatus(snap.status);
          if (snap.status === "done") onComplete();
        } catch {
          setStatus("failed");
        }
      }
    );
    return stop;
  }, [scanId, onComplete]);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold" style={{ fontSize: "var(--step-2)" }}>
            {status === "running" ? "Checking notices…" : status === "done" ? "Scan complete" : "Scan failed"}
          </h1>
          <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
            {frameCount} sharp {frameCount === 1 ? "frame" : "frames"} queued. Findings appear as each claim is checked.
          </p>
        </div>
        {status === "done" && (
          <button
            type="button"
            onClick={onComplete}
            className="px-4 py-2.5 rounded font-semibold text-white min-h-[44px] cursor-pointer"
            style={{ background: "var(--ink)" }}
          >
            Review wall
          </button>
        )}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2" aria-label="Captured frames">
        {Array.from({ length: Math.min(frameCount, 12) }).map((_, i) => (
          <img
            key={i}
            src={`/api/scans/${scanId}/frames/${i}`}
            alt={`Captured frame ${i + 1}`}
            className="h-20 w-28 object-cover rounded border shrink-0"
            style={{ borderColor: "rgb(18 40 58 / 0.15)" }}
          />
        ))}
      </div>

      <div aria-live="polite" className="grid sm:grid-cols-2 gap-4">
        {findings.map((f) => (
          <div key={f.id} className="pin-card p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <strong className="text-sm">{f.notice.title}</strong>
              <StatusBadge verdict={f.judgement.verdict} />
            </div>
            <p className="text-xs" style={{ color: "var(--ink-soft)" }}>
              {f.claim.text}
            </p>
          </div>
        ))}
        {findings.length === 0 && notices.map((n, idx) => (
          <div key={idx} className="pin-card p-4 space-y-1">
            <strong className="text-sm">{n.title}</strong>
            <p className="text-xs" style={{ color: "var(--ink-soft)" }}>
              Notice read on frame {n.frame + 1}; checking official sources…
            </p>
          </div>
        ))}
      </div>

      {errors.length > 0 && (
        <p className="text-xs font-mono" style={{ color: "var(--ochre)" }}>
          Notes: {errors.join(", ")}
        </p>
      )}
    </div>
  );
}
