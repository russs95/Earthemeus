import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import Anthropic from '@anthropic-ai/sdk';
import { anthropicProvider } from '../../backend/src/models/anthropic.ts';
import type { ModelRequest } from '../../backend/src/models/provider.ts';

/** A recorded shape, not a real reply. Nothing here reaches the network. */
function stream(stopReason: string): string {
  const events = [
    { type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 12, cache_creation_input_tokens: 900, cache_read_input_tokens: 0, output_tokens: 1 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'sig' } },
    { type: 'content_block_stop', index: 0 },
    { type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: 'Follow ' } },
    { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: 'the river.' } },
    { type: 'content_block_stop', index: 1 },
    { type: 'message_delta', delta: { stop_reason: stopReason, stop_sequence: null }, usage: { output_tokens: 40 } },
    { type: 'message_stop' },
  ];
  return events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join('');
}

function setup(respond: () => Response) {
  const bodies: any[] = [];
  const client = new Anthropic({
    apiKey: 'test',
    maxRetries: 0,
    fetch: async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return respond();
    },
  });
  return { provider: anthropicProvider(client), bodies };
}
const sse = (stopReason: string) => () =>
  new Response(stream(stopReason), { headers: { 'content-type': 'text/event-stream' } });

const request: ModelRequest = {
  model: 'claude-opus-5-6', effort: 'medium', maxOutputTokens: 16_000, system: 'constitution',
  turns: [{ role: 'user', text: 'Hello' }],
};

test('streams text, reports usage and returns thinking unchanged on the next turn', async () => {
  const { provider, bodies } = setup(sse('end_turn'));
  const parts: string[] = [];
  const first = await provider.reply(request, (text) => parts.push(text));
  assert.deepEqual(parts, ['Follow ', 'the river.']);
  assert.equal(first.text, 'Follow the river.');
  assert.equal(first.outcome, 'complete');
  assert.deepEqual(first.usage, { inputTokens: 12, cacheWriteTokens: 900, cacheReadTokens: 0, outputTokens: 40 });

  await provider.reply({ ...request, turns: [...request.turns, { role: 'assistant', text: first.text, raw: first.raw }, { role: 'user', text: 'Go on' }] }, () => {});
  assert.deepEqual(bodies[1].messages[1].content[0], { type: 'thinking', thinking: '', signature: 'sig' });
  assert.deepEqual(bodies[1].system, bodies[0].system);
});

test('names a refusal and a cut-off reply', async () => {
  assert.equal((await setup(sse('refusal')).provider.reply(request, () => {})).outcome, 'refused');
  assert.equal((await setup(sse('max_tokens')).provider.reply(request, () => {})).outcome, 'cut_off');
});

test('separates errors that cost nothing from those that might have', async () => {
  const failing = (status: number) =>
    setup(() => Response.json({ type: 'error', error: { type: 'x', message: 'no' } }, { status })).provider.reply(request, () => {});
  await assert.rejects(failing(401), { charged: 'no' });
  await assert.rejects(failing(429), { charged: 'no' });
  await assert.rejects(failing(500), { charged: 'unknown' });
  await assert.rejects(setup(() => { throw new Error('offline'); }).provider.reply(request, () => {}), { charged: 'unknown' });
});

test('missing credentials send nothing and hold nothing from the budget', async (t) => {
  // An empty folder, so the result does not depend on whether this computer is signed in.
  const names = Object.keys(process.env).filter((name) => name.startsWith('ANTHROPIC_'));
  const before = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  for (const name of names) delete process.env[name];
  process.env.ANTHROPIC_CONFIG_DIR = mkdtempSync(path.join(tmpdir(), 'earthemeus-'));
  t.after(() => {
    delete process.env.ANTHROPIC_CONFIG_DIR;
    Object.assign(process.env, before);
  });
  let sent = 0;
  const client = new Anthropic({ maxRetries: 0, fetch: async () => { sent += 1; throw new Error('offline'); } });
  await assert.rejects(anthropicProvider(client).reply(request, () => {}), { charged: 'no' });
  assert.equal(sent, 0);
});
