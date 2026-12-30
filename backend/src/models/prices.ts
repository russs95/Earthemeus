import type { ModelRequest, Usage } from './provider.ts';

/** US dollars per million tokens. */
export interface Price {
  input: number;
  cacheWrite: number;
  cacheRead: number;
  output: number;
}

/**
 * Checked 29 December 2026 against https://platform.claude.com/docs/en/about-claude/models.
 * A model that is not listed cannot be called. Recheck before adding one.
 */
const PRICES: Record<string, Price> = {
  mock: { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 },
  'claude-opus-5-6': { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 },
  'claude-sonnet-5-6': { input: 2, cacheWrite: 2.5, cacheRead: 0.1, output: 10 },
};

export function priceOf(model: string): Price {
  const price = Object.hasOwn(PRICES, model) ? PRICES[model] : undefined;
  if (!price) throw new Error(`No price is recorded for ${model}, so it cannot be called. See backend/src/models/prices.ts.`);
  return price;
}

export function costOf(price: Price, usage: Usage): number {
  return (
    (usage.inputTokens * price.input +
      usage.cacheWriteTokens * price.cacheWrite +
      usage.cacheReadTokens * price.cacheRead +
      usage.outputTokens * price.output) /
    1_000_000
  );
}

/** Tokens the provider adds around a request. */
const OVERHEAD_TOKENS = 2_000;

/**
 * The most a call could cost. A token covers at least one byte, so the byte count is a ceiling
 * on input tokens. It is well above the real figure, and needs no call to the provider.
 */
export function ceilingOf(price: Price, request: ModelRequest): number {
  const bytes = Buffer.byteLength(JSON.stringify([request.system, request.turns]));
  const inputPrice = Math.max(price.input, price.cacheWrite);
  return ((bytes + OVERHEAD_TOKENS) * inputPrice + request.maxOutputTokens * price.output) / 1_000_000;
}
