import { describe, expect, it, vi } from 'vitest';
import { tripBookingItemSchema, tripBookingSchema } from '@/models/Schema';
import { listSales } from './DashboardSales';
import { db } from './DB';

// The app's database, swapped for an in-memory Postgres.
// oxlint-disable-next-line vitest/prefer-import-in-mock
vi.mock('./DB', async () => {
  const { createTestDb } = await import('./TestDb');

  return { db: await createTestDb() };
});

const addTrip = async (options: {
  mode: 'sandbox' | 'live';
  status: 'booked' | 'failed';
  totalCents: number;
}) => {
  const [trip] = await db
    .insert(tripBookingSchema)
    .values({
      reference: crypto.randomUUID(),
      mode: options.mode,
      travelerName: 'Ada Lovelace',
      travelerEmail: 'ada@example.com',
      createdBy: 'site',
    })
    .returning();

  await db.insert(tripBookingItemSchema).values({
    tripId: trip?.id ?? 0,
    kind: 'flight',
    status: options.status,
    summary: 'BNA to LAS',
    startDate: '2027-03-12',
    totalCents: options.totalCents,
    currency: 'USD',
    prebookId: 'prebook',
  });
};

describe('DashboardSales', () => {
  describe(listSales, () => {
    it('reads only the booked legs of the asked mode', async () => {
      await addTrip({ mode: 'sandbox', status: 'booked', totalCents: 100 });
      await addTrip({ mode: 'sandbox', status: 'failed', totalCents: 200 });
      await addTrip({ mode: 'live', status: 'booked', totalCents: 300 });

      const sales = await listSales({ mode: 'sandbox', since: new Date(0) });

      expect(sales.map((sale) => [sale.totalCents, sale.fromSite])).toStrictEqual([[100, true]]);
    });
  });
});
