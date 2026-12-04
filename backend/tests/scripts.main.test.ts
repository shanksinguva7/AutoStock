import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { runScript } from '../src/scripts/runScript';
import { main as seedMain } from '../src/scripts/seed';
import { DEMO_VEHICLES, main as seedDemoMain } from '../src/scripts/seedDemo';
import { main as tursoSchemaMain } from '../src/scripts/tursoSchema';
import { makeTempDir, removeTempDir } from './helpers/tempDir';

describe('script entry points', () => {
  const db = new PrismaClient();
  let logSpy: jest.SpyInstance;
  let tempDir: string;

  beforeAll(() => {
    tempDir = makeTempDir('autostock-scripts-');
  });

  beforeEach(async () => {
    logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    await db.vehicle.deleteMany();
    await db.user.deleteMany();
  });

  afterEach(() => {
    logSpy.mockRestore();
  });

  afterAll(async () => {
    await db.$disconnect();
    removeTempDir(tempDir);
  });

  describe('runScript', () => {
    const savedExitCode = process.exitCode;

    afterEach(() => {
      process.exitCode = savedExitCode;
    });

    it('prints the error and sets exit code 1 when main fails', async () => {
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      const failure = new Error('boom');

      await runScript(() => Promise.reject(failure));

      expect(errorSpy).toHaveBeenCalledWith(failure);
      expect(process.exitCode).toBe(1);
      errorSpy.mockRestore();
    });

    it('leaves the exit code alone when main succeeds', async () => {
      await runScript(() => Promise.resolve());

      expect(process.exitCode).toBe(savedExitCode);
    });
  });

  it('admin seed main creates the admin in the local database when Turso is not configured', async () => {
    await seedMain({ ...process.env, ADMIN_EMAIL: 'main@autostock.test', ADMIN_PASSWORD: 'main-pass-123' });

    await expect(db.user.count({ where: { email: 'main@autostock.test', role: 'admin' } })).resolves.toBe(1);
  });

  it('demo seed main creates the demo vehicles and reports how many it added', async () => {
    await seedDemoMain({ ...process.env });

    await expect(db.vehicle.count()).resolves.toBe(DEMO_VEHICLES.length);
    expect(logSpy).toHaveBeenCalledWith(`Created ${DEMO_VEHICLES.length} demo vehicle(s); 0 already existed`);
  });

  it('Turso schema main reports a fresh apply, then that there is nothing to do', async () => {
    const env = { TURSO_DATABASE_URL: `file:${join(tempDir, 'main.db')}`, TURSO_AUTH_TOKEN: 'unused-for-files' };

    await tursoSchemaMain(env);
    await tursoSchemaMain(env);

    expect(logSpy.mock.calls).toEqual([['Created the schema on Turso'], ['Turso already has tables, nothing to do']]);
  });
});
