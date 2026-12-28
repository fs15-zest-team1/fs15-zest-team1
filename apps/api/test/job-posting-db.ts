import { fileURLToPath } from 'node:url';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import type { Client } from 'pg';

// JOB specs run alongside APP's migrator. Keep both the DDL and fixtures
// local to this connection, without updating the shared migration journal.
export async function beginJobPostingTest(client: Client) {
  await client.query('BEGIN');
  await client.query('SET LOCAL search_path TO pg_temp');
  const migrations = readMigrationFiles({
    migrationsFolder: fileURLToPath(new URL('../drizzle/', import.meta.url)),
  });
  for (const migration of migrations) {
    for (const statement of migration.sql) {
      // Drizzle qualifies enums and foreign keys even with a search_path.
      await client.query(statement.replaceAll('"public".', '"pg_temp".'));
    }
  }
}
