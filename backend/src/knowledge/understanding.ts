import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseFrontMatter } from './drafts.ts';

export const UNDERSTANDING = 'constitution/exceptionalism_origins/unfolding_origins_understanding.md';

/**
 * Adds one entry at the end and gives the file a new revision. The file is read afresh, so edits an
 * author has made by hand are kept. New words have not been approved, so any approval is withdrawn.
 */
export function addEntry(root: string, text: string, credit: string, now = new Date()): string {
  const file = path.join(root, UNDERSTANDING);
  const before = readFileSync(file, 'utf8');
  const { revision } = parseFrontMatter(before, UNDERSTANDING);
  const draft = /^(.*-draft\.)(\d+)$/.exec(String(revision));
  if (!draft) throw new Error(`${UNDERSTANDING} needs a revision such as "0.1.0-draft.1".`);
  const next = `${draft[1]}${Number(draft[2]) + 1}`;
  const date = now.toISOString().slice(0, 10);
  const end = before.indexOf('\n---', 3);
  const top = before.slice(0, end)
    .replace(/^revision:.*$/m, `revision: "${next}"`)
    .replace(/^date:.*$/m, `date: "${date}"`)
    .replace(/^status:.*$/m, 'status: proposed')
    .replace(/^approval:.*$/m, 'approval: pending')
    .replace(/^approved_by:.*(?:\n\s*-\s.*)*$/m, 'approved_by: []');
  const after = `${top}${before.slice(end).trimEnd()}\n\n### ${date} · ${credit}\n\n${text.trim()}\n`;
  // Replaced in one step, so a failure part way cannot leave half a file.
  const temporary = `${file}.${randomUUID()}.tmp`;
  writeFileSync(temporary, after);
  renameSync(temporary, file);
  return next;
}
