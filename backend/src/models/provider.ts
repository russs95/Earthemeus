import type { Outcome } from '../api/types.ts';
import type { Effort } from '../config.ts';

export interface Usage {
  inputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
}

/** `raw` is the provider's own form of a reply. It goes back unchanged, and only to that provider. */
export interface Turn {
  role: 'user' | 'assistant';
  text: string;
  raw?: unknown;
}

export interface ModelRequest {
  model: string;
  effort: Effort;
  maxOutputTokens: number;
  system: string;
  turns: Turn[];
}

export interface ModelReply {
  model: string;
  text: string;
  raw?: unknown;
  outcome: Outcome;
  usage: Usage;
}

export interface ModelProvider {
  name: string;
  reply(request: ModelRequest, onText: (text: string) => void): Promise<ModelReply>;
}

/** `charged: 'no'` only when the provider certainly did not bill. Anything else keeps its reservation. */
export class ProviderError extends Error {
  readonly charged: 'no' | 'unknown';
  constructor(message: string, charged: 'no' | 'unknown', options?: ErrorOptions) {
    super(message, options);
    this.name = 'ProviderError';
    this.charged = charged;
  }
}
