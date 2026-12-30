import type { ModelProvider } from './provider.ts';

/** Offline and deterministic. It never imitates Earthemeus, so nobody mistakes it for her. */
export const mockProvider: ModelProvider = {
  name: 'mock',
  async reply(request, onText) {
    const asked = request.turns.at(-1)?.text ?? '';
    const turn = request.turns.filter((t) => t.role === 'user').length;
    const text = [
      '**This is the mock model, not Earthemeus.** It runs offline and costs nothing.',
      `It received turn ${turn} of this conversation, ${asked.length} characters long, with ${request.system.length.toLocaleString('en')} characters of constitution and protocol.`,
      'Set `MODEL_PROVIDER=anthropic` in `.env` to speak with her.',
    ].join('\n\n');
    for (const part of text.match(/\S+\s*/g) ?? []) onText(part);
    return {
      model: 'mock',
      text,
      outcome: 'complete',
      usage: { inputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 0 },
    };
  },
};
