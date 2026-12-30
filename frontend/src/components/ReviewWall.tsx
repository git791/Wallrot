import { useMemo, useState } from "react";
import type { Finding, ScanState, Verdict } from "../types";
import { StatusBadge } from "./StatusBadge";

interface Props {
  scan: ScanState;
  onSelectFinding: (f: Finding) => void;
  onNewScan: () => void;
}

const ORDER: Record<Verdict, number> = {
  outdated: 0,
  unverifiable: 1,
  current: 2,
};

const BOX_COLOR: Record<Verdict, string> = {
  outdated: "var(--red-pencil)",
  unverifiable: "var(--slate)",
  current: "var(--moss)",
};

export function ReviewWall({ scan, onSelectFinding, onNewScan }: Props) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);

  const sorted = useMemo(() => {
    const dismissed = new Set(scan.dismissed || []);
    return [...scan.findings]
      .filter((f) => !dismissed.has(f.id))
      .sort((a, b) => ORDER[a.judgement.verdict] - ORDER[b.judgement.verdict]);
  }, [scan]);

  const frameFindings = sorted.filter((f) => f.notice.frame === frameIdx);

  if (sorted.length === 0) {
    return (
      <div className="max-w-xl mx-auto pin-card p-8 text-center space-y-4">
        <h1 className="font-semibold" style={{ fontSize: "var(--step-2)" }}>
          No legible notices found
        </h1>
        <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
          Every notice was either illegible, dismissed, or had no checkable public claims. Try a closer, straight-on
          photo.
        </p>
        <button
          type="button"
          onClick={onNewScan}
          className="px-4 py-2.5 rounded font-semibold text-white min-h-[44px] cursor-pointer"
          style={{ background: "var(--ink)" }}
        >
          Scan another wall
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-semibold" style={{ fontSize: "var(--step-2)" }}>
            Review wall ({scan.country})
          </h1>
          <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
            Sorted outdated first. Select a box or card to inspect the official quote.
          </p>
        </div>
        {scan.frames > 1 && (
          <div className="flex items-center gap-2 text-sm">
            <span>Frame:</span>
            {Array.from({ length: scan.frames }).map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setFrameIdx(i)}
                className="px-2.5 py-1 rounded border min-h-[36px] cursor-pointer"
                style={{
                  background: frameIdx === i ? "var(--ink)" : "var(--card)",
                  color: frameIdx === i ? "#fff" : "var(--ink)",
                  borderColor: "rgb(18 40 58 / 0.25)",
                }}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 pin-card p-3">
          <div className="relative w-full overflow-hidden rounded" style={{ background: "var(--linen)" }}>
            <img
              src={`/api/scans/${scan.scan_id}/frames/${frameIdx}`}
              alt={`Wall frame ${frameIdx + 1}`}
              className="w-full h-auto block"
            />
            {frameFindings.map((f) => {
              const [x0, y0, x1, y1] = f.notice.box;
              const active = hoveredId === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onSelectFinding(f)}
                  onMouseEnter={() => setHoveredId(f.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(f.id)}
                  onBlur={() => setHoveredId(null)}
                  aria-label={`${f.notice.title} — ${f.judgement.verdict}`}
                  className="absolute cursor-pointer transition-all"
                  style={{
                    left: `${x0 * 100}%`,
                    top: `${y0 * 100}%`,
                    width: `${Math.max((x1 - x0) * 100, 4)}%`,
                    height: `${Math.max((y1 - y0) * 100, 4)}%`,
                    border: `${active ? 3 : 2}px solid ${BOX_COLOR[f.judgement.verdict]}`,
                    background: active ? "rgb(255 223 168 / 0.28)" : "transparent",
                  }}
                />
              );
            })}
          </div>
        </div>

        <ul className="lg:col-span-5 space-y-3" aria-label="Findings list">
          {sorted.map((f) => {
            const active = hoveredId === f.id;
            return (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => {
                    setFrameIdx(f.notice.frame);
                    onSelectFinding(f);
                  }}
                  onMouseEnter={() => setHoveredId(f.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="w-full text-left pin-card p-4 space-y-2 cursor-pointer"
                  style={{
                    outline: active ? `2px solid ${BOX_COLOR[f.judgement.verdict]}` : undefined,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-base">{f.notice.title}</span>
                    <StatusBadge verdict={f.judgement.verdict} />
                  </div>
                  <p className="text-sm line-clamp-2" style={{ color: "var(--ink-soft)" }}>
                    {f.claim.text}
                  </p>
                  <div className="flex items-center justify-between text-xs font-mono" style={{ color: "var(--ink-soft)" }}>
                    <span>{f.claim.category.replace("_", " ")} · {f.claim.population}</span>
                    {f.approved && (
                      <span className="font-semibold" style={{ color: "var(--moss)" }}>
                        APPROVED
                      </span>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
