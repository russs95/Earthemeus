// Shared with the page, so this file imports nothing.

export type Outcome = 'complete' | 'cut_off' | 'refused';

export interface DocumentRecord {
  path: string;
  id: string;
  revision: string;
  status: string;
  approval: string;
  approvedBy: string[];
  approvedByBothAuthors: boolean;
  sha256: string;
}

export interface OpenReservation {
  id: string;
  at: string;
  usd: number;
  note: string;
}

export interface Budget {
  month: string;
  limitUsd: number;
  spentUsd: number;
  reservedUsd: number;
  remainingUsd: number;
  nearLimit: boolean;
  open: OpenReservation[];
}

/** What shaped a reply. */
export interface Provenance {
  provider: string;
  model: string;
  effort: string;
  contextSha256: string;
  approvedByBothAuthors: boolean;
  documents: DocumentRecord[];
}

export interface Status {
  provenance: Provenance;
  budget: Budget;
}

export interface Conversation {
  id: string;
  provenance: Provenance;
}

export interface ReplyRecord {
  callId: string;
  at: string;
  model: string;
  outcome: Outcome;
  costUsd: number;
}

/** One JSON object per line. */
export type ReplyEvent =
  | { type: 'text'; text: string }
  | { type: 'done'; reply: ReplyRecord; budget: Budget }
  | { type: 'error'; message: string };
