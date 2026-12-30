import { randomUUID } from 'node:crypto';
import type { Config } from '../config.ts';
import { loadFoundation, type Foundation } from '../knowledge/drafts.ts';
import type { Gateway } from '../models/gateway.ts';
import type { Turn } from '../models/provider.ts';
import type { Conversation, Provenance, ReplyRecord, Status } from './types.ts';

interface Held {
  foundation: Foundation;
  provenance: Provenance;
  turns: Turn[];
  busy: boolean;
}

export class RequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Conversations live in memory only. Stopping the server ends them. */
export class Conversations {
  readonly #config: Config;
  readonly #gateway: Gateway;
  readonly #held = new Map<string, Held>();

  constructor(config: Config, gateway: Gateway) {
    this.#config = config;
    this.#gateway = gateway;
  }

  #provenance(foundation: Foundation): Provenance {
    return {
      provider: this.#gateway.provider.name,
      model: this.#config.model,
      effort: this.#config.effort,
      contextSha256: foundation.sha256,
      approvedByBothAuthors: foundation.approvedByBothAuthors,
      documents: foundation.documents,
    };
  }

  async status(): Promise<Status> {
    return {
      provenance: this.#provenance(await loadFoundation(this.#config.root)),
      budget: this.#gateway.ledger.budget(),
    };
  }

  /** Fixes the drafts for this conversation. Later revisions reach the next one. */
  async start(): Promise<Conversation> {
    const foundation = await loadFoundation(this.#config.root);
    const id = randomUUID();
    const provenance = this.#provenance(foundation);
    this.#held.set(id, { foundation, provenance, turns: [], busy: false });
    return { id, provenance };
  }

  async reply(id: string, text: string, onText: (text: string) => void): Promise<ReplyRecord> {
    const held = this.#held.get(id);
    if (!held) throw new RequestError(404, 'This conversation has ended. Start a new one.');
    if (held.busy) throw new RequestError(409, 'She is still answering.');
    held.busy = true;
    try {
      const asked: Turn = { role: 'user', text };
      const at = new Date().toISOString();
      const reply = await this.#gateway.reply(
        {
          model: this.#config.model,
          effort: this.#config.effort,
          maxOutputTokens: this.#config.maxOutputTokens,
          system: held.foundation.system,
          turns: [...held.turns, asked],
        },
        { conversation: id, ...held.provenance },
        onText,
      );
      // A refused or empty reply is shown, but does not become part of what she is told was said.
      if (reply.outcome !== 'refused' && reply.text.trim()) {
        held.turns.push(asked, { role: 'assistant', text: reply.text, raw: reply.raw });
      }
      return { callId: reply.callId, at, model: reply.model, outcome: reply.outcome, costUsd: reply.costUsd };
    } finally {
      held.busy = false;
    }
  }
}
