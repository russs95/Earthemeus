import type { ConnectionOptions } from 'mysql2/promise';

export const DATABASE = 'earthemeus';
/** Backups are restored here to check them, away from the real records. */
export const CHECK_DATABASE = 'earthemeus_restore';
export const APP_USER = 'earthemeus_app';
export const MIGRATION_USER = 'earthemeus_migration';
/** Ubuntu's MySQL listens here. Only MySQL can create this file, so nothing can pose as the server. */
export const SOCKET = '/run/mysqld/mysqld.sock';

export interface Access {
  socketPath: string;
  user: string;
  password: string;
  database: string;
}

export const options = (access: Access): ConnectionOptions => ({
  ...access,
  charset: 'utf8mb4',
  timezone: 'Z',
  connectTimeout: 5_000,
});
