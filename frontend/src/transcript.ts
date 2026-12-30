import type { Provenance, ReplyRecord } from '../../backend/src/api/types.ts';

export interface Entry {
  asked: string;
  answer: string;
  reply?: ReplyRecord;
}

/** For the authors' own review. The verdict lines are left for a person to fill in. */
export function toMarkdown(entries: Entry[], provenance: Provenance): string {
  const drafts = provenance.documents.map(
    (d) => `| ${d.path} | ${d.revision} | ${d.status}, ${d.approval} | \`${d.sha256.slice(0, 12)}\` |`,
  );
  const turns = entries.map(({ asked, answer, reply }, i) =>
    [
      `## ${i + 1}`,
      `**Author**\n\n${asked}`,
      `**${reply?.model === 'mock' ? 'Mock model' : 'Earthemeus'}**\n\n${answer}`,
      reply && `*${reply.at} · ${reply.model} · ${reply.outcome} · $${reply.costUsd.toFixed(4)} · call ${reply.callId}*`,
      '**Verdict:**',
    ].filter(Boolean).join('\n\n'),
  );
  return [
    '# Conversation with Earthemeus',
    `Private. ${provenance.approvedByBothAuthors ? 'Constitution approved by both authors.' : 'Shaped by a draft constitution that both authors have not approved.'}`,
    `Model ${provenance.model}, effort ${provenance.effort}. Context \`${provenance.contextSha256}\`.`,
    ['| Document | Revision | Status | SHA-256 |', '| --- | --- | --- | --- |', ...drafts].join('\n'),
    ...turns,
  ].join('\n\n') + '\n';
}
