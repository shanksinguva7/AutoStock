import { PrismaClient } from '@prisma/client';
import { PrismaLibSQL } from '@prisma/adapter-libsql';
import { loadTursoConfig } from './config';

/**
 * Builds the Prisma client for the current environment.
 * With TURSO_DATABASE_URL set it goes through the libSQL driver adapter (hosted Turso);
 * otherwise it uses the SQLite file in DATABASE_URL, which local dev and the tests rely on.
 */
export function createPrismaClient(env: NodeJS.ProcessEnv = process.env): PrismaClient {
  const turso = loadTursoConfig(env);
  if (!turso) {
    return new PrismaClient();
  }
  return new PrismaClient({ adapter: new PrismaLibSQL({ url: turso.url, authToken: turso.authToken }) });
}

export const prisma = createPrismaClient();
