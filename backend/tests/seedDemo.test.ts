import { PrismaClient } from '@prisma/client';
import { DEMO_VEHICLES, seedDemoVehicles } from '../src/scripts/seedDemo';

describe('demo vehicle seed', () => {
  const db = new PrismaClient();

  beforeEach(async () => {
    await db.vehicle.deleteMany();
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it('defines 8 to 10 valid demo vehicles with exactly one out of stock', () => {
    expect(DEMO_VEHICLES.length).toBeGreaterThanOrEqual(8);
    expect(DEMO_VEHICLES.length).toBeLessThanOrEqual(10);
    expect(DEMO_VEHICLES.filter((vehicle) => vehicle.quantity === 0)).toHaveLength(1);
    for (const vehicle of DEMO_VEHICLES) {
      expect(vehicle.price).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(vehicle.quantity)).toBe(true);
    }
  });

  it('creates every demo vehicle on an empty database', async () => {
    await expect(seedDemoVehicles(db)).resolves.toBe(DEMO_VEHICLES.length);

    const stored = await db.vehicle.findMany({ select: { make: true, model: true, category: true, price: true, quantity: true } });
    expect(stored).toEqual(expect.arrayContaining(DEMO_VEHICLES));
    expect(stored).toHaveLength(DEMO_VEHICLES.length);
  });

  it('is idempotent: a second run creates nothing and does not duplicate vehicles', async () => {
    await seedDemoVehicles(db);

    await expect(seedDemoVehicles(db)).resolves.toBe(0);
    await expect(db.vehicle.count()).resolves.toBe(DEMO_VEHICLES.length);
  });

  it('leaves an existing vehicle with the same make and model untouched, so purchases are not undone', async () => {
    const [first] = DEMO_VEHICLES;
    await db.vehicle.create({ data: { ...first, quantity: 99 } });

    await expect(seedDemoVehicles(db)).resolves.toBe(DEMO_VEHICLES.length - 1);

    const kept = await db.vehicle.findMany({ where: { make: first.make, model: first.model } });
    expect(kept).toHaveLength(1);
    expect(kept[0].quantity).toBe(99);
  });
});
