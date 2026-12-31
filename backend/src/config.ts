import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_USER, DATABASE, SOCKET, type Access } from './database/connection.ts';

export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
export type Effort = (typeof EFFORTS)[number];

export interface Config {
  root: string;
  dataDir: string;
  provider: 'mock' | 'anthropic';
  model: string;
  effort: Effort;
  maxOutputTokens: number;
  monthlyLimitUsd: number;
  port: number;
  databaseSocket: string;
  /** Missing until `npm run db:setup` has run. Her records are then saved as files alone. */
  database?: Access;
}

function numberFrom(env: NodeJS.ProcessEnv, name: string, fallback: number, min: number): number {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min) {
    throw new Error(`${name} must be a number of at least ${min}, not "${raw}".`);
  }
  return value;
}

function integerFrom(env: NodeJS.ProcessEnv, name: string, fallback: number, min: number): number {
  const value = numberFrom(env, name, fallback, min);
  if (!Number.isInteger(value)) throw new Error(`${name} must be a whole number.`);
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const provider = env.MODEL_PROVIDER?.trim() || 'mock';
  if (provider !== 'mock' && provider !== 'anthropic') {
    throw new Error(`MODEL_PROVIDER must be mock or anthropic, not "${provider}".`);
  }
  const effort = (env.MODEL_EFFORT?.trim() || 'medium') as Effort;
  if (!EFFORTS.includes(effort)) {
    throw new Error(`MODEL_EFFORT must be one of ${EFFORTS.join(', ')}, not "${effort}".`);
  }
  const databaseSocket = env.DB_SOCKET?.trim() || SOCKET;
  const password = env.DB_APP_PASSWORD?.trim();
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  return {
    root,
    dataDir: path.join(root, 'data'),
    provider,
    model: provider === 'mock' ? 'mock' : env.MODEL_ID?.trim() || 'claude-opus-5-6',
    effort,
    maxOutputTokens: integerFrom(env, 'MAX_OUTPUT_TOKENS', 16_000, 1_024),
    monthlyLimitUsd: numberFrom(env, 'MONTHLY_LIMIT_USD', 25, 0),
    port: integerFrom(env, 'PORT', 4180, 0),
    databaseSocket,
    ...(password && { database: { socketPath: databaseSocket, user: APP_USER, password, database: DATABASE } }),
  };
}
