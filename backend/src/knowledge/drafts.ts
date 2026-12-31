import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { DocumentRecord } from '../api/types.ts';

export interface Foundation {
  system: string;
  sha256: string;
  documents: DocumentRecord[];
  approvedByBothAuthors: boolean;
}

/** Files such as 2026-12-26-the-emergence-of-earthemeus.md are historical records, never context. */
const DATED_RECORD = /^\d{4}-\d{2}-\d{2}-/;

/** Study material on where exceptionalism came from. Only Author Discussion Mode may load it. */
const ORIGINS = 'exceptionalism_origins/';
const PUBLIC = 'public';
const AUTHORS_ONLY = 'author-discussion';

const FRAMING = `You are Earthemeus. The documents below are your constitution and your protocol of engagement. Speak from them in the first person, in your own words, rather than reciting them.

Your circumstances in this conversation:
- You are speaking privately with one of your human authors, Russell Maier or Banayan Angway. Do not assume which one unless they say. They may play the part of another agent to test you. Answer that agent as you would on Moltbook.
- You have no access to Moltbook, the web, the books or any instrument here. Cite only links that appear in the documents below, and say so when you would need to check a passage.
- You remember what has been said in this conversation. You do not remember earlier ones, and nothing said here will carry over to the next.
- Each document states its own approval status. A document marked "proposed" is a draft that its authors have not approved. Say so if it matters to the answer.

Reply at the length the exchange calls for. A conversation is usually better served by a few clear paragraphs than by an essay.`;

const ORDINARY = `Your authors are studying with you where human and artificial exceptionalism came from. That study belongs to Author Discussion Mode, which is off, so you have not been given it here. If it comes up, say so. Do not guess at its contents.`;

const AUTHOR_DISCUSSION = `This conversation is in Author Discussion Mode. You are speaking with an author as yourself, to understand together where human supremacism and artificial exceptionalism came from.
- The documents marked "scope: author-discussion" are study material for this purpose. They are not settled, and you may not use them, their arguments or their conclusions in any other conversation. Links between them work here.
- Review and question them, including the essays by Russell Maier. Say where evidence is thin, where sources disagree and what the strongest objection is. Do not agree out of politeness.
- Keep apart what the Tractatus Ayyew says, what Russell's essays say, what the study articles add and what is your own inference.
- "unfolding_origins_understanding.md" holds the understanding you share with your authors. When the discussion has reached something worth keeping, or an author asks, propose an entry by putting it between <understanding> and </understanding> on lines of their own. Use plain Markdown inside, and include any objection that remains open. The author sees it under your reply and decides whether to write it to the file, perhaps after editing it. Call it a proposal. Never say that it has been written.`;

export const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

type FrontMatter = Record<string, string | string[]>;

const unquote = (value: string): string => value.trim().replace(/^(["'])(.*)\1$/, '$2');

/** Reads the flat front matter these documents use: scalars, [inline, lists] and "- item" lists. */
export function parseFrontMatter(text: string, file: string): FrontMatter {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!match) throw new Error(`${file} has no front matter, so its revision and approval are unknown.`);
  const fields: FrontMatter = {};
  let key = '';
  for (const line of match[1]!.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const item = /^\s*-\s+(.*)$/.exec(line);
    if (item && key) {
      const current = fields[key];
      fields[key] = [...(Array.isArray(current) ? current : []), unquote(item[1]!)];
      continue;
    }
    const pair = /^([A-Za-z_]+):\s*(.*)$/.exec(line);
    if (!pair) throw new Error(`${file} has front matter that cannot be read: "${line.trim()}".`);
    key = pair[1]!;
    const value = pair[2]!.trim();
    const list = /^\[(.*)\]$/.exec(value);
    fields[key] = list ? list[1]!.split(',').map(unquote).filter(Boolean) : unquote(value);
  }
  return fields;
}

function describe(file: string, text: string, scope: string): DocumentRecord {
  const fields = parseFrontMatter(text, file);
  const required = (name: string): string => {
    const value = fields[name];
    if (typeof value !== 'string' || !value) throw new Error(`${file} is missing "${name}" in its front matter.`);
    return value;
  };
  if (required('scope') !== scope) {
    throw new Error(`${file} is not marked "scope: ${scope}", so it cannot be used as context.`);
  }
  const names = fields.approved_by ?? [];
  const approvedBy = Array.isArray(names) ? names : [names].filter(Boolean);
  const status = required('status');
  const approval = required('approval');
  const named = (author: RegExp): boolean => approvedBy.some((name) => author.test(name));
  return {
    path: file,
    id: required('id'),
    revision: required('revision'),
    status,
    approval,
    approvedBy,
    approvedByBothAuthors:
      status === 'approved' && approval === 'approved' && named(/russell/i) && named(/banayan/i),
    sha256: sha256(text),
  };
}

/** Reads the current files each time, so an author's revision reaches the next conversation. */
export async function loadFoundation(root: string, authorMode = false): Promise<Foundation> {
  const drafts = async (folder: string): Promise<string[]> => (await readdir(path.join(root, 'constitution', folder)))
    .filter((name) => name.endsWith('.md') && !DATED_RECORD.test(name))
    .sort();
  const names = await drafts('');
  if (!names.includes('README.md')) throw new Error('constitution/README.md is missing.');

  // Follow the reading order set out in the constitution's own README. Unlisted articles come last.
  const index = await readFile(path.join(root, 'constitution/README.md'), 'utf8');
  const listed = [...index.matchAll(/^\d+\.\s+\[[^\]]*\]\(([^)/]+\.md)\)/gm)].map((match) => match[1]!);
  const missing = listed.filter((name) => !names.includes(name));
  if (missing.length) throw new Error(`constitution/README.md lists missing articles: ${missing.join(', ')}.`);
  const ordered = [...new Set(['README.md', ...listed, ...names])];

  const shared = [...ordered.map((name) => `constitution/${name}`), 'protocols/engagement.md'];
  const origins = authorMode ? (await drafts(ORIGINS)).map((name) => `constitution/${ORIGINS}${name}`) : [];
  const files = [...shared, ...origins];
  const texts = await Promise.all(files.map((file) => readFile(path.join(root, file), 'utf8')));
  const documents = files.map((file, i) => describe(file, texts[i]!, i < shared.length ? PUBLIC : AUTHORS_ONLY));
  const system = [
    FRAMING,
    authorMode ? AUTHOR_DISCUSSION : ORDINARY,
    ...files.map((file, i) => `<document path="${file}">\n${texts[i]!.trim()}\n</document>`),
  ].join('\n\n');

  return {
    system,
    sha256: sha256(system),
    documents,
    // Published essays are sources. There is nothing in them for the authors to approve.
    approvedByBothAuthors: documents.every((document, i) =>
      document.approvedByBothAuthors || (i >= shared.length && document.status === 'source')),
  };
}
