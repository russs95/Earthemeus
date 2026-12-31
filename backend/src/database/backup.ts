import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { chmod, mkdir, mkdtemp, open, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import mysql, { type RowDataPacket } from 'mysql2/promise';
import { options, type Access } from './connection.ts';

/** Runs a MySQL tool with its password in a private file, where other programs cannot see it. */
async function run(tool: string, access: Access, args: string[], files: { input?: string; output?: string }): Promise<void> {
  const folder = await mkdtemp(path.join(tmpdir(), 'earthemeus-'));
  const settings = path.join(folder, 'client.cnf');
  try {
    await writeFile(settings, `[client]\nsocket=${access.socketPath}\nuser=${access.user}\npassword="${access.password}"\nprotocol=socket\ndefault-character-set=utf8mb4\n`, { mode: 0o600 });
    const output = files.output ? await open(files.output, 'wx', 0o600) : undefined;
    try {
      const child = spawn(tool, [`--defaults-extra-file=${settings}`, ...args], {
        stdio: [files.input ? 'pipe' : 'ignore', output?.fd ?? 'ignore', 'pipe'],
      });
      let errors = '';
      child.stderr!.on('data', (chunk: Buffer) => { errors += chunk; });
      const finished = new Promise<void>((resolve, reject) => {
        child.on('error', reject);
        child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${tool} failed: ${errors.trim()}`))));
      });
      if (files.input) {
        // If the tool stops early, its own message above says why.
        child.stdin!.on('error', () => {});
        createReadStream(files.input).pipe(child.stdin!);
      }
      await finished;
      await output?.sync();
    } finally {
      await output?.close();
    }
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const COMPLETE = '-- Dump completed';

async function assertComplete(file: string): Promise<void> {
  const handle = await open(file);
  try {
    const { size } = await handle.stat();
    const length = Math.min(size, 200);
    const { buffer } = await handle.read(Buffer.alloc(length), 0, length, size - length);
    if (!buffer.toString('utf8').includes(COMPLETE)) throw new Error(`${file} is not a complete backup.`);
  } finally {
    await handle.close();
  }
}

/** A consistent copy, taken without stopping the server. Not encrypted. */
export async function backUp(access: Access, folder: string, now: Date = new Date()): Promise<string> {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  await chmod(folder, 0o700);
  const file = path.join(folder, `earthemeus-${now.toISOString().replace(/[-:]|\.\d+/g, '')}.sql`);
  const partial = `${file}.partial`;
  try {
    await run('mysqldump', access, ['--single-transaction', '--no-tablespaces', '--set-gtid-purged=OFF', '--hex-blob', access.database], { output: partial });
    await assertComplete(partial);
    await rename(partial, file);
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
  return file;
}

/** Empties the target database, then loads the backup into it. */
export async function restore(access: Access, file: string): Promise<void> {
  await assertComplete(file);
  const connection = await mysql.createConnection(options(access));
  try {
    const [tables] = await connection.query<RowDataPacket[]>('SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()');
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const { name } of tables) await connection.query('DROP TABLE ??', [name]);
  } finally {
    await connection.end();
  }
  await run('mysql', access, [access.database], { input: file });
}

export async function countRows(access: Access): Promise<Record<string, number>> {
  const connection = await mysql.createConnection(options(access));
  try {
    const [tables] = await connection.query<RowDataPacket[]>('SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY table_name');
    const counts: Record<string, number> = {};
    for (const { name } of tables) {
      const [[row]] = await connection.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM ??', [name]);
      counts[name as string] = Number(row!.total);
    }
    return counts;
  } finally {
    await connection.end();
  }
}
