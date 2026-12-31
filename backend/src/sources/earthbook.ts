import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parse, type DefaultTreeAdapterTypes as Tree } from 'parse5';
import { sha256, type Edition, type Passage, type Source } from './passage.ts';

export interface EarthbookManifest {
  source: Source;
  repository: string;
  commit: string;
  approved_by: string[];
  chapters: { file: string; title: string; sha256: string }[];
}

type Node = Tree.Node;
type Element = Tree.Element;
const isElement = (node: Node): node is Element => 'tagName' in node;
const childrenOf = (node: Node): Node[] => ('childNodes' in node ? node.childNodes : []);
const attribute = (node: Element, name: string): string => node.attrs.find((a) => a.name === name)?.value ?? '';
const classes = (node: Element): string[] => attribute(node, 'class').split(/\s+/);

/** Anything that starts a new block. Text in the innermost of these is one passage. */
const BLOCKS = new Set(['p', 'li', 'ul', 'ol', 'blockquote', 'figure', 'figcaption', 'div', 'section', 'article', 'header', 'footer', 'table', 'hr']);
const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const digits = (text: string): string => [...text].map((c) => (SUPERSCRIPTS.includes(c) ? SUPERSCRIPTS.indexOf(c) : c)).join('').replace(/\D/g, '');
/** Headings in these chapters are hidden labels for screen readers, not the authors' text. */
const IGNORED = new Set(['script', 'style', 'template', 'noscript', 'nav', 'svg', 'button', 'h1', 'h2', 'h3', 'h4']);
/** A note's marker, such as ⁴⁷, links to #footnotes. The note itself is kept as its own passage. */
const isMarker = (node: Element): boolean => node.tagName === 'a' && attribute(node, 'href') === '#footnotes';
const isHidden = (node: Element): boolean =>
  IGNORED.has(node.tagName) || classes(node).some((name) => name === 'visually-hidden' || name === 'footnote-section') || /display:\s*none/.test(attribute(node, 'style'));

function textOf(node: Node): string {
  if (node.nodeName === '#text') return (node as Tree.TextNode).value;
  if (isElement(node)) {
    if (node.tagName === 'br') return ' ';
    if (isMarker(node) || isHidden(node)) return '';
  }
  return childrenOf(node).map(textOf).join('');
}
/** Only runs of white space change, since HTML shows them as one space. */
const wordsOf = (node: Node): string => textOf(node).replace(/\s+/g, ' ').trim();

function* elements(node: Node): Generator<Element> {
  for (const child of childrenOf(node)) {
    if (isElement(child)) yield child;
    yield* elements(child);
  }
}

/** Reads one chapter page: its paragraphs in order, then its notes. */
export function readChapter(html: string, file: string, title: string, base: string): { passages: Passage[]; warnings: string[] } {
  const all = [...elements(parse(html))];
  const newer = all.filter((e) => e.tagName === 'article' && classes(e).includes('chapter-article'));
  // One chapter still uses the Earthbook's earlier layout.
  const roots = newer.length ? newer : all.filter((e) => attribute(e, 'id') === 'ct-main');
  const warnings: string[] = [];
  const passages: Passage[] = [];
  const seen = new Set<string>();
  /** Which paragraph each note's number appears in. */
  const markers = new Map<string, string>();
  let last = '';
  let unnamed = 0;

  const add = (kind: 'paragraph' | 'note', id: string, text: string, noteTo?: string): string => {
    // A paragraph without its own anchor is named after the one before, and links there.
    let anchor = id;
    if (!id) {
      unnamed += 1;
      anchor = `${last || 'top'}+${unnamed}`;
      warnings.push(`${file}: no anchor on “${text.slice(0, 50)}”, so it is cited as ${anchor}`);
    } else if (seen.has(id)) {
      for (let n = 2; seen.has(anchor); n++) anchor = `${id}~${n}`;
      warnings.push(`${file}: anchor ${id} is used twice, so the later one is cited as ${anchor}`);
    }
    if (kind === 'paragraph' && id) [last, unnamed] = [anchor, 0];
    seen.add(anchor);
    const target = (noteTo ?? (id || last)).replace(/([+~]\d+)+$/, '');
    passages.push({ section: file, sectionTitle: title, anchor, kind, ...(noteTo && { noteTo }), url: `${base}${file}${target && `#${target}`}`, text });
    return anchor;
  };

  const isBlock = (node: Node): boolean => isElement(node) && (BLOCKS.has(node.tagName) || [...elements(node)].some((e) => BLOCKS.has(e.tagName)));
  const take = (id: string, nodes: Node[]): void => {
    const text = nodes.map(textOf).join('').replace(/\s+/g, ' ').trim();
    // Captions appear twice, once for each colour theme.
    if (!text || passages.some((p) => p.text === text)) return;
    const anchor = add('paragraph', id, text);
    for (const node of nodes) {
      for (const e of isElement(node) ? [node, ...elements(node)] : []) if (isMarker(e)) markers.set(digits(childrenOf(e).map(textOf).join('')), anchor);
    }
  };
  const walk = (node: Node): void => {
    if (isElement(node) && isHidden(node)) return;
    // Text beside a block, rather than inside one, is a passage of its own.
    let run: Node[] = [];
    let id = isElement(node) ? attribute(node, 'id') : '';
    const flush = (): void => {
      if (run.map(textOf).join('').trim()) { take(id, run); id = ''; }
      run = [];
    };
    for (const child of childrenOf(node)) {
      if (!isBlock(child)) { run.push(child); continue; }
      flush();
      walk(child);
    }
    flush();
  };
  roots.forEach(walk);
  if (!passages.length) throw new Error(`${file} has no paragraphs that could be read. Its layout may have changed.`);

  const paragraphs = new Set(seen);
  for (const note of all.filter((e) => classes(e).includes('footnote'))) {
    const inside = [...elements(note)];
    const part = (name: string) => inside.find((e) => classes(e).includes(name));
    const number = part('footnote-number');
    const body = part('footnote-text');
    if (!number || !body) { warnings.push(`${file}: a note could not be read: “${wordsOf(note).slice(0, 60)}”`); continue; }
    const n = digits(wordsOf(number));
    // The number in the text is the surer guide. Many of the notes' own links lead nowhere.
    const link = attribute(note, 'href').replace(/^#/, '');
    const target = markers.get(n) ?? (paragraphs.has(link) ? link : undefined);
    if (!target) warnings.push(`${file}: note ${n} could not be matched to a paragraph (its link is #${link})`);
    add('note', `note-${n}`, wordsOf(body), target ?? 'footnotes');
  }
  return { passages, warnings };
}

async function chapterFile(manifest: EarthbookManifest, cache: string, { file, sha256: expected }: { file: string; sha256: string }): Promise<string> {
  if (!/^[a-z0-9-]+\.html$/.test(file) || !/^[0-9a-f]{40}$/.test(manifest.commit)) throw new Error(`The manifest entry for ${file} is not usable.`);
  const saved = path.join(cache, manifest.commit, file);
  const kept = await readFile(saved).catch(() => undefined);
  if (kept && sha256(kept) === expected) return kept.toString('utf8');
  const url = `https://raw.githubusercontent.com/${manifest.repository}/${manifest.commit}/en/${file}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${url} returned ${response.status}.`);
  const content = Buffer.from(await response.arrayBuffer());
  if (sha256(content) !== expected) throw new Error(`${file} is not the file that was reviewed. Its SHA-256 differs from knowledge/earthbook.json.`);
  await mkdir(path.dirname(saved), { recursive: true, mode: 0o700 });
  await writeFile(saved, content, { mode: 0o600 });
  return content.toString('utf8');
}

/** Reads only the chapters named in the manifest, at its commit, and only if each file matches its hash. */
export async function readEarthbook(root: string, cache: string): Promise<Edition> {
  const manifest = JSON.parse(await readFile(path.join(root, 'knowledge/earthbook.json'), 'utf8')) as EarthbookManifest;
  const pages = await Promise.all(manifest.chapters.map((chapter) => chapterFile(manifest, cache, chapter)));
  const read = manifest.chapters.map(({ file, title }, i) => readChapter(pages[i]!, file, title, manifest.source.url));
  return {
    source: manifest.source,
    revision: manifest.commit,
    approvedBy: manifest.approved_by,
    passages: read.flatMap(({ passages }) => passages),
    warnings: read.flatMap(({ warnings }) => warnings),
  };
}
