import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadConfig } from './config.ts';
import { backUp, countRows, restore } from './database/backup.ts';
import { CHECK_DATABASE, DATABASE, MIGRATION_USER, type Access } from './database/connection.ts';
import { migrate } from './database/migrate.ts';
import { newPassword, setupSql, withSetting } from './database/setup.ts';

const [command, ...args] = process.argv.slice(2);
const { root, dataDir, databaseSocket: socketPath } = loadConfig();
const backups = path.join(dataDir, 'backups');

function access(database = DATABASE): Access {
  const password = process.env.DB_MIGRATION_PASSWORD?.trim();
  if (!password) throw new Error('The database is not set up yet. Run: npm run db:setup');
  return { socketPath, user: MIGRATION_USER, password, database };
}

async function applyMigrations(): Promise<void> {
  const applied = await migrate(access(), path.join(root, 'database/migrations'), async () => {
    console.log(`Backed up first: ${path.relative(root, await backUp(access(), backups))}`);
  });
  console.log(applied.length ? `Applied ${applied.join(', ')}.` : 'The database is up to date.');
}

function saveSetting(file: string, name: string, value: string, fallback = ''): void {
  const target = path.join(root, file);
  const text = existsSync(target) ? readFileSync(target, 'utf8') : fallback;
  writeFileSync(target, withSetting(text, name, value), { mode: 0o600 });
  chmodSync(target, 0o600);
}

async function setup(): Promise<void> {
  const app = process.env.DB_APP_PASSWORD?.trim() || newPassword();
  const migration = process.env.DB_MIGRATION_PASSWORD?.trim() || newPassword();
  console.log('Creating the database and its two users. sudo may ask for your computer password.');
  // The passwords go in through standard input, so they never appear in a list of running programs.
  const { status, error } = spawnSync('sudo', ['mysql'], { input: setupSql(app, migration), stdio: ['pipe', 'inherit', 'inherit'] });
  if (error || status !== 0) throw new Error('MySQL setup did not finish, so no settings were changed.');
  saveSetting('.env', 'DB_APP_PASSWORD', app, readFileSync(path.join(root, '.env.example'), 'utf8'));
  saveSetting('.env.migration', 'DB_MIGRATION_PASSWORD', migration, '# Used only by the npm run db: commands. The server never reads this file.\n');
  process.env.DB_MIGRATION_PASSWORD = migration;
  await applyMigrations();
  console.log('Done. Restart Earthemeus to begin saving to the database.');
}

async function bringBack(): Promise<void> {
  const file = args.find((arg) => !arg.startsWith('--'));
  if (!file) throw new Error('Name the backup: npm run db:restore -- data/backups/<file>.sql');
  const source = path.resolve(root, file);
  if (args.includes('--live')) {
    console.log(`Current records backed up first: ${path.relative(root, await backUp(access(), backups))}`);
    await restore(access(), source);
    await applyMigrations();
    console.log('Restored. These are now the live records:');
    console.table(await countRows(access()));
    return;
  }
  await restore(access(CHECK_DATABASE), source);
  console.log(`The backup loads. Rows in it, in the separate ${CHECK_DATABASE} database:`);
  console.table(await countRows(access(CHECK_DATABASE)));
  console.log('The live records were not touched. Add --live to replace them with this backup.');
}

const commands: Record<string, () => Promise<void>> = {
  setup,
  migrate: applyMigrations,
  backup: async () => console.log(`Backed up to ${path.relative(root, await backUp(access(), backups))}`),
  restore: bringBack,
};

try {
  const action = commands[command ?? ''];
  if (!action) throw new Error(`Use one of: ${Object.keys(commands).join(', ')}.`);
  await action();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
