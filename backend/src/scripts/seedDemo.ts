import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { createPrismaClient } from '../db';
import { runScript } from './runScript';

export interface DemoVehicle {
  make: string;
  model: string;
  category: string;
  /** US dollars. */
  price: number;
  quantity: number;
}

/**
 * Demo data so a fresh deployment has something to browse, search and buy.
 * The Mustang is sold out on purpose, so the disabled Purchase button is visible.
 */
export const DEMO_VEHICLES: DemoVehicle[] = [
  { make: 'Toyota', model: 'Corolla', category: 'Sedan', price: 22050, quantity: 6 },
  { make: 'Honda', model: 'Civic', category: 'Sedan', price: 24250, quantity: 4 },
  { make: 'Ford', model: 'F-150', category: 'Truck', price: 38810, quantity: 3 },
  { make: 'Tesla', model: 'Model 3', category: 'Electric', price: 38990, quantity: 2 },
  { make: 'Subaru', model: 'Outback', category: 'Wagon', price: 29235, quantity: 5 },
  { make: 'Jeep', model: 'Wrangler', category: 'SUV', price: 33190, quantity: 2 },
  { make: 'BMW', model: '3 Series', category: 'Sedan', price: 45500, quantity: 1 },
  { make: 'Mazda', model: 'MX-5 Miata', category: 'Convertible', price: 29930, quantity: 2 },
  { make: 'Ford', model: 'Mustang', category: 'Coupe', price: 31920, quantity: 0 },
];

/**
 * Adds each demo vehicle that is not there yet, matched by make and model.
 * Existing rows are never changed, so re-running it does not undo purchases or restocks.
 * @returns how many vehicles were created.
 */
export async function seedDemoVehicles(db: PrismaClient): Promise<number> {
  let created = 0;
  for (const vehicle of DEMO_VEHICLES) {
    const existing = await db.vehicle.findFirst({ where: { make: vehicle.make, model: vehicle.model } });
    if (!existing) {
      await db.vehicle.create({ data: vehicle });
      created += 1;
    }
  }
  return created;
}

/** Command-line entry: seeds demo vehicles into the database chosen by the environment. */
export async function main(env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const db = createPrismaClient(env);
  try {
    const created = await seedDemoVehicles(db);
    console.log(`Created ${created} demo vehicle(s); ${DEMO_VEHICLES.length - created} already existed`);
  } finally {
    await db.$disconnect();
  }
}

if (require.main === module) {
  void runScript(main);
}
