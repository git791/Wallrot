export type Verdict = "outdated" | "current" | "unverifiable";

export interface Notice {
  frame: number;
  title: string;
  text: string;
  legible: boolean;
  box: [number, number, number, number];
}

export interface Claim {
  text: string;
  category: "first_aid" | "helpline" | "legal_notice" | "form_edition" | "other";
  population: "adult" | "child" | "infant" | "any";
  search_query: string;
}

export interface Judgement {
  verdict: Verdict;
  source_url: string;
  quote: string;
  reason: string;
}

export interface Finding {
  id: string;
  notice: Notice;
  claim: Claim;
  judgement: Judgement;
  approved: boolean;
}

export interface ScanState {
  scan_id: string;
  status: "running" | "done" | "failed";
  country: string;
  frames: number;
  findings: Finding[];
  dismissed: string[];
}

export interface RegisterEntry {
  id: number;
  scan_id: string;
  finding_id: string;
  checked_at: string;
  recheck_at: string;
  country: string;
  notice_title: string;
  claim_text: string;
  verdict: Verdict;
  quote: string;
  source_url: string;
  dry_run: number;
}

export interface ScanEvent {
  type: "notice" | "finding" | "error" | "done" | "failed";
  data?: unknown;
}
