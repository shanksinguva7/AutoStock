import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { createPrismaClient } from '../db';
import { PrismaUserRepository } from '../repositories/userRepository';
import { AuthService } from '../services/authService';
import { loadAdminCredentials, loadAuthConfig } from '../config';
import { runScript } from './runScript';

/** Creates the demo admin if it does not exist yet. Running it again changes nothing. */
export async function seed(db: PrismaClient, env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const { email, password } = loadAdminCredentials(env);
  const authService = new AuthService(new PrismaUserRepository(db), loadAuthConfig(env));
  const { created } = await authService.ensureAdmin(email, password);
  console.log(created ? `Created admin ${email}` : `Admin ${email} already exists, nothing to do`);
}

/** Command-line entry: seeds the database chosen by the environment (Turso or the local file). */
export async function main(env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const db = createPrismaClient(env);
  try {
    await seed(db, env);
  } finally {
    await db.$disconnect();
  }
}

if (require.main === module) {
  void runScript(main);
}
