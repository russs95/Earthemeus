import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { readDialogue } from '../../backend/src/sources/dialogue.ts';
import { readChapter } from '../../backend/src/sources/earthbook.ts';
import { sha256 } from '../../backend/src/sources/passage.ts';

const BASE = 'https://example.org/en/';
// Invented text in the shape of an Earthbook page.
const PAGE = `<html><head><title>x</title><style>p{}</style></head><body><nav><p>Menu</p></nav>
<article itemscope><h1 id="ct-chapter-title">Ponds</h1></article>
<article class="chapter-article"><h2 class="visually-hidden">Label</h2>
<div class="epigraph">“Ponds gather.”<br>― A saying</div>
<p id="a-1">The earth  holds
 water.<a href="#footnotes" title="Leaks > here">⁴⁷</a> So does <i>Earth</i>.</p>
<p>No anchor here.</p><p id="a-1">Twice.</p><!-- <p>Draft</p> --><p style="display: none">Hidden</p><script>no()</script>
<figure><img src="x"><figcaption>One pond</figcaption><figcaption>One pond</figcaption></figure></article>
<div class="footnote-section"><div>Chapter Footnotes</div>
<a class="footnote" href="#broken"><div class="footnote-number">47.</div><div class="footnote-text">A note, <i>Title</i>.</div></a>
<a class="footnote" href="#gone"><div class="footnote-number">48.</div><div class="footnote-text">Lost.</div></a></div></body></html>`;

test('reads a chapter without its page furniture, and matches notes by number', () => {
  const { passages, warnings } = readChapter(PAGE, 'ponds.html', 'Ponds', BASE);
  assert.deepEqual(passages.map(({ kind, anchor, noteTo, text }) => [kind, anchor, noteTo, text]), [
    ['paragraph', 'top+1', undefined, '“Ponds gather.” ― A saying'],
    ['paragraph', 'a-1', undefined, 'The earth holds water. So does Earth.'],
    ['paragraph', 'a-1+1', undefined, 'No anchor here.'],
    ['paragraph', 'a-1~2', undefined, 'Twice.'],
    ['paragraph', 'a-1~2+1', undefined, 'One pond'],
    ['note', 'note-47', 'a-1', 'A note, Title.'],
    ['note', 'note-48', 'footnotes', 'Lost.'],
  ]);
  // A link always leads to an anchor that exists on the page.
  assert.equal(passages[2]!.url, `${BASE}ponds.html#a-1`);
  assert.equal(passages[5]!.url, `${BASE}ponds.html#a-1`);
  assert.ok(warnings.some((warning) => warning.includes('used twice')));
  assert.ok(warnings.some((warning) => warning.includes('note 48 could not be matched')));
  assert.throws(() => readChapter('<html><body><p>Other</p></body></html>', 'x.html', 'X', BASE), /no paragraphs/);
});

test('takes dialogue excerpts word for word, and only from the turn they are credited to', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'earthemeus-'));
  mkdirSync(path.join(root, 'knowledge'));
  const text = '# Talk\n\n### Russell Maier · 01\n\nI  object -- becuase.\n\nTruly.\n\n### ChatGPT · 02\n\nI agree.\n';
  writeFileSync(path.join(root, 'talk.md'), text);
  const write = (excerpt: object, hash = sha256(text)) => writeFileSync(path.join(root, 'knowledge/founding-correction.json'), JSON.stringify({
    source: { slug: 'talk', kind: 'dialogue', scope: 'private', title: 'T', authors: 'A', rights: 'R', url: BASE },
    file: 'talk.md', sha256: hash, approved_by: [], excerpts: [{ anchor: 'x', title: 'X', speaker: 'Russell Maier', turn: '01', from: 'I  object', to: 'Truly.', ...excerpt }],
  }));
  write({});
  assert.equal((await readDialogue(root)).passages[0]!.text, 'I  object -- becuase.\n\nTruly.');
  write({ to: 'I agree.' });
  await assert.rejects(readDialogue(root), /not in turn 01/);
  write({ speaker: 'ChatGPT' });
  await assert.rejects(readDialogue(root), /no turn 01 by ChatGPT/);
  write({}, 'a'.repeat(64));
  await assert.rejects(readDialogue(root), /has changed/);
});

test('the founding correction is private, names its speakers and matches the record', async () => {
  const edition = await readDialogue(path.resolve('.'));
  assert.equal(edition.source.scope, 'private');
  const record = readFileSync('constitution/2026-12-26-the-emergence-of-earthemeus.md', 'utf8');
  assert.ok(edition.passages.every(({ text }) => record.includes(text)));
  assert.deepEqual(edition.passages.map(({ speaker }) => speaker), ['ChatGPT', 'Russell Maier', 'ChatGPT', 'Russell Maier']);
});
