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

/** 'off' means no database is set up, so conversations are saved as files alone. */
export type DatabaseState = 'ready' | 'unavailable' | 'off';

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
  database: DatabaseState;
}

export interface Conversation {
  id: string;
  provenance: Provenance;
  /** Fixed when the conversation starts. False for a test conversation. */
  inDatabase: boolean;
  /** Fixed when the conversation starts. Only then is she given the study of exceptionalism's origins. */
  authorMode: boolean;
}

export interface EntryRecord {
  file: string;
  revision: string;
}

export interface ReplyRecord {
  callId: string;
  at: string;
  model: string;
  outcome: Outcome;
  costUsd: number;
  /** Where the exchange was saved, or null if it could not be. */
  savedTo: string | null;
  /** Null when this conversation is kept out of the database. */
  savedInDatabase: boolean | null;
}

/** One JSON object per line. */
export type ReplyEvent =
  | { type: 'text'; text: string }
  | { type: 'done'; reply: ReplyRecord; budget: Budget }
  | { type: 'error'; message: string };
