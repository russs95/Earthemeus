import { randomUUID } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Budget, OpenReservation } from '../api/types.ts';
import type { Usage } from './provider.ts';

/** What shaped a call. Conversation text is never written to the ledger. */
export type CallRecord = Record<string, unknown>;

type Entry =
  | { type: 'reserve'; id: string; at: string; usd: number; call: CallRecord }
  | { type: 'settle'; id: string; at: string; usd: number; usage?: Usage; note?: string }
  | { type: 'uncertain'; id: string; at: string; note: string };

export class BudgetError extends Error {
  override name = 'BudgetError';
}

/**
 * An append-only file of reservations and settlements. Every method is synchronous, so in one
 * process nothing can come between checking the allowance and reserving from it.
 */
export class Ledger {
  readonly #file: string;
  readonly #limitUsd: number;
  readonly #now: () => Date;

  constructor(dataDir: string, limitUsd: number, now: () => Date = () => new Date()) {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    this.#file = path.join(dataDir, 'ledger.jsonl');
    this.#limitUsd = limitUsd;
    this.#now = now;
  }

  #read(): Entry[] {
    let text: string;
    try {
      text = readFileSync(this.#file, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error;
    }
    return text.split('\n').flatMap((line, i) => {
      if (!line) return [];
      try {
        return [JSON.parse(line) as Entry];
      } catch {
        throw new BudgetError(`Line ${i + 1} of ${this.#file} cannot be read, so spending is unknown and calls are blocked.`);
      }
    });
  }

  #append(entry: Entry): void {
    appendFileSync(this.#file, `${JSON.stringify(entry)}\n`, { mode: 0o600, flush: true });
  }

  budget(): Budget {
    const month = this.#now().toISOString().slice(0, 7);
    const calls = new Map<string, OpenReservation & { settledUsd?: number }>();
    for (const entry of this.#read()) {
      if (entry.type === 'reserve') {
        calls.set(entry.id, { id: entry.id, at: entry.at, usd: entry.usd, note: 'No result recorded' });
        continue;
      }
      const call = calls.get(entry.id);
      if (!call) throw new BudgetError(`The ledger settles ${entry.id}, which was never reserved.`);
      if (entry.type === 'settle') call.settledUsd = entry.usd;
      else call.note = entry.note;
    }
    let spentUsd = 0;
    let reservedUsd = 0;
    const open: OpenReservation[] = [];
    for (const { settledUsd, ...call } of calls.values()) {
      if (!call.at.startsWith(month)) continue;
      if (settledUsd === undefined) {
        reservedUsd += call.usd;
        open.push(call);
      } else spentUsd += settledUsd;
    }
    const used = spentUsd + reservedUsd;
    return {
      month,
      limitUsd: this.#limitUsd,
      spentUsd,
      reservedUsd,
      remainingUsd: Math.max(0, this.#limitUsd - used),
      nearLimit: used >= this.#limitUsd * 0.8,
      open,
    };
  }

  reserve(usd: number, call: CallRecord): string {
    if (!Number.isFinite(usd) || usd < 0) throw new BudgetError('The cost of this call cannot be bounded.');
    const { remainingUsd, limitUsd } = this.budget();
    if (usd > remainingUsd) {
      throw new BudgetError(
        `This reply could cost up to $${usd.toFixed(2)}, and $${remainingUsd.toFixed(2)} remains of this month's $${limitUsd.toFixed(2)} limit. Nothing was sent.`,
      );
    }
    const id = randomUUID();
    this.#append({ type: 'reserve', id, at: this.#now().toISOString(), usd, call });
    return id;
  }

  settle(id: string, usd: number, detail: { usage?: Usage; note?: string } = {}): void {
    if (!Number.isFinite(usd) || usd < 0) throw new BudgetError('A settled cost must be zero or more.');
    this.#append({ type: 'settle', id, at: this.#now().toISOString(), usd, ...detail });
  }

  /** The charge is unknown, so its full reservation stays held until someone checks the bill. */
  markUncertain(id: string, note: string): void {
    this.#append({ type: 'uncertain', id, at: this.#now().toISOString(), note });
  }
}
