import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Gateway } from '../../backend/src/models/gateway.ts';
import { Ledger } from '../../backend/src/models/ledger.ts';
import { ceilingOf, costOf, priceOf } from '../../backend/src/models/prices.ts';
import { ProviderError, type ModelProvider, type ModelRequest } from '../../backend/src/models/provider.ts';

const dir = () => mkdtempSync(path.join(tmpdir(), 'earthemeus-'));
const request: ModelRequest = {
  model: 'claude-opus-5-6',
  effort: 'medium',
  maxOutputTokens: 16_000,
  system: 'constitution',
  turns: [{ role: 'user', text: 'SECRET QUESTION' }],
};
const usage = { inputTokens: 100, cacheWriteTokens: 20_000, cacheReadTokens: 0, outputTokens: 1_000 };

function provider(act: () => void = () => {}): ModelProvider & { calls: number } {
  return {
    name: 'test',
    calls: 0,
    async reply() {
      this.calls += 1;
      act();
      return { model: 'claude-opus-5-6', text: 'SECRET ANSWER', outcome: 'complete', usage };
    },
  };
}
const quiet = () => {};

test('settles the real cost and never records what was said', async () => {
  const data = dir();
  const ledger = new Ledger(data, 25);
  const reply = await new Gateway(provider(), ledger).reply(request, { contextSha256: 'abc' }, quiet);
  assert.equal(reply.costUsd.toFixed(4), '0.1204');
  assert.equal(ledger.budget().spentUsd, reply.costUsd);
  assert.equal(ledger.budget().reservedUsd, 0);
  const saved = readFileSync(path.join(data, 'ledger.jsonl'), 'utf8');
  assert.ok(saved.includes('abc'));
  assert.ok(!saved.includes('SECRET'));
});

test('does not contact the provider when a reply could pass the limit', async () => {
  const model = provider();
  await assert.rejects(new Gateway(model, new Ledger(dir(), 0.1)).reply(request, {}, quiet), /Nothing was sent/);
  assert.equal(model.calls, 0);
});

test('two calls at once cannot share the same allowance', async () => {
  const limit = ceilingOf(priceOf(request.model), request) * 1.5;
  const model = provider();
  const gateway = new Gateway(model, new Ledger(dir(), limit));
  const results = await Promise.allSettled([gateway.reply(request, {}, quiet), gateway.reply(request, {}, quiet)]);
  assert.deepEqual(results.map((result) => result.status), ['fulfilled', 'rejected']);
  assert.equal(model.calls, 1);
});

test('releases a rejected call, and holds an uncertain one until it is settled', async () => {
  const ledger = new Ledger(dir(), 25);
  const fail = (charged: 'no' | 'unknown') =>
    new Gateway(provider(() => { throw new ProviderError('failed', charged); }), ledger).reply(request, {}, quiet);
  await assert.rejects(fail('no'));
  assert.equal(ledger.budget().open.length, 0);
  await assert.rejects(fail('unknown'));
  const [held] = ledger.budget().open;
  assert.ok(held && held.usd > 0);
  ledger.settle(held.id, 0.02);
  assert.equal(ledger.budget().spentUsd, 0.02);
  assert.equal(ledger.budget().reservedUsd, 0);
});

test('survives a restart, warns at 80 percent and starts again next month', () => {
  const data = dir();
  const december = () => new Date('2026-12-31T23:59:00Z');
  const first = new Ledger(data, 10, december);
  first.settle(first.reserve(8, {}), 8);
  const reopened = new Ledger(data, 10, december).budget();
  assert.equal(reopened.remainingUsd, 2);
  assert.equal(reopened.nearLimit, true);
  assert.equal(new Ledger(data, 10, () => new Date('2027-01-01T00:00:00Z')).budget().remainingUsd, 10);
});

test('blocks calls when the ledger or the price is unreadable', async () => {
  const data = dir();
  appendFileSync(path.join(data, 'ledger.jsonl'), 'broken\n');
  await assert.rejects(new Gateway(provider(), new Ledger(data, 25)).reply(request, {}, quiet), /calls are blocked/);
  assert.throws(() => priceOf('some-new-model'), /No price is recorded/);
  assert.throws(() => priceOf('constructor'), /No price is recorded/);
});

test('the reservation is never below the real cost', () => {
  const price = priceOf(request.model);
  const text = 'Earthen matter. '.repeat(5_000);
  const large = { ...request, system: text };
  const most = { inputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: text.length, outputTokens: 16_000 };
  assert.ok(ceilingOf(price, large) >= costOf(price, most));
});
