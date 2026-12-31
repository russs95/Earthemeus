// Runs against a throwaway MySQL server in a temporary folder. It never touches the real database.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import mysql, { type RowDataPacket } from 'mysql2/promise';
import type { Provenance } from '../../backend/src/api/types.ts';
import { backUp, countRows, restore } from '../../backend/src/database/backup.ts';
import { APP_USER, CHECK_DATABASE, DATABASE, MIGRATION_USER, options, type Access } from '../../backend/src/database/connection.ts';
import { migrate } from '../../backend/src/database/migrate.ts';
import { newPassword, setupSql, withSetting } from '../../backend/src/database/setup.ts';
import { SourceStore } from '../../backend/src/database/sources.ts';
import { MysqlStore, type SavedExchange } from '../../backend/src/database/store.ts';
import { readEarthbook } from '../../backend/src/sources/earthbook.ts';
import type { Edition, Passage } from '../../backend/src/sources/passage.ts';

// Ubuntu confines MySQL to its own folders and /tmp.
const home = mkdtempSync('/tmp/earthemeus-db-');
const socket = path.join(home, 's');
const migrations = path.resolve('database/migrations');
const passwords = { app: newPassword(), migration: newPassword() };
let app: Access;
let owner: Access;
let server: ReturnType<typeof spawn>;

before(async () => {
  const data = path.join(home, 'data');
  const made = spawnSync('mysqld', ['--no-defaults', '--initialize-insecure', `--datadir=${data}`], { encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr || String(made.error));
  server = spawn('mysqld', ['--no-defaults', `--datadir=${data}`, `--socket=${socket}`, `--pid-file=${home}/pid`,
    '--skip-networking', '--mysqlx=OFF'], { stdio: 'ignore' });
  app = { socketPath: socket, user: APP_USER, password: passwords.app, database: DATABASE };
  owner = { socketPath: socket, user: MIGRATION_USER, password: passwords.migration, database: DATABASE };
  for (let i = 0; ; i++) {
    const { status, stderr } = spawnSync('mysql', ['--no-defaults', '-uroot', `--socket=${socket}`], { input: setupSql(passwords.app, passwords.migration), encoding: 'utf8' });
    if (status === 0) break;
    if (i === 60) throw new Error(stderr);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
});
after(async () => {
  // AppArmor may block a signal to MySQL, so ask it to stop.
  const stopped = new Promise((resolve) => server.once('exit', resolve));
  const { status, stderr } = spawnSync('mysql', ['--no-defaults', '-uroot', `--socket=${socket}`, '-e', 'SHUTDOWN'], { encoding: 'utf8' });
  if (status !== 0) throw new Error(stderr);
  await stopped;
  rmSync(home, { recursive: true, force: true });
});

const provenance: Provenance = {
  provider: 'anthropic', model: 'claude-opus-5-6', effort: 'medium', contextSha256: 'a'.repeat(64),
  approvedByBothAuthors: false, documents: [],
};
const said = (number: number, asked: string, answer = 'A reply'): SavedExchange => ({
  number, asked, answer,
  reply: { callId: crypto.randomUUID(), at: '2026-12-30T04:40:22.190Z', model: 'claude-opus-5-6', outcome: 'complete', costUsd: 0.0149528 },
});
async function rows(access: Access, sql: string): Promise<RowDataPacket[]> {
  const connection = await mysql.createConnection(options(access));
  try {
    return (await connection.query<RowDataPacket[]>(sql))[0];
  } finally {
    await connection.end();
  }
}

test('applies each migration once, and setup can be repeated', async () => {
  assert.deepEqual(await migrate(owner, migrations), ['0001_conversations.sql', '0002_sources.sql']);
  assert.deepEqual(await migrate(owner, migrations), []);
  const again = spawnSync('mysql', ['--no-defaults', '-uroot', `--socket=${socket}`], { input: setupSql(passwords.app, passwords.migration), encoding: 'utf8' });
  assert.equal(again.status, 0, again.stderr);
});

test('saves a conversation, keeping its wording, case and time', async () => {
  const store = new MysqlStore(app);
  const id = crypto.randomUUID();
  try {
    assert.equal(await store.state(), 'ready');
    await store.save(id, provenance, [said(1, 'I turned the earth. 🌏', 'Wet’suwet’en')]);
    await store.save(id, provenance, [said(2, 'I live on Earth.')]);
    // All or nothing: the second exchange here repeats a position, so the first is undone too.
    await assert.rejects(store.save(id, provenance, [said(3, 'Undone'), said(2, 'Repeated')]));
  } finally {
    await store.close();
  }
  const saved = await rows(app, `SELECT position, speaker, text, cost_usd, created_at FROM messages_tb WHERE conversation_id = '${id}' ORDER BY position`);
  assert.deepEqual(saved.map(({ position, speaker, text }) => [position, speaker, text]), [
    [1, 'author', 'I turned the earth. 🌏'], [2, 'earthemeus', 'Wet’suwet’en'],
    [3, 'author', 'I live on Earth.'], [4, 'earthemeus', 'A reply'],
  ]);
  assert.equal(saved[1]!.cost_usd, '0.01495280');
  assert.equal(saved[0]!.created_at.toISOString(), '2026-12-30T04:40:22.190Z');
  const senses = await rows(app, "SELECT text FROM messages_tb WHERE text LIKE '%Earth%'");
  assert.deepEqual(senses.map(({ text }) => text), ['I live on Earth.']);
});

test('the server cannot rewrite, delete or reach beyond her records', async () => {
  await assert.rejects(rows(app, "UPDATE messages_tb SET text = 'changed'"), { code: 'ER_TABLEACCESS_DENIED_ERROR' });
  await assert.rejects(rows(app, 'DELETE FROM messages_tb'), { code: 'ER_TABLEACCESS_DENIED_ERROR' });
  await assert.rejects(rows(app, 'DROP TABLE messages_tb'), { code: 'ER_TABLEACCESS_DENIED_ERROR' });
  await assert.rejects(rows({ ...app, database: CHECK_DATABASE }, 'SELECT 1'), { code: 'ER_DBACCESS_DENIED_ERROR' });
  await assert.rejects(rows(app, 'SELECT * FROM mysql.user'), { code: 'ER_TABLEACCESS_DENIED_ERROR' });
});

const paragraph = (anchor: string, text: string, section = 'ponds.html'): Passage =>
  ({ section, sectionTitle: 'Ponds', anchor, kind: 'paragraph', url: `https://example.org/${section}#${anchor}`, text });
const book = (revision: string, passages: Passage[]): Edition => ({
  source: { slug: 'ponds', kind: 'book', scope: 'public', title: 'Ponds', authors: 'A', rights: 'R', url: 'https://example.org/' },
  revision, approvedBy: ['An Author'], passages, warnings: [],
});

test('imports a source once, and an old citation keeps its words when the text changes', async () => {
  const store = new SourceStore(app);
  try {
    const first = book('one', [paragraph('p1', 'The earth beneath the beans is dry.'), paragraph('p2', 'A heron waits.')]);
    await assert.rejects(store.importEdition({ ...first, approvedBy: [] }), /No author has approved/);
    assert.deepEqual(await store.importEdition(first), { imported: true, changes: null });
    assert.deepEqual(await store.importEdition(first), { imported: false, changes: null });
    // The same revision can never quietly come to mean other words.
    await assert.rejects(store.importEdition(book('one', [paragraph('p1', 'Altered.')])), /imported with different text/);
    const second = book('two', [paragraph('p1', 'The earth beneath the beans is wet.'), paragraph('p3', 'Rain falls on Earth.')]);
    assert.deepEqual((await store.importEdition(second)).changes, { added: ['ponds.html#p3'], removed: ['ponds.html#p2'], changed: ['ponds.html#p1'] });
    assert.equal((await store.passage('public', 'ponds', 'one', 'ponds.html', 'p1'))?.text, 'The earth beneath the beans is dry.');
    assert.equal((await store.passage('public', 'ponds', 'two', 'ponds.html', 'p1'))?.text, 'The earth beneath the beans is wet.');
    assert.deepEqual(await store.search('public', 'heron'), [], 'only the latest version is searched');
    // Both senses of the word, in one table.
    assert.deepEqual((await store.search('public', 'earth')).map(({ anchor }) => anchor), ['p1', 'p3']);
    assert.deepEqual((await store.search('public', 'Earth')).map(({ anchor }) => anchor), ['p3', 'p1']);
    // An import that fails partway leaves nothing behind.
    await assert.rejects(store.importEdition(book('three', [paragraph('p1', 'x'), paragraph('p1', 'y')])));
    assert.equal(await store.passage('public', 'ponds', 'three', 'ponds.html', 'p1'), undefined);
  } finally {
    await store.close();
  }
});

test('a public reader can neither open nor find a private source', async () => {
  const store = new SourceStore(app);
  const secret: Edition = {
    ...book('one', [{ ...paragraph('c1', 'A quagga in confidence.', 'turn-01'), kind: 'turn', speaker: 'Russell Maier' }]),
    source: { slug: 'talk', kind: 'dialogue', scope: 'private', title: 'Talk', authors: 'A', rights: 'Private', url: 'https://example.org/' },
  };
  try {
    await store.importEdition(secret);
    assert.deepEqual(await store.search('public', 'quagga'), []);
    assert.equal(await store.passage('public', 'talk', 'one', 'turn-01', 'c1'), undefined);
    assert.equal((await store.search('private', 'quagga'))[0]?.speaker, 'Russell Maier');
    await assert.rejects(store.importEdition({ ...secret, revision: 'two', source: { ...secret.source, scope: 'public' } }), /cannot change who may read it/);
  } finally {
    await store.close();
  }
});

// Needs the chapters that `npm run sources:import -- earthbook` has already fetched, so tests stay offline.
const cache = path.resolve('data/sources/earthbook');
test('finds the expected passage of the real book', { skip: !existsSync(cache) && 'The Earthbook has not been fetched.' }, async (t) => {
  const store = new SourceStore(app);
  try {
    await store.importEdition({ ...(await readEarthbook(path.resolve('.'), cache)), approvedBy: ['Test only'] });
    // A first draft. The authors have not labelled these.
    const expected: [string, string][] = [
      ['How did salmon enrich the forests and rivers?', 'energy.html'],
      ['Why is the word nature a problem?', 'nature.html'],
      ['clam gardens and shellfish of the first nations', 'kincentric.html'],
      ['Are humans separate from the environment?', 'nature.html'],
      ['What makes an enterprise green or grey?', 'earthen.html'],
      ['mycorrhizal fungi and awareness', 'awareness.html'],
      ['How does efficiency increase pollution?', 'patterns.html'],
      ['mollusk shells concentrate carbon', 'matter.html'],
      ['coral reef diversity', 'diversification.html'],
      ['What does Ayyew mean to the Igorots?', 'spirals.html'],
    ];
    let hits = 0;
    for (const [question, chapter] of expected) {
      const results = (await store.search('public', question)).map((p) => `${p.section}#${p.anchor}`);
      const hit = results.some((result) => result.startsWith(chapter));
      if (hit) hits += 1;
      t.diagnostic(`${hit ? 'found ' : 'MISSED'} ${question} -> ${results.join(', ')}`);
    }
    assert.ok(hits >= 8, `${hits} of ${expected.length}`);
  } finally {
    await store.close();
  }
});

test('a backup restores exactly, and a damaged one is refused before anything is lost', async () => {
  const folder = path.join(home, 'backups');
  const file = await backUp(owner, folder);
  assert.equal(statSync(file).mode & 0o777, 0o600);
  const check = { ...owner, database: CHECK_DATABASE };
  await restore(check, file);
  await restore(check, file);
  assert.deepEqual(await countRows(check), await countRows(owner));
  const sums = async (access: Access) => (await rows(access, 'CHECKSUM TABLE conversations_tb, messages_tb, migrations_tb, sources_tb, source_versions_tb, passages_tb')).map(({ Checksum }) => Checksum);
  assert.deepEqual(await sums(check), await sums(owner));
  const cut = path.join(folder, 'cut.sql');
  writeFileSync(cut, readFileSync(file).subarray(0, 900));
  await assert.rejects(restore(check, cut), /not a complete backup/);
  assert.deepEqual(await countRows(check), await countRows(owner));
});

test('stops at an edited or unfinished migration, and backs up before a new one', async () => {
  const folder = path.join(home, 'migrations');
  cpSync(migrations, folder, { recursive: true });
  const first = path.join(folder, '0001_conversations.sql');
  writeFileSync(path.join(folder, '9001_more.sql'), 'CREATE TABLE more_tb (id INT PRIMARY KEY);');
  let backedUp = 0;
  assert.deepEqual(await migrate(owner, folder, async () => { backedUp += 1; }), ['9001_more.sql']);
  assert.equal(backedUp, 1);
  writeFileSync(path.join(folder, '9002_broken.sql'), 'CREATE TABLE half_tb (id INT PRIMARY KEY); NOT SQL;');
  await assert.rejects(migrate(owner, folder));
  await assert.rejects(migrate(owner, folder), /9002_broken\.sql stopped partway/);
  await rows(owner, "DELETE FROM migrations_tb WHERE name = '9002_broken.sql'");
  writeFileSync(first, '-- edited');
  await assert.rejects(migrate(owner, folder), /has changed since it was applied/);
});

test('settings are replaced in place', () => {
  assert.equal(withSetting('A=1\nB=2\n', 'A', '$&'), 'A=$&\nB=2\n');
  assert.equal(withSetting('A=1', 'B', '2'), 'A=1\nB=2\n');
});
