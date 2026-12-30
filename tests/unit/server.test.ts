import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { createApp } from '../../backend/src/api/server.ts';
import type { Conversation, ReplyEvent, Status } from '../../backend/src/api/types.ts';
import { loadConfig } from '../../backend/src/config.ts';
import { Gateway } from '../../backend/src/models/gateway.ts';
import { Ledger } from '../../backend/src/models/ledger.ts';
import { mockProvider } from '../../backend/src/models/mock.ts';

async function start(t: TestContext) {
  const ledger = new Ledger(mkdtempSync(path.join(tmpdir(), 'earthemeus-')), 25);
  const server = createApp(loadConfig({}), new Gateway(mockProvider, ledger));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}/api/v1`;
  const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${base}${url}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  return { base, port, post };
}

test('holds a conversation and reports what shaped it', async (t) => {
  const { base, post } = await start(t);
  const status = (await (await fetch(`${base}/status`)).json()) as Status;
  assert.equal(status.provenance.model, 'mock');
  const { id, provenance } = (await (await post('/conversations', {})).json()) as Conversation;
  assert.ok(provenance.documents.length >= 13);
  for (const turn of [1, 2]) {
    const lines = (await (await post(`/conversations/${id}/turns`, { text: 'Hello' })).text()).trim().split('\n');
    const events = lines.map((line) => JSON.parse(line) as ReplyEvent);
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
