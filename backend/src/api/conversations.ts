import { randomUUID } from 'node:crypto';
import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { addEntry, UNDERSTANDING } from '../knowledge/understanding.ts';
import type { Config } from '../config.ts';
import { loadFoundation, type Foundation } from '../knowledge/drafts.ts';
import type { ConversationStore, SavedExchange } from '../database/store.ts';
import type { Gateway } from '../models/gateway.ts';
import type { Turn } from '../models/provider.ts';
import { proposalsIn } from './proposal.ts';
import { exchange, heading, noteOn } from './transcript.ts';
import type { Conversation, EntryRecord, Provenance, ReplyRecord, Status } from './types.ts';

interface Held {
  foundation: Foundation;
  provenance: Provenance;
  turns: Turn[];
  busy: boolean;
  /** Named when the first exchange is saved. */
  file?: string;
  exchanges: number;
  inDatabase: boolean;
  authorMode: boolean;
  /** Entries she has proposed for the understanding file. */
  proposals: Set<string>;
  /** Exchanges the database does not have yet. */
  waiting: SavedExchange[];
}

export class RequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Conversations live in memory, so stopping the server ends them. Each exchange is also saved for
 * the authors to read. She is never given the saved files.
 */
export class Conversations {
  readonly #config: Config;
  readonly #gateway: Gateway;
  readonly #store: ConversationStore | undefined;
  readonly #held = new Map<string, Held>();

  constructor(config: Config, gateway: Gateway, store?: ConversationStore) {
    this.#config = config;
    this.#gateway = gateway;
    this.#store = store;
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

  async status(authorMode: boolean): Promise<Status> {
    return {
      provenance: this.#provenance(await loadFoundation(this.#config.root, authorMode)),
      budget: this.#gateway.ledger.budget(),
      database: (await this.#store?.state()) ?? 'off',
    };
  }

  /** Fixes the drafts for this conversation. Later revisions reach the next one. */
  async start({ inDatabase: wanted, authorMode }: Pick<Conversation, 'inDatabase' | 'authorMode'>): Promise<Conversation> {
    const foundation = await loadFoundation(this.#config.root, authorMode);
    const id = randomUUID();
    const provenance = this.#provenance(foundation);
    const inDatabase = wanted && this.#store !== undefined;
    this.#held.set(id, { foundation, provenance, turns: [], busy: false, exchanges: 0, inDatabase, authorMode, proposals: new Set(), waiting: [] });
    return { id, provenance, inDatabase, authorMode };
  }

  /**
   * Only ever appends, so verdicts written into the file are kept. The reply is already paid for,
   * so a failure to save must not lose it. The page says so instead.
   */
  #saveFile(id: string, held: Held, { number, ...entry }: SavedExchange): string | null {
    const folder = path.join(this.#config.dataDir, 'conversations');
    const at = entry.reply.at.slice(0, 16).replace('T', '-').replace(':', '');
    const file = held.file ?? path.join(folder, `${at}-${id.slice(0, 8)}.md`);
    try {
      mkdirSync(folder, { recursive: true, mode: 0o700 });
      const text = exchange(entry, number);
      const top = heading(held.provenance, noteOn({ test: this.#store !== undefined && !held.inDatabase, authorMode: held.authorMode }));
      appendFileSync(file, held.file ? text : top + text, { mode: 0o600, flush: true });
      held.file = file;
      return path.relative(this.#config.root, file);
    } catch (error) {
      console.error('An exchange could not be saved to a file:', error instanceof Error ? error.message : error);
      return null;
    }
  }

  /** Whatever could not be saved waits, and is tried again with the next exchange. */
  async #saveInDatabase(id: string, held: Held, saved: SavedExchange): Promise<boolean | null> {
    if (!this.#store || !held.inDatabase) return null;
    held.waiting.push(saved);
    try {
      await this.#store.save(id, held.provenance, held.waiting);
      held.waiting = [];
      return true;
    } catch (error) {
      console.error('An exchange could not be saved in the database:', error instanceof Error ? error.message : error);
      return false;
    }
  }

  /**
   * She never writes to the file herself. An author accepts or edits what she proposed, or writes
   * their own words. The credit is worked out here, from what she actually said.
   */
  addEntry(id: string, text: string, proposal: string | undefined): EntryRecord {
    const held = this.#held.get(id);
    if (!held) throw new RequestError(404, 'This conversation has ended. Start a new one.');
    if (!held.authorMode) throw new RequestError(403, 'Only Author Discussion Mode can add to this file.');
    const speaker = held.provenance.provider === 'mock' ? 'the mock model' : 'Earthemeus';
    const credit = held.proposals.has(text)
      ? `Proposed by ${speaker}, accepted by an author`
      : proposal !== undefined && held.proposals.has(proposal)
        ? `Proposed by ${speaker}, edited by an author`
        : 'Written by an author';
    return { file: UNDERSTANDING, revision: addEntry(this.#config.root, text, credit) };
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
      if (held.authorMode) for (const proposal of proposalsIn(reply.text)) held.proposals.add(proposal);
      const record = { callId: reply.callId, at, model: reply.model, outcome: reply.outcome, costUsd: reply.costUsd };
      held.exchanges += 1;
      const saved = { number: held.exchanges, asked: text, answer: reply.text, reply: record };
      const savedTo = this.#saveFile(id, held, saved);
      return { ...record, savedTo, savedInDatabase: await this.#saveInDatabase(id, held, saved) };
    } finally {
      held.busy = false;
    }
  }
}
