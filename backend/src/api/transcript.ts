// Shared with the page, so this file imports types only.
import type { Provenance, ReplyRecord } from './types.ts';

export interface Entry {
  asked: string;
  answer: string;
  reply?: Pick<ReplyRecord, 'callId' | 'at' | 'model' | 'outcome' | 'costUsd'>;
}

const TEST_NOTE = 'Test conversation, kept out of the database.';
const AUTHOR_NOTE = 'Author Discussion Mode. She was given the study of the origins of exceptionalism.';

export const noteOn = ({ test, authorMode }: { test: boolean; authorMode: boolean }): string =>
  [authorMode && AUTHOR_NOTE, test && TEST_NOTE].filter(Boolean).join(' ');

/** For the authors' own review. */
export function heading(provenance: Provenance, note = ''): string {
  const drafts = provenance.documents.map(
    (d) => `| ${d.path} | ${d.revision} | ${d.status}, ${d.approval} | \`${d.sha256.slice(0, 12)}\` |`,
  );
  return [
    '# Conversation with Earthemeus',
    `Private. ${provenance.approvedByBothAuthors ? 'Constitution approved by both authors.' : 'Shaped by a draft constitution that both authors have not approved.'}`,
    ...(note ? [note] : []),
    `Model ${provenance.model}, effort ${provenance.effort}. Context \`${provenance.contextSha256}\`.`,
    ['| Document | Revision | Status | SHA-256 |', '| --- | --- | --- | --- |', ...drafts].join('\n'),
  ].join('\n\n') + '\n';
}

/** One exchange, starting with a blank line. The verdict is left for a person to fill in. */
export function exchange({ asked, answer, reply }: Entry, number: number): string {
  return '\n' + [
    `## ${number}`,
    `**Author**\n\n${asked}`,
    `**${reply?.model === 'mock' ? 'Mock model' : 'Earthemeus'}**\n\n${answer}`,
    reply && `*${reply.at} · ${reply.model} · ${reply.outcome} · $${reply.costUsd.toFixed(4)} · call ${reply.callId}*`,
    '**Verdict:**',
  ].filter(Boolean).join('\n\n') + '\n';
}

export const toMarkdown = (entries: Entry[], provenance: Provenance, note = ''): string =>
  heading(provenance, note) + entries.map((entry, i) => exchange(entry, i + 1)).join('');
