import Anthropic from '@anthropic-ai/sdk';
import type { Outcome } from '../api/types.ts';
import { ProviderError, type ModelProvider, type Turn } from './provider.ts';

function toMessage(turn: Turn): Anthropic.MessageParam {
  // Thinking blocks must return exactly as they came, so replay the original content.
  return { role: turn.role, content: (turn.raw as Anthropic.ContentBlockParam[] | undefined) ?? turn.text };
}

function outcomeOf(stopReason: Anthropic.Message['stop_reason']): Outcome {
  if (stopReason === 'refusal') return 'refused';
  return stopReason === 'end_turn' ? 'complete' : 'cut_off';
}

function explain(error: unknown): ProviderError {
  if (error instanceof Anthropic.CredentialsError) {
    return new ProviderError('No Anthropic credentials were found, so nothing was sent. See docs/running.md.', 'no', { cause: error });
  }
  if (error instanceof Anthropic.AuthenticationError) {
    return new ProviderError('Anthropic did not accept the credentials. Check the key in .env or sign in again.', 'no', { cause: error });
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new ProviderError('Anthropic is limiting requests just now. Wait a little and send again.', 'no', { cause: error });
  }
  if (error instanceof Anthropic.APIError && typeof error.status === 'number') {
    // A 4xx is rejected before any work is done. A 5xx may not be.
    const charged = error.status < 500 ? 'no' : 'unknown';
    return new ProviderError(`Anthropic returned an error (${error.status}): ${error.message}`, charged, { cause: error });
  }
  return new ProviderError(
    `The connection to Anthropic failed: ${error instanceof Error ? error.message : String(error)}`,
    'unknown',
    { cause: error },
  );
}

/**
 * No retries and no fallback model. Each reservation covers one call to one named model, so the
 * spending ceiling holds and a different model never answers in her place unannounced.
 */
export function anthropicProvider(client: Anthropic = new Anthropic({ maxRetries: 0 })): ModelProvider {
  return {
    name: 'anthropic',
    async reply(request, onText) {
      try {
        const stream = client.messages.stream({
          model: request.model,
          max_tokens: request.maxOutputTokens,
          thinking: { type: 'adaptive' },
          output_config: { effort: request.effort },
          // One cache point after the constitution, and one that follows the conversation.
          cache_control: { type: 'ephemeral' },
          system: [{ type: 'text', text: request.system, cache_control: { type: 'ephemeral' } }],
          messages: request.turns.map(toMessage),
        });
        stream.on('text', (delta) => onText(delta));
        const message = await stream.finalMessage();
        return {
          model: message.model,
          text: message.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join(''),
          raw: message.content,
          outcome: outcomeOf(message.stop_reason),
          usage: {
            inputTokens: message.usage.input_tokens,
            cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
            cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
            outputTokens: message.usage.output_tokens,
          },
        };
      } catch (error) {
        throw explain(error);
      }
    },
  };
}
