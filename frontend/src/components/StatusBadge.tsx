import type { Verdict } from "../types";

const CONFIG: Record<
  Verdict,
  { label: string; color: string; bg: string; symbol: "strike" | "tick" | "question" }
> = {
  outdated: {
    label: "Outdated",
    color: "var(--red-pencil)",
    bg: "rgb(166 61 34 / 0.1)",
    symbol: "strike",
  },
  current: {
    label: "Current",
    color: "var(--moss)",
    bg: "rgb(47 107 79 / 0.1)",
    symbol: "tick",
  },
  unverifiable: {
    label: "Unverifiable",
    color: "var(--slate)",
    bg: "rgb(89 97 107 / 0.12)",
    symbol: "question",
  },
};

export function StatusBadge({ verdict }: { verdict: Verdict }) {
  const c = CONFIG[verdict];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold tracking-wide uppercase rounded"
      style={{ color: c.color, backgroundColor: c.bg }}
    >
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
        {c.symbol === "strike" && (
          <>
            <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.75" />
            <line x1="3.8" y1="12.2" x2="12.2" y2="3.8" stroke="currentColor" strokeWidth="1.75" />
          </>
        )}
        {c.symbol === "tick" && (
          <path
            d="M3.2 8.4 6.5 11.7 12.8 4.6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {c.symbol === "question" && (
          <>
            <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M6.4 6.2a1.7 1.7 0 0 1 3.2.8c0 1.1-1.6 1.3-1.6 2.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="8" cy="11.8" r="0.9" fill="currentColor" />
          </>
        )}
      </svg>
      <span>{c.label}</span>
    </span>
  );
}
