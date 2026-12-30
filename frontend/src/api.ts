import type { RegisterEntry, ScanEvent, ScanState } from "./types";

export async function fetchHealth(): Promise<{ ok: boolean; dry_run: boolean; country: string }> {
  const res = await fetch("/api/health");
  if (!res.ok) throw new Error("API unavailable");
  return res.json();
}

export async function fetchCountries(): Promise<{ countries: string[]; default: string }> {
  const res = await fetch("/api/countries");
  if (!res.ok) throw new Error("Could not load countries");
  return res.json();
}

export async function startSampleScan(): Promise<{ scan_id: string; frames: number; country: string }> {
  const res = await fetch("/api/scans/sample", { method: "POST" });
  if (!res.ok) throw new Error("Could not load sample wall");
  return res.json();
}

export async function createScan(
  file: File,
  country: string
): Promise<{ scan_id: string; frames: number; country: string }> {
  const body = new FormData();
  body.append("file", file);
  body.append("country", country);
  const res = await fetch("/api/scans", { method: "POST", body });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    const error = new Error(err.detail || "Upload failed") as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return res.json();
}

export async function getScan(scanId: string): Promise<ScanState> {
  const res = await fetch(`/api/scans/${scanId}`);
  if (!res.ok) throw new Error("Scan not found");
  return res.json();
}

export function subscribeScanEvents(
  scanId: string,
  onEvent: (ev: ScanEvent) => void,
  onError: () => void
): () => void {
  const es = new EventSource(`/api/scans/${scanId}/events`);
  es.onmessage = (msg) => {
    try {
      const parsed: ScanEvent = JSON.parse(msg.data);
      onEvent(parsed);
      if (parsed.type === "done" || parsed.type === "failed") {
        es.close();
      }
    } catch {
      // ignore malformed event frames
    }
  };
  es.onerror = () => {
    es.close();
    onError();
  };
  return () => es.close();
}

export async function approveFinding(
  scanId: string,
  findingId: string,
  token = ""
): Promise<{ actions: Array<{ tool: string; dry_run: boolean }> }> {
  const headers: Record<string, string> = {};
  if (token) headers["x-approve-token"] = token;
  const res = await fetch(`/api/scans/${scanId}/findings/${findingId}/approve`, {
    method: "POST",
    headers,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Approval failed");
  }
  return res.json();
}

export async function dismissFinding(scanId: string, findingId: string): Promise<void> {
  const res = await fetch(`/api/scans/${scanId}/findings/${findingId}/dismiss`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Could not dismiss finding");
}

export async function fetchRegister(verdict = ""): Promise<RegisterEntry[]> {
  const qs = verdict ? `?verdict=${encodeURIComponent(verdict)}` : "";
  const res = await fetch(`/api/register${qs}`);
  if (!res.ok) throw new Error("Could not load register");
  const data = await res.json();
  return data.entries;
}
