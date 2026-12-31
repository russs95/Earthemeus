import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readdirSync, readFileSync, appendFileSync, statSync, writeFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { createApp } from '../../backend/src/api/server.ts';
import type { Conversation, ReplyEvent, Status } from '../../backend/src/api/types.ts';
import { loadConfig } from '../../backend/src/config.ts';
import type { ConversationStore, SavedExchange } from '../../backend/src/database/store.ts';
import { Gateway } from '../../backend/src/models/gateway.ts';
import { Ledger } from '../../backend/src/models/ledger.ts';
import { UNDERSTANDING } from '../../backend/src/knowledge/understanding.ts';
import { mockProvider } from '../../backend/src/models/mock.ts';
import type { ModelProvider } from '../../backend/src/models/provider.ts';

async function start(t: TestContext, store?: ConversationStore, options: { root?: string; provider?: ModelProvider } = {}) {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'earthemeus-'));
  const ledger = new Ledger(dataDir, 25);
  const server = createApp({ ...loadConfig({}), dataDir, ...(options.root && { root: options.root }) }, new Gateway(options.provider ?? mockProvider, ledger), store);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}/api/v1`;
  const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${base}${url}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const say = async (id: string, text: string) => {
    const lines = (await (await post(`/conversations/${id}/turns`, { text })).text()).trim().split('\n');
    return lines.map((line) => JSON.parse(line) as ReplyEvent);
  };
  return { base, port, post, say, dataDir };
}

test('holds a conversation and reports what shaped it', async (t) => {
  const { base, post, say } = await start(t);
  const status = (await (await fetch(`${base}/status`)).json()) as Status;
  assert.equal(status.provenance.model, 'mock');
  const { id, provenance } = (await (await post('/conversations', {})).json()) as Conversation;
  assert.ok(provenance.documents.length >= 13);
  for (const turn of [1, 2]) {
    const events = await say(id, 'Hello');
    const text = events.flatMap((event) => (event.type === 'text' ? [event.text] : [])).join('');
    assert.match(text, new RegExp(`turn ${turn} of this conversation`));
    const last = events.at(-1);
    assert.ok(last?.type === 'done' && last.reply.costUsd === 0);
  }
});

test('refuses other sites, other hosts and unusable messages', async (t) => {
  const { port, post } = await start(t);
  assert.equal((await post('/conversations', {}, { origin: 'https://example.com' })).status, 403);
  assert.equal((await post('/conversations', {}, { 'content-type': 'text/plain' })).status, 415);
  const { id } = (await (await post('/conversations', {})).json()) as Conversation;
  assert.equal((await post(`/conversations/${id}/turns`, { text: ' ' })).status, 400);
  assert.equal((await post(`/conversations/${id}/turns`, { text: 'x'.repeat(20_001) })).status, 413);
  assert.equal((await post(`/conversations/${crypto.randomUUID()}/turns`, { text: 'Hi' })).status, 404);
  const status = await new Promise<number | undefined>((resolve, reject) => {
    httpRequest({ port, host: '127.0.0.1', path: '/api/v1/status', headers: { host: 'evil.example' } }, (response) => {
      response.resume();
      resolve(response.statusCode);
    }).on('error', reject).end();
  });
  assert.equal(status, 403);
});

test('saves each exchange privately and keeps verdicts written into the file', async (t) => {
  const { post, say, dataDir } = await start(t);
  const { id } = (await (await post('/conversations', {})).json()) as Conversation;
  const folder = path.join(dataDir, 'conversations');
  await say(id, 'First question');
  const [name] = readdirSync(folder);
  const file = path.join(folder, name!);
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.equal(statSync(folder).mode & 0o777, 0o700);
  appendFileSync(file, 'Too shallow.\n');
  await say(id, 'Second question');
  assert.equal(readdirSync(folder).length, 1);
  const saved = readFileSync(file, 'utf8');
  assert.match(saved, /First question[\s\S]+Too shallow\.\n\n## 2\n\n\*\*Author\*\*\n\nSecond question/);
  assert.equal(saved.match(/^# Conversation/gm)?.length, 1);
});

test('still delivers a paid reply when it cannot be saved', async (t) => {
  const { post, say, dataDir } = await start(t);
  t.mock.method(console, 'error', () => {});
  writeFileSync(path.join(dataDir, 'conversations'), 'in the way');
  const { id } = (await (await post('/conversations', {})).json()) as Conversation;
  const last = (await say(id, 'Hello')).at(-1);
  assert.ok(last?.type === 'done' && last.reply.savedTo === null);
});

function fakeStore() {
  const saved: SavedExchange[] = [];
  const store = {
    failing: false,
    state: async () => 'ready' as const,
    save: async (_id: string, _provenance: unknown, exchanges: SavedExchange[]) => {
      if (store.failing) throw new Error('down');
      saved.push(...exchanges);
    },
    close: async () => {},
  };
  return { store, saved };
}

test('keeps a test conversation out of the database but still in its file', async (t) => {
  const { store, saved } = fakeStore();
  const { post, say, dataDir } = await start(t, store);
  const testing = (await (await post('/conversations', { inDatabase: false })).json()) as Conversation;
  assert.equal(testing.inDatabase, false);
  const last = (await say(testing.id, 'Only a test')).at(-1);
  assert.ok(last?.type === 'done' && last.reply.savedInDatabase === null && last.reply.savedTo);
  assert.equal(saved.length, 0);
  const folder = path.join(dataDir, 'conversations');
  assert.match(readFileSync(path.join(folder, readdirSync(folder)[0]!), 'utf8'), /Test conversation, kept out of the database/);

  const kept = (await (await post('/conversations', {})).json()) as Conversation;
  assert.equal(kept.inDatabase, true);
  await say(kept.id, 'Keep this');
  assert.deepEqual(saved.map(({ number, asked }) => [number, asked]), [[1, 'Keep this']]);
  assert.equal((await post('/conversations', { inDatabase: 'no' })).status, 400);
});

test('delivers replies while the database is down, then catches up in order', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { store, saved } = fakeStore();
  const { post, say } = await start(t, store);
  const { id } = (await (await post('/conversations', {})).json()) as Conversation;
  store.failing = true;
  const down = (await say(id, 'One')).at(-1);
  assert.ok(down?.type === 'done' && down.reply.savedInDatabase === false);
  store.failing = false;
  const up = (await say(id, 'Two')).at(-1);
  assert.ok(up?.type === 'done' && up.reply.savedInDatabase === true);
  assert.deepEqual(saved.map(({ number, asked }) => [number, asked]), [[1, 'One'], [2, 'Two']]);
});

test('an author writes her proposals to the understanding file, in Author Discussion Mode only', async (t) => {
  // A copy, so the real file is never touched.
  const root = mkdtempSync(path.join(tmpdir(), 'earthemeus-'));
  for (const folder of ['constitution', 'protocols']) cpSync(path.join(loadConfig({}).root, folder), path.join(root, folder), { recursive: true });
  const file = path.join(root, UNDERSTANDING);
  const systems: string[] = [];
  const provider: ModelProvider = {
    name: 'mock',
    async reply(request, onText) {
      systems.push(request.system);
      const usage = { inputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 0 };
      const text = 'Here is one.\n\n<understanding>\nOur first thought.\n</understanding>';
      onText(text);
      return { model: 'mock', text, outcome: 'complete', usage };
    },
  };
  const { base, post, say, dataDir } = await start(t, undefined, { root, provider });
  const begin = async (body: object) => (await (await post('/conversations', body)).json()) as Conversation;
  const add = (id: string, body: object) => post(`/conversations/${id}/understanding`, body);

  const ordinary = await begin({});
  assert.equal(ordinary.authorMode, false);
  await say(ordinary.id, 'Hello');
  const before = readFileSync(file, 'utf8');
  assert.equal((await add(ordinary.id, { text: 'Our first thought.' })).status, 403);
  assert.equal(readFileSync(file, 'utf8'), before);
  assert.equal((await post('/conversations', { authorMode: 'yes' })).status, 400);

  const author = await begin({ authorMode: true });
  assert.equal(author.authorMode, true);
  await say(author.id, 'Hello');
  assert.deepEqual(systems.map((system) => system.includes('Sosigenes')), [false, true]);
  assert.equal(readFileSync(file, 'utf8'), before, 'a proposal alone writes nothing');

  // An edit made by hand, and an approval that new words must not inherit.
  writeFileSync(file, `${before.replace('approval: pending', 'approval: approved')}\nWritten by hand.\n`);
  assert.equal((await add(author.id, { text: ' ' })).status, 400);
  assert.equal((await add(author.id, { text: 'Our first thought.', proposal: 'Our first thought.' })).status, 201);
  await add(author.id, { text: 'Our second thought.', proposal: 'Our first thought.' });
  await add(author.id, { text: 'My own.', proposal: 'Something she never said.' });
  const after = readFileSync(file, 'utf8');
  assert.match(after, /Written by hand\.\n\n### \S+ · Proposed by the mock model, accepted by an author\n\nOur first thought\.\n\n### \S+ · Proposed by the mock model, edited by an author\n\nOur second thought\.\n\n### \S+ · Written by an author\n\nMy own\.\n$/);
  assert.match(after, /^approval: pending$/m);
  const draft = (text: string) => Number(/draft\.(\d+)/.exec(text)![1]);
  assert.equal(draft(after), draft(before) + 3);

  const status = (await (await fetch(`${base}/status?authorMode=true`)).json()) as Status;
  assert.ok(status.provenance.documents.some((document) => document.path === UNDERSTANDING));
  const folder = path.join(dataDir, 'conversations');
  const notes = readdirSync(folder).filter((name) => readFileSync(path.join(folder, name), 'utf8').includes('Author Discussion Mode.'));
  assert.equal(notes.length, 1);
});
