import { randomBytes } from 'node:crypto';
import { APP_USER, CHECK_DATABASE, DATABASE, MIGRATION_USER } from './connection.ts';

/** Meets MySQL's strictest password policy, and needs no quoting in an environment file. */
export const newPassword = (): string => `${randomBytes(24).toString('base64url')}-aA1`;

const quoted = (password: string): string => {
  if (!/^[\w-]+$/.test(password)) throw new Error('A database password may hold only letters, digits, _ and -.');
  return `'${password}'`;
};

/** Run once as MySQL's administrator. Safe to run again, and it never removes records. */
export function setupSql(appPassword: string, migrationPassword: string): string {
  const user = (name: string, password: string) =>
    `CREATE USER IF NOT EXISTS '${name}'@'localhost' IDENTIFIED BY ${quoted(password)};
ALTER USER '${name}'@'localhost' IDENTIFIED BY ${quoted(password)};
`;
  return `CREATE DATABASE IF NOT EXISTS ${DATABASE} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;
CREATE DATABASE IF NOT EXISTS ${CHECK_DATABASE} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;
${user(APP_USER, appPassword)}${user(MIGRATION_USER, migrationPassword)}GRANT SELECT, INSERT ON ${DATABASE}.* TO '${APP_USER}'@'localhost';
GRANT ALL PRIVILEGES ON ${DATABASE}.* TO '${MIGRATION_USER}'@'localhost';
GRANT ALL PRIVILEGES ON ${CHECK_DATABASE}.* TO '${MIGRATION_USER}'@'localhost';
`;
}

/** Replaces one setting in an environment file, or adds it at the end. */
export function withSetting(text: string, name: string, value: string): string {
  const line = `${name}=${value}`;
  const found = new RegExp(`^${name}=.*$`, 'm');
  if (found.test(text)) return text.replace(found, () => line);
  return `${text}${text && !text.endsWith('\n') ? '\n' : ''}${line}\n`;
}
