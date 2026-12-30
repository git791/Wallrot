import { useCallback, useEffect, useState } from "react";
import { fetchCountries, fetchHealth, getScan, startSampleScan } from "./api";
import { Capture } from "./components/Capture";
import { FindingDetail } from "./components/FindingDetail";
import { Landing } from "./components/Landing";
import { Register } from "./components/Register";
import { ReviewWall } from "./components/ReviewWall";
import { Scanning } from "./components/Scanning";
import type { Finding, ScanState } from "./types";

type View = "landing" | "capture" | "scanning" | "review" | "finding" | "register";

export function App() {
  const [view, setView] = useState<View>("landing");
  const [dryRun, setDryRun] = useState(true);
  const [countries, setCountries] = useState<string[]>(["US", "AU", "GB", "IN"]);
  const [defaultCountry, setDefaultCountry] = useState("US");
  const [scanId, setScanId] = useState<string | null>(null);
  const [frameCount, setFrameCount] = useState(1);
  const [scan, setScan] = useState<ScanState | null>(null);
  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null);
  const [sampleBusy, setSampleBusy] = useState(false);

  useEffect(() => {
    fetchHealth().then((h) => setDryRun(h.dry_run)).catch(() => {});
    fetchCountries()
      .then((c) => {
        setCountries(c.countries);
        setDefaultCountry(c.default);
      })
      .catch(() => {});
  }, []);

  const refreshScan = useCallback(async (id: string) => {
    const data = await getScan(id);
    setScan(data);
    setSelectedFinding((prev) => (prev ? data.findings.find((f) => f.id === prev.id) || null : null));
  }, []);

  async function handleTrySample() {
    setSampleBusy(true);
    try {
      const res = await startSampleScan();
      setScanId(res.scan_id);
      setFrameCount(res.frames);
      await refreshScan(res.scan_id);
      setView("review");
    } finally {
      setSampleBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b" style={{ borderColor: "rgb(18 40 58 / 0.12)", background: "var(--paper)" }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setView("landing")}
            className="flex items-center gap-2 font-semibold text-lg cursor-pointer"
            style={{ fontFamily: "var(--font-display)" }}
          >
            <span className="w-3 h-3 rounded-full inline-block" style={{ background: "var(--red-pencil)" }} />
            Wallrot
          </button>

          <nav className="flex items-center gap-2 sm:gap-4 text-sm" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => setView("capture")}
              className="px-3 py-2 rounded min-h-[44px] cursor-pointer font-medium"
              style={{ background: view === "capture" ? "var(--linen)" : "transparent" }}
            >
              Scan
            </button>
            {scan && (
              <button
                type="button"
                onClick={() => setView("review")}
                className="px-3 py-2 rounded min-h-[44px] cursor-pointer font-medium"
                style={{ background: view === "review" || view === "finding" ? "var(--linen)" : "transparent" }}
              >
                Current wall
              </button>
            )}
            <button
              type="button"
              onClick={() => setView("register")}
              className="px-3 py-2 rounded min-h-[44px] cursor-pointer font-medium"
              style={{ background: view === "register" ? "var(--linen)" : "transparent" }}
            >
              Register
            </button>
            {dryRun && (
              <span
                className="hidden sm:inline-block px-2 py-0.5 rounded text-xs font-mono"
                style={{ background: "var(--linen)", color: "var(--ink-soft)" }}
              >
                DRY RUN
              </span>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {view === "landing" && (
          <Landing
            onTrySample={handleTrySample}
            onStartScan={() => setView("capture")}
            sampleBusy={sampleBusy}
          />
        )}
        {view === "capture" && (
          <Capture
            countries={countries}
            defaultCountry={defaultCountry}
            onCreated={(id, count) => {
              setScanId(id);
              setFrameCount(count);
              setView("scanning");
            }}
            onTrySample={handleTrySample}
          />
        )}
        {view === "scanning" && scanId && (
          <Scanning
            scanId={scanId}
            frameCount={frameCount}
            onComplete={async () => {
              await refreshScan(scanId);
              setView("review");
            }}
          />
        )}
        {view === "review" && scan && (
          <ReviewWall
            scan={scan}
            onSelectFinding={(f) => {
              setSelectedFinding(f);
              setView("finding");
            }}
            onNewScan={() => setView("capture")}
          />
        )}
        {view === "finding" && scanId && selectedFinding && (
          <FindingDetail
            scanId={scanId}
            finding={selectedFinding}
            dryRun={dryRun}
            onBack={() => setView("review")}
            onUpdated={() => refreshScan(scanId)}
          />
        )}
        {view === "register" && <Register />}
      </main>

      <footer className="border-t py-6 text-xs" style={{ borderColor: "rgb(18 40 58 / 0.1)", color: "var(--ink-soft)" }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap justify-between gap-2">
          <span>Wallrot gives no medical or legal advice. Always check the linked official source.</span>
          <span>Powered by Nebius Token Factory, Tavily &amp; Composio</span>
        </div>
      </footer>
    </div>
  );
}
