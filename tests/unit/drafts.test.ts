import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loadConfig } from '../../backend/src/config.ts';
import { loadFoundation, parseFrontMatter } from '../../backend/src/knowledge/drafts.ts';

const { root } = loadConfig({});

async function copy(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'earthemeus-'));
  await cp(path.join(root, 'constitution'), path.join(dir, 'constitution'), { recursive: true });
  await cp(path.join(root, 'protocols'), path.join(dir, 'protocols'), { recursive: true });
  return dir;
}

async function edit(dir: string, file: string, change: (text: string) => string): Promise<void> {
  const target = path.join(dir, file);
  await writeFile(target, change(await readFile(target, 'utf8')));
}

test('loads every article and the protocol, and leaves the founding dialogue out', async () => {
  const foundation = await loadFoundation(root);
  const paths = foundation.documents.map((document) => document.path);
  assert.equal(paths[0], 'constitution/README.md');
  assert.equal(paths.at(-1), 'protocols/engagement.md');
  assert.ok(paths.includes('constitution/newcomers.md'));
  assert.ok(!paths.some((file) => file.includes('emergence')));
  assert.ok(!foundation.system.includes('# The emergence of Earthemeus'));
  assert.ok(foundation.system.includes('From a planetary perspective, this is false'));
  for (const document of foundation.documents) assert.match(document.sha256, /^[0-9a-f]{64}$/);
});

const ORIGINS = 'constitution/exceptionalism_origins';

test('only Author Discussion Mode is given the study of origins', async () => {
  const ordinary = await loadFoundation(root);
  assert.ok(!ordinary.documents.some((document) => document.path.startsWith(ORIGINS)));
  // Words that appear in the study and nowhere else.
  for (const phrase of ['Sosigenes', 'The long divergence', 'Our unfolding understanding']) {
    assert.ok(!ordinary.system.includes(phrase), phrase);
  }
  const author = await loadFoundation(root, true);
  const added = author.documents.slice(ordinary.documents.length).map((document) => document.path);
  assert.deepEqual(author.documents.slice(0, ordinary.documents.length), ordinary.documents);
  assert.equal(added.length, 8);
  assert.ok(added.every((file) => file.startsWith(ORIGINS)));
  assert.ok(author.system.includes('Sosigenes') && author.system.includes('Our unfolding understanding'));
});

test('the study keeps its own scope and leaves dated records out', async () => {
  const dir = await copy();
  const before = await loadFoundation(dir, true);
  await writeFile(path.join(dir, ORIGINS, '2026-12-31-a-record.md'), '# A record\n');
  assert.equal((await loadFoundation(dir, true)).sha256, before.sha256);
  await edit(dir, `${ORIGINS}/writing-earth-right.md`, (text) => text.replace('scope: author-discussion', 'scope: public'));
  await assert.rejects(loadFoundation(dir, true), /not marked "scope: author-discussion"/);
  // A study file moved among the articles is refused as well.
  await cp(path.join(root, ORIGINS, 'the-long-divergence.md'), path.join(dir, 'constitution/the-long-divergence.md'));
  await assert.rejects(loadFoundation(dir), /not marked "scope: public"/);
});

test('a revision on disk changes the text and the hash', async () => {
  const dir = await copy();
  const before = await loadFoundation(dir);
  await edit(dir, 'constitution/purpose.md', (text) => `${text}\nA new line.\n`);
  const after = await loadFoundation(dir);
  assert.notEqual(before.sha256, after.sha256);
  assert.ok(after.system.includes('A new line.'));
});

test('one author approving is not both', async () => {
  const dir = await copy();
  const approve = (names: string) => (text: string) =>
    text
      .replace(/^status: .*$/m, 'status: approved')
      .replace(/^approval: .*$/m, 'approval: approved')
      .replace(/^approved_by: .*$/m, `approved_by: [${names}]`);
  await edit(dir, 'constitution/purpose.md', approve('Russell Maier'));
  await edit(dir, 'constitution/ethics.md', approve('Russell Maier, Banayan Angway'));
  const foundation = await loadFoundation(dir);
  const byPath = new Map(foundation.documents.map((document) => [document.path, document]));
  assert.equal(byPath.get('constitution/purpose.md')?.approvedByBothAuthors, false);
  assert.equal(byPath.get('constitution/ethics.md')?.approvedByBothAuthors, true);
  assert.equal(foundation.approvedByBothAuthors, false);
});

test('refuses a document that is private or has no front matter', async () => {
  const dir = await copy();
  await edit(dir, 'constitution/ethics.md', (text) => text.replace('scope: public', 'scope: private'));
  await assert.rejects(loadFoundation(dir), /ethics\.md is not marked "scope: public"/);
  await writeFile(path.join(dir, 'constitution/ethics.md'), '# Ethics\n');
  await assert.rejects(loadFoundation(dir), /ethics\.md has no front matter/);
});

test('reads lists written either way', () => {
  assert.deepEqual(parseFrontMatter('---\na: "x"\nb: [One, "Two"]\nc:\n  - Three\n---\n', 'f'), {
    a: 'x',
    b: ['One', 'Two'],
    c: ['Three'],
  });
});
