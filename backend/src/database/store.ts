import mysql, { type Pool } from 'mysql2/promise';
import type { DatabaseState, Provenance, ReplyRecord } from '../api/types.ts';
import { options, type Access } from './connection.ts';

export interface SavedExchange {
  /** 1 for the first exchange. */
  number: number;
  asked: string;
  answer: string;
  reply: Pick<ReplyRecord, 'callId' | 'at' | 'model' | 'outcome' | 'costUsd'>;
}

export interface ConversationStore {
  state(): Promise<DatabaseState>;
  /** Saves all of these exchanges or none. */
  save(id: string, provenance: Provenance, exchanges: SavedExchange[]): Promise<void>;
  close(): Promise<void>;
}

export class MysqlStore implements ConversationStore {
  readonly #pool: Pool;

  constructor(access: Access) {
    this.#pool = mysql.createPool({ ...options(access), connectionLimit: 4 });
  }

  async state(): Promise<DatabaseState> {
    try {
      await this.#pool.query('SELECT 1 FROM messages_tb LIMIT 1');
      return 'ready';
    } catch (error) {
      console.error('The database cannot be used:', error instanceof Error ? error.message : error);
      return 'unavailable';
    }
  }

  async save(id: string, provenance: Provenance, exchanges: SavedExchange[]): Promise<void> {
    const connection = await this.#pool.getConnection();
    try {
      await connection.beginTransaction();
      if (exchanges[0]?.number === 1) {
        await connection.execute(
          `INSERT INTO conversations_tb
            (id, channel, provider, model, effort, context_sha256, approved_by_both_authors, documents, started_at)
            VALUES (?, 'private_chat', ?, ?, ?, ?, ?, ?, ?)`,
          [id, provenance.provider, provenance.model, provenance.effort, provenance.contextSha256,
            provenance.approvedByBothAuthors, JSON.stringify(provenance.documents), new Date(exchanges[0].reply.at)],
        );
      }
      for (const { number, asked, answer, reply } of exchanges) {
        const at = new Date(reply.at);
        await connection.execute(
          "INSERT INTO messages_tb (conversation_id, position, speaker, text, created_at) VALUES (?, ?, 'author', ?, ?)",
          [id, number * 2 - 1, asked, at],
        );
        await connection.execute(
          `INSERT INTO messages_tb (conversation_id, position, speaker, text, call_id, model, outcome, cost_usd, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, number * 2, provenance.provider === 'mock' ? 'mock' : 'earthemeus', answer,
            reply.callId, reply.model, reply.outcome, reply.costUsd.toFixed(8), at],
        );
      }
      await connection.commit();
      connection.release();
    } catch (error) {
      // Closing the connection undoes the transaction, even when the connection itself has failed.
      connection.destroy();
      throw error;
    }
  }

  close(): Promise<void> {
    return this.#pool.end();
  }
}
