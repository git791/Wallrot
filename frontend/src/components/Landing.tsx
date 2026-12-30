import { Suspense, lazy, useEffect, useRef, useState } from "react";
import type { Verdict } from "../types";
import { StatusBadge } from "./StatusBadge";

const Hero = lazy(() => import("../../Hero"));

const POSTER_NOTES: {
  title: string;
  verdict: Verdict;
  printed: string;
  official: string;
  source: string;
}[] = [
  {
    title: "Fire Assembly Point",
    verdict: "current",
    printed: "Exit via Stairwell B and gather at the North Courtyard.",
    official: "Keep primary exit routes clear and assemble at the designated outdoor point.",
    source: "osha.gov",
  },
  {
    title: "988 Crisis Lifeline",
    verdict: "current",
    printed: "Call or text 988. Free, confidential, 24/7 support.",
    official: "Call or text 988. Free, confidential, available 24/7.",
    source: "988lifeline.org",
  },
  {
    title: "Choking First Aid (Adult)",
    verdict: "outdated",
    printed: "Give 5 abdominal thrusts only. Do not give back blows.",
    official: "Rescuers should perform cycles of 5 back blows followed by 5 abdominal thrusts.",
    source: "heart.org",
  },
  {
    title: "Form I-9 Notice",
    verdict: "unverifiable",
    printed: "Use edition 10/21/2019 for all new hires.",
    official: "Edition date blurred in frame; marked unverifiable until photographed closer.",
    source: "uscis.gov",
  },
];

function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function HeroFallback({
  selected,
  onSelect,
}: {
  selected: number | null;
  onSelect: (i: number) => void;
}) {
  return (
    <div
      className="w-full h-full flex items-center justify-center p-4"
      role="region"
      aria-label="Four posters pinned to a noticeboard"
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl w-full">
        {POSTER_NOTES.map((p, i) => (
          <button
            key={p.title}
            type="button"
            onClick={() => onSelect(selected === i ? -1 : i)}
            className="pin-card p-3 h-36 flex flex-col justify-between text-left cursor-pointer"
            style={{
              background: i === 1 ? "var(--sky)" : i === 3 ? "var(--highlight)" : "#FFFFFF",
              transform: selected === i ? "translateY(-8px) scale(1.03)" : undefined,
            }}
          >
            <span
              className="w-3 h-3 rounded-full mx-auto"
              style={{ background: i === 2 ? "var(--red-pencil)" : "var(--ink)" }}
            />
            <div className="space-y-1.5">
              <div className="h-2.5 w-4/5 rounded bg-[#12283A]/80" />
              <div className="h-1.5 w-3/4 rounded bg-[#12283A]/30" />
              <div className="h-1.5 w-2/3 rounded bg-[#12283A]/25" />
            </div>
            <span className="text-[11px] font-medium" style={{ color: "var(--ink-soft)" }}>
              {p.title}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

interface Props {
  onTrySample: () => void;
  onStartScan: () => void;
  sampleBusy: boolean;
}

export function Landing({ onTrySample, onStartScan, sampleBusy }: Props) {
  const progress = useRef(0);
  const storyRef = useRef<HTMLDivElement>(null);
  const [show3D, setShow3D] = useState(false);
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced && canUseWebGL()) {
      setShow3D(true);
    }
    const onScroll = () => {
      const el = storyRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(rect.height - window.innerHeight * 0.7, 1);
      const p = Math.min(Math.max(-rect.top / scrollable, 0), 1);
      progress.current = p;
      setStage(p < 0.2 ? 0 : p < 0.55 ? 1 : 2);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  function handleSelect(index: number) {
    if (index < 0 || selected === index) {
      setSelected(null);
    } else {
      setSelected(index);
    }
  }

  const captions = [
    "Click any poster to open it · move pointer to tilt.",
    "Poster #3 lifts off the wall — its choking advice was superseded.",
    "Verified against official sources. Ready for human approval.",
  ];

  const activeNote = selected !== null ? POSTER_NOTES[selected] : null;

  return (
    <div className="space-y-16 pb-16">
      <section ref={storyRef} className="pt-4 grid lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-6 space-y-10">
          <div className="space-y-5">
            <p className="text-xs uppercase tracking-[0.18em] font-semibold" style={{ color: "var(--red-pencil)" }}>
              Noticeboard Verification
            </p>
            <h1
              className="font-semibold tracking-tight leading-[1.08]"
              style={{ fontSize: "var(--step-4)" }}
            >
              Your walls are still{" "}
              <span className="relative inline-block">
                <span className="line-through decoration-[3px]" style={{ textDecorationColor: "var(--red-pencil)" }}>
                  saying it
                </span>
              </span>
              .
            </h1>
            <p className="text-lg leading-relaxed max-w-xl" style={{ color: "var(--ink-soft)" }}>
              Film a corridor. Wallrot reads every notice, checks each claim against current official sources, and
              shows the exact quote before you approve any replacement.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={onTrySample}
                disabled={sampleBusy}
                className="px-5 py-3 rounded font-semibold text-white min-h-[44px] cursor-pointer disabled:opacity-60"
                style={{ background: "var(--ink)" }}
              >
                {sampleBusy ? "Opening sample wall…" : "Try the sample wall"}
              </button>
              <button
                type="button"
                onClick={onStartScan}
                className="px-5 py-3 rounded font-semibold border min-h-[44px] cursor-pointer"
                style={{ borderColor: "var(--ink)", color: "var(--ink)", background: "var(--card)" }}
              >
                Scan your own wall
              </button>
            </div>
            <p className="text-xs" style={{ color: "var(--ink-soft)" }}>
              No signup needed for the sample wall. When unsure, Wallrot marks a claim <strong>Unverifiable</strong>.
            </p>
          </div>

          <div className="space-y-6 pt-4">
            <article className="pin-card p-5 space-y-2">
              <p className="text-xs font-mono uppercase" style={{ color: "var(--ink-soft)" }}>1. A wall you stop seeing</p>
              <h2 className="text-lg font-semibold">Four notices, one corridor</h2>
              <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
                Safety posters, crisis numbers, and forms stay pinned long after guidance changes. Walk past once with
                a phone camera; duplicate and blurry frames are dropped automatically.
              </p>
            </article>

            <article className="pin-card p-5 space-y-2">
              <p className="text-xs font-mono uppercase" style={{ color: "var(--red-pencil)" }}>2. One of these has changed</p>
              <h2 className="text-lg font-semibold">Poster #3 lifts for review</h2>
              <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
                As you scroll, the outdated notice lifts off the board. Wallrot searches only official domains for your
                country and keeps a verdict only if the exact quote appears in a fetched page.
              </p>
              <div className="pt-1 flex flex-wrap gap-2">
                <StatusBadge verdict="outdated" />
                <StatusBadge verdict="current" />
                <StatusBadge verdict="unverifiable" />
              </div>
            </article>

            <article className="pin-card p-5 space-y-2">
              <p className="text-xs font-mono uppercase" style={{ color: "var(--moss)" }}>3. You decide, then print</p>
              <h2 className="text-lg font-semibold">Human approval before any action</h2>
              <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
                Nothing is sent without you. Approving logs the check, drafts an email, schedules a 180-day re-check,
                and prints a clean replacement notice.
              </p>
            </article>
          </div>
        </div>

        <div className="lg:col-span-6 lg:sticky lg:top-20 space-y-3">
          <div className="relative h-[340px] sm:h-[420px]">
            {show3D ? (
              <Suspense fallback={<HeroFallback selected={selected} onSelect={handleSelect} />}>
                <Hero progress={progress} selected={selected} onSelect={handleSelect} />
              </Suspense>
            ) : (
              <HeroFallback selected={selected} onSelect={handleSelect} />
            )}

            {activeNote && (
              <div
                role="dialog"
                aria-label={activeNote.title}
                className="pin-card absolute inset-x-3 bottom-3 p-4 space-y-2.5"
                style={{ background: "rgba(255, 255, 255, 0.96)" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-base">{activeNote.title}</h3>
                    <span className="text-xs font-mono" style={{ color: "var(--ink-soft)" }}>
                      Source: {activeNote.source}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge verdict={activeNote.verdict} />
                    <button
                      type="button"
                      onClick={() => setSelected(null)}
                      aria-label="Close note"
                      className="px-2 py-1 rounded border text-xs cursor-pointer"
                      style={{ borderColor: "rgb(18 40 58 / 0.2)" }}
                    >
                      Close
                    </button>
                  </div>
                </div>
                <p className="text-xs" style={{ color: "var(--ink-soft)" }}>
                  <strong>Printed:</strong>{" "}
                  <span className={activeNote.verdict === "outdated" ? "line-through" : ""}>
                    {activeNote.printed}
                  </span>
                </p>
                <p className="text-xs">
                  <strong>Official:</strong>{" "}
                  <span className={activeNote.verdict !== "unverifiable" ? "evidence-highlight px-1" : ""}>
                    {activeNote.official}
                  </span>
                </p>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span
                className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full"
                style={{
                  background: stage === 1 ? "rgb(166 61 34 / 0.12)" : stage === 2 ? "rgb(47 107 79 / 0.12)" : "var(--linen)",
                  color: stage === 1 ? "var(--red-pencil)" : stage === 2 ? "var(--moss)" : "var(--ink)",
                }}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{
                    background: stage === 1 ? "var(--red-pencil)" : stage === 2 ? "var(--moss)" : "var(--ink)",
                  }}
                />
                {captions[stage]}
              </span>
              <div className="flex items-center gap-1" aria-label="Scroll story progress">
                {[0, 1, 2].map((idx) => (
                  <span
                    key={idx}
                    className="h-1.5 rounded-full transition-all"
                    style={{
                      width: stage === idx ? "20px" : "8px",
                      background: stage === idx ? "var(--red-pencil)" : "rgb(18 40 58 / 0.2)",
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 px-1" aria-label="Inspect a poster">
              {POSTER_NOTES.map((note, idx) => (
                <button
                  key={note.title}
                  type="button"
                  onClick={() => handleSelect(idx)}
                  className="text-xs px-2.5 py-1 rounded border cursor-pointer transition-colors"
                  style={{
                    background: selected === idx ? "var(--ink)" : "var(--card)",
                    color: selected === idx ? "#FFFFFF" : "var(--ink)",
                    borderColor: idx === 2 && selected !== idx ? "var(--red-pencil)" : "rgb(18 40 58 / 0.2)",
                  }}
                >
                  {note.title}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
