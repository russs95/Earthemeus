import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import mysql, { type Connection, type RowDataPacket } from 'mysql2/promise';
import { options, type Access } from './connection.ts';

interface Migration {
  name: string;
  sql: string;
  sha256: string;
}

async function filesIn(folder: string): Promise<Migration[]> {
  const names = (await readdir(folder)).filter((name) => name.endsWith('.sql')).sort();
  return Promise.all(names.map(async (name) => {
    const sql = await readFile(path.join(folder, name), 'utf8');
    return { name, sql, sha256: createHash('sha256').update(sql).digest('hex') };
  }));
}

/** Compares the files with what has been applied, and refuses to go on from a doubtful state. */
async function pendingIn(connection: Connection, files: Migration[]): Promise<Migration[]> {
  await connection.query(`CREATE TABLE IF NOT EXISTS migrations_tb (
    name VARCHAR(200) NOT NULL PRIMARY KEY,
    sha256 CHAR(64) NOT NULL,
    started_at DATETIME(3) NOT NULL,
    finished_at DATETIME(3) NULL
  ) ENGINE = InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs`);
  const [rows] = await connection.query<RowDataPacket[]>('SELECT name, sha256, finished_at FROM migrations_tb ORDER BY name');
  for (const row of rows) {
    const file = files.find(({ name }) => name === row.name);
    if (!row.finished_at) throw new Error(`${row.name} stopped partway. Restore the last backup before going on. See docs/running.md.`);
    if (!file) throw new Error(`${row.name} was applied, but its file is missing. This code may be older than the database.`);
    if (file.sha256 !== row.sha256) throw new Error(`${row.name} has changed since it was applied. Undo the edit and add a new migration.`);
  }
  return files.filter(({ name }) => !rows.some((row) => row.name === name));
}

/**
 * MySQL cannot undo a change to a table, so each migration is marked as started and then finished.
 * `beforeChange` runs only when an existing database is about to change.
 */
export async function migrate(access: Access, folder: string, beforeChange?: () => Promise<void>): Promise<string[]> {
  const files = await filesIn(folder);
  const connection = await mysql.createConnection({ ...options(access), multipleStatements: true });
  try {
    const [[lock]] = await connection.query<RowDataPacket[]>("SELECT GET_LOCK('earthemeus_migrations', 5) AS held");
    if (lock?.held !== 1) throw new Error('Another migration is running.');
    const pending = await pendingIn(connection, files);
    if (pending.length && pending.length < files.length) await beforeChange?.();
    for (const { name, sql, sha256 } of pending) {
      await connection.execute('INSERT INTO migrations_tb (name, sha256, started_at) VALUES (?, ?, UTC_TIMESTAMP(3))', [name, sha256]);
      await connection.query(sql);
      await connection.execute('UPDATE migrations_tb SET finished_at = UTC_TIMESTAMP(3) WHERE name = ?', [name]);
    }
    return pending.map(({ name }) => name);
  } finally {
    await connection.end();
  }
}
