import 'dotenv/config';
import type { Express } from 'express';
import { createApp } from './createApp';
import { prisma } from './db';

const DEFAULT_PORT = 4000;

const app: Express = createApp(prisma);

// Vercel sets VERCEL and runs the exported app as a function, so it must not open a port.
// Everywhere else (local dev, `npm start`) the process serves HTTP itself.
if (!process.env.VERCEL) {
  const port = Number(process.env.PORT) || DEFAULT_PORT;
  app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}

export default app;
