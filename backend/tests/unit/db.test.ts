import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { PrismaClient } from '@prisma/client';
import { createPrismaClient } from '../../src/db';

// Built by globalSetup from the Prisma schema; copied so the libSQL path gets the same tables.
const TEST_DB_PATH = join(__dirname, '..', '..', 'prisma', 'test.db');
const TURSO_ONLY_MAKE = 'OnlyInLibsqlFile';

describe('createPrismaClient', () => {
  let tempDir: string;
  let libsqlUrl: string;
  const clients: PrismaClient[] = [];

  beforeAll(async () => {
    // A local libSQL file stands in for Turso: same adapter and protocol code, no network or secrets.
    tempDir = mkdtempSync(join(tmpdir(), 'autostock-libsql-'));
    const libsqlFile = join(tempDir, 'libsql.db');
    copyFileSync(TEST_DB_PATH, libsqlFile);
    libsqlUrl = `file:${libsqlFile}`;

    const libsql = createClient({ url: libsqlUrl });
    await libsql.execute('DELETE FROM Vehicle');
    await libsql.execute({
      sql: 'INSERT INTO Vehicle (make, model, category, price, quantity) VALUES (?, ?, ?, ?, ?)',
      args: [TURSO_ONLY_MAKE, 'Model', 'Sedan', 1000, 1],
    });
    libsql.close();
  });

  afterAll(async () => {
    await Promise.all(clients.map((client) => client.$disconnect()));
    rmSync(tempDir, { recursive: true, force: true });
  });

  function track(client: PrismaClient): PrismaClient {
    clients.push(client);
    return client;
  }

  it('uses the local SQLite file from DATABASE_URL when TURSO_DATABASE_URL is not set', async () => {
    const client = track(createPrismaClient({}));

    await expect(client.vehicle.findFirst({ where: { make: TURSO_ONLY_MAKE } })).resolves.toBeNull();
  });

  it('connects through the libSQL adapter when TURSO_DATABASE_URL is set', async () => {
    const client = track(createPrismaClient({ TURSO_DATABASE_URL: libsqlUrl, TURSO_AUTH_TOKEN: 'unused-for-files' }));

    const vehicles = await client.vehicle.findMany();

    expect(vehicles.map((vehicle) => vehicle.make)).toEqual([TURSO_ONLY_MAKE]);
  });

  it('throws when TURSO_DATABASE_URL is set without TURSO_AUTH_TOKEN', () => {
    expect(() => createPrismaClient({ TURSO_DATABASE_URL: libsqlUrl })).toThrow(/TURSO_AUTH_TOKEN/);
  });
});
