import 'dotenv/config';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { createClient, Client } from '@libsql/client';
import { loadTursoConfig } from '../config';
import { runScript } from './runScript';

const SCHEMA_PATH = join(__dirname, '..', '..', 'prisma', 'schema.prisma');
// The app's own tables, leaving out SQLite and libSQL internals.
const APP_TABLES_SQL =
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'libsql_%'";

export type SchemaResult = 'applied' | 'skipped';

/**
 * Produces the SQL that creates the whole schema from scratch.
 * Prisma Migrate cannot talk to libSQL over the network, so we ask it for the SQL instead.
 */
export function generateSchemaSql(): string {
  return execSync(`npx prisma migrate diff --from-empty --to-schema-datamodel "${SCHEMA_PATH}" --script`, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/**
 * Creates the tables on the Turso database named by TURSO_DATABASE_URL.
 * The generated SQL is plain CREATE TABLE, so it only runs on an empty database;
 * a database that already has tables is left alone, which makes the script safe to repeat.
 */
export async function applyTursoSchema(env: NodeJS.ProcessEnv = process.env): Promise<SchemaResult> {
  const turso = loadTursoConfig(env);
  if (!turso) {
    throw new Error('TURSO_DATABASE_URL is not set; refusing to touch any other database');
  }
  const client = createClient(turso);
  try {
    if (await hasAppTables(client)) {
      return 'skipped';
    }
    await client.executeMultiple(generateSchemaSql());
    return 'applied';
  } finally {
    client.close();
  }
}

async function hasAppTables(client: Client): Promise<boolean> {
  const result = await client.execute(APP_TABLES_SQL);
  return result.rows.length > 0;
}

/** Command-line entry: applies the schema to Turso and says what happened. */
export async function main(env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const result = await applyTursoSchema(env);
  console.log(result === 'applied' ? 'Created the schema on Turso' : 'Turso already has tables, nothing to do');
}

if (require.main === module) {
  void runScript(main);
}
