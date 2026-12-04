import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { applyTursoSchema, generateSchemaSql } from '../src/scripts/tursoSchema';

// Lists the app's own tables, leaving out SQLite and libSQL internals.
const APP_TABLES_SQL =
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'libsql_%' ORDER BY name";

describe('Turso schema script', () => {
  let tempDir: string;

  beforeAll(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'autostock-turso-schema-'));
  });

  afterAll(() => {
    try {
      rmSync(tempDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    } catch {
      // On Windows libSQL can keep a closed file locked until the process exits; the OS temp dir cleans it up.
    }
  });

  /** An empty local libSQL file stands in for a fresh Turso database. */
  function envFor(file: string): NodeJS.ProcessEnv {
    return { TURSO_DATABASE_URL: `file:${join(tempDir, file)}`, TURSO_AUTH_TOKEN: 'unused-for-files' };
  }

  async function appTables(url: string): Promise<string[]> {
    const client = createClient({ url });
    try {
      const result = await client.execute(APP_TABLES_SQL);
      return result.rows.map((row) => String(row.name));
    } finally {
      client.close();
    }
  }

  it('generates CREATE TABLE statements for every model in the Prisma schema', () => {
    const sql = generateSchemaSql();

    expect(sql).toContain('CREATE TABLE "User"');
    expect(sql).toContain('CREATE TABLE "Vehicle"');
    expect(sql).toContain('CREATE UNIQUE INDEX "User_email_key"');
  });

  it('creates the User and Vehicle tables on an empty database', async () => {
    const env = envFor('fresh.db');

    await expect(applyTursoSchema(env)).resolves.toBe('applied');

    await expect(appTables(env.TURSO_DATABASE_URL!)).resolves.toEqual(['User', 'Vehicle']);
  });

  it('skips a database that already has tables and keeps its rows', async () => {
    const env = envFor('existing.db');
    await applyTursoSchema(env);
    const client = createClient({ url: env.TURSO_DATABASE_URL! });
    await client.execute("INSERT INTO Vehicle (make, model, category, price, quantity) VALUES ('Kept', 'Row', 'SUV', 1, 1)");

    await expect(applyTursoSchema(env)).resolves.toBe('skipped');

    const result = await client.execute('SELECT COUNT(*) AS total FROM Vehicle');
    client.close();
    expect(Number(result.rows[0].total)).toBe(1);
  });

  it('refuses to run without TURSO_DATABASE_URL so it never targets the local database by accident', async () => {
    await expect(applyTursoSchema({})).rejects.toThrow(/TURSO_DATABASE_URL/);
  });
});
