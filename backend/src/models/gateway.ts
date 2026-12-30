import type { CallRecord, Ledger } from './ledger.ts';
import { ceilingOf, costOf, priceOf } from './prices.ts';
import { ProviderError, type ModelProvider, type ModelReply, type ModelRequest } from './provider.ts';

export interface GatewayReply extends ModelReply {
  callId: string;
  costUsd: number;
}

/** The only path to a model. It reserves the most a call could cost, then settles what it did cost. */
export class Gateway {
  readonly provider: ModelProvider;
  readonly ledger: Ledger;

  constructor(provider: ModelProvider, ledger: Ledger) {
    this.provider = provider;
    this.ledger = ledger;
  }

  async reply(request: ModelRequest, record: CallRecord, onText: (text: string) => void): Promise<GatewayReply> {
    const price = priceOf(request.model);
    const callId = this.ledger.reserve(ceilingOf(price, request), record);
    let reply: ModelReply;
    try {
      reply = await this.provider.reply(request, onText);
    } catch (error) {
      const note = error instanceof Error ? error.message : String(error);
      if (error instanceof ProviderError && error.charged === 'no') this.ledger.settle(callId, 0, { note });
      else this.ledger.markUncertain(callId, note);
      throw error;
    }
    const costUsd = costOf(price, reply.usage);
    this.ledger.settle(callId, costUsd, { usage: reply.usage, note: `${reply.outcome} by ${reply.model}` });
    return { ...reply, callId, costUsd };
  }
}
