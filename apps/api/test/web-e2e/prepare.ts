// 화면 E2E가 API를 띄우기 전에 실행한다. 전용 테스트 DB가 아니면 여기서 멈춘다.
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { testEnv } from '../test-env.js';

const connectionString = testEnv.TEST_DATABASE_URL;
if (!connectionString) throw new Error('TEST_DATABASE_URL is required');
// API는 DATABASE_URL로 접속하므로 검증한 테스트 DB와 같아야 한다.
if (process.env.DATABASE_URL !== connectionString)
  throw new Error('DATABASE_URL must equal TEST_DATABASE_URL');

const pool = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
try {
  await migrate(drizzle(pool), {
    migrationsFolder: fileURLToPath(new URL('../../drizzle/', import.meta.url)),
  });
} finally {
  await pool.end();
}
