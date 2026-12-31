import { createHash } from 'node:crypto';

export interface Passage {
  section: string;
  sectionTitle: string;
  anchor: string;
  kind: 'paragraph' | 'note' | 'turn';
  speaker?: string;
  noteTo?: string;
  url: string;
  text: string;
}

export interface Source {
  slug: string;
  kind: 'book' | 'dialogue';
  scope: 'public' | 'private';
  title: string;
  authors: string;
  rights: string;
  url: string;
}

/** One revision of a source, read and ready to import. */
export interface Edition {
  source: Source;
  revision: string;
  approvedBy: string[];
  passages: Passage[];
  /** Anything a person should look at before approving. */
  warnings: string[];
}

export const sha256 = (data: string | Uint8Array): string => createHash('sha256').update(data).digest('hex');

export const digest = (passages: Passage[]): string =>
  sha256(JSON.stringify(passages.map((p) => [p.section, p.sectionTitle, p.anchor, p.kind, p.speaker ?? null, p.noteTo ?? null, p.url, p.text])));
