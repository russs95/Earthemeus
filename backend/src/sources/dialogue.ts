import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { sha256, type Edition, type Passage, type Source } from './passage.ts';

interface DialogueManifest {
  source: Source;
  file: string;
  sha256: string;
  approved_by: string[];
  excerpts: { anchor: string; title: string; speaker: string; turn: string; from: string; to: string }[];
}

/** Reads the chosen excerpts word for word. Each must fall within the turn it is credited to. */
export async function readDialogue(root: string, manifestFile = 'knowledge/founding-correction.json'): Promise<Edition> {
  const manifest = JSON.parse(await readFile(path.join(root, manifestFile), 'utf8')) as DialogueManifest;
  const text = await readFile(path.join(root, manifest.file), 'utf8');
  if (sha256(text) !== manifest.sha256) throw new Error(`${manifest.file} has changed since the excerpts were chosen. Review them, then update ${manifestFile}.`);
  const passages = manifest.excerpts.map(({ anchor, title, speaker, turn, from, to }): Passage => {
    const heading = `\n### ${speaker} · ${turn}\n`;
    const start = text.indexOf(heading);
    if (start < 0) throw new Error(`${anchor}: there is no turn ${turn} by ${speaker}.`);
    const next = /\n### (?:Russell Maier|ChatGPT) · \d+\n/.exec(text.slice(start + heading.length));
    const said = text.slice(start + heading.length, next ? start + heading.length + next.index : undefined);
    const first = said.indexOf(from);
    const last = said.indexOf(to, first);
    if (first < 0 || last < 0) throw new Error(`${anchor}: the excerpt is not in turn ${turn}.`);
    if (said.indexOf(from, first + 1) >= 0) throw new Error(`${anchor}: its opening words appear more than once in turn ${turn}.`);
    return { section: `turn-${turn}`, sectionTitle: title, anchor, kind: 'turn', speaker, url: manifest.source.url, text: said.slice(first, last + to.length) };
  });
  return { source: manifest.source, revision: `sha256-${manifest.sha256.slice(0, 16)}`, approvedBy: manifest.approved_by, passages, warnings: [] };
}
