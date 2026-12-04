import request from 'supertest';
import { Express } from 'express';
import { PrismaClient } from '@prisma/client';

const TEST_PORT = '4999';

interface LoadedServer {
  app: Express;
  db: PrismaClient;
  listen: jest.Mock;
}

/**
 * Loads src/server.ts fresh with the given extra env, so each test sees its own module state.
 * listen is replaced inside the same isolated registry, so no real port is ever opened.
 */
function loadServer(extraEnv: NodeJS.ProcessEnv): LoadedServer {
  const savedEnv = { ...process.env };
  Object.assign(process.env, extraEnv);
  try {
    let loaded!: LoadedServer;
    jest.isolateModules(() => {
      const listen = jest.fn();
      require('express').application.listen = listen;
      loaded = { app: require('../src/server').default, db: require('../src/db').prisma, listen };
    });
    return loaded;
  } finally {
    process.env = savedEnv;
  }
}

describe('server entry point', () => {
  const dbs: PrismaClient[] = [];

  afterAll(async () => {
    await Promise.all(dbs.map((db) => db.$disconnect()));
  });

  it('exports the app without listening when running on Vercel', async () => {
    const { app, db, listen } = loadServer({ VERCEL: '1' });
    dbs.push(db);

    expect(listen).not.toHaveBeenCalled();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
  });

  it('listens on PORT when not running on Vercel', () => {
    const { db, listen } = loadServer({ VERCEL: '', PORT: TEST_PORT });
    dbs.push(db);

    expect(listen).toHaveBeenCalledWith(Number(TEST_PORT), expect.any(Function));
  });

  it('logs the local URL once it is listening', () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const { db, listen } = loadServer({ VERCEL: '', PORT: TEST_PORT });
    dbs.push(db);

    const onListening = listen.mock.calls[0][1];
    onListening();

    expect(logSpy).toHaveBeenCalledWith(`API listening on http://localhost:${TEST_PORT}`);
    logSpy.mockRestore();
  });
});
