import { useRef, useState } from "react";
import { createScan } from "../api";

interface Props {
  countries: string[];
  defaultCountry: string;
  onCreated: (scanId: string, frameCount: number) => void;
  onTrySample: () => void;
}

const COUNTRY_NAMES: Record<string, string> = {
  US: "United States (heart.org, cdc.gov, osha.gov…)",
  AU: "Australia (healthdirect.gov.au, anzcor.org…)",
  GB: "United Kingdom (nhs.uk, resus.org.uk, gov.uk…)",
  IN: "India (mohfw.gov.in, 112.gov.in, india.gov.in…)",
};

export function Capture({ countries, defaultCountry, onCreated, onTrySample }: Props) {
  const [country, setCountry] = useState(defaultCountry);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Choose a photo or short video first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await createScan(file, country);
      onCreated(res.scan_id, res.frames);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      const status = (err as { status?: number }).status;
      if (status === 429) {
        setError("The demo scanner is busy or rate-limited right now. Try the sample wall or wait a moment.");
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="font-semibold" style={{ fontSize: "var(--step-2)" }}>
          Scan a wall
        </h1>
        <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
          Upload a corridor video (up to 180 s, 80 MB) or a clear photo of one or more notices.
        </p>
      </div>

      <form onSubmit={submit} className="pin-card p-6 space-y-5">
        <div>
          <label htmlFor="country-select" className="block text-sm font-semibold mb-1.5">
            Country (official source allowlist)
          </label>
          <select
            id="country-select"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="w-full px-3 py-2.5 rounded border text-sm min-h-[44px]"
            style={{ borderColor: "rgb(18 40 58 / 0.25)", background: "var(--paper)" }}
          >
            {countries.map((c) => (
              <option key={c} value={c}>
                {COUNTRY_NAMES[c] || c}
              </option>
            ))}
          </select>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) setFile(dropped);
          }}
          className="border-2 border-dashed rounded-lg p-8 text-center space-y-3"
          style={{ borderColor: "rgb(18 40 58 / 0.25)", background: "var(--linen)" }}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/*,video/*"
            capture="environment"
            className="sr-only"
            id="wall-file"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          <p className="font-medium">
            {file ? `Selected: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)` : "Drop a photo or video here"}
          </p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="px-4 py-2.5 rounded font-semibold border min-h-[44px] cursor-pointer"
            style={{ background: "var(--card)", borderColor: "var(--ink)" }}
          >
            Choose photo or video
          </button>
        </div>

        <ul className="text-xs space-y-1 list-disc pl-5" style={{ color: "var(--ink-soft)" }}>
          <li>Film slowly, straight-on, with numbers and fine print readable.</li>
          <li>Avoid faces and handwritten personal details.</li>
          <li>Frames are sent to Nebius Token Factory for reading; claim text shapes Tavily searches.</li>
        </ul>

        {error && (
          <div
            role="alert"
            className="p-3 rounded text-sm border"
            style={{ color: "var(--red-pencil)", borderColor: "var(--red-pencil)", background: "rgb(166 61 34 / 0.08)" }}
          >
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onTrySample}
            className="text-sm underline min-h-[44px] px-2 cursor-pointer"
            style={{ color: "var(--ink-soft)" }}
          >
            Or open the preloaded sample wall
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded font-semibold text-white min-h-[44px] cursor-pointer disabled:opacity-60"
            style={{ background: "var(--ink)" }}
          >
            {busy ? "Uploading…" : "Start check"}
          </button>
        </div>
      </form>
    </div>
  );
}
