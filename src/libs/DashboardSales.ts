import { and, eq, gte } from 'drizzle-orm';
import { tripBookingItemSchema, tripBookingSchema } from '@/models/Schema';
import { db } from './DB';

/**
 * Reads the booked US dollar legs of one Nuitee mode since a date, so sandbox money never mixes with live.
 * @param options - The mode and the earliest booking time.
 * @returns One sale per booked flight or hotel.
 */
export const listSales = async (options: { mode: 'sandbox' | 'live'; since: Date }) => {
  const rows = await db
    .select({
      tripId: tripBookingItemSchema.tripId,
      totalCents: tripBookingItemSchema.totalCents,
      commissionCents: tripBookingItemSchema.commissionCents,
      createdAt: tripBookingItemSchema.createdAt,
      createdBy: tripBookingSchema.createdBy,
    })
    .from(tripBookingItemSchema)
    .innerJoin(tripBookingSchema, eq(tripBookingItemSchema.tripId, tripBookingSchema.id))
    .where(
      and(
        eq(tripBookingItemSchema.status, 'booked'),
        eq(tripBookingItemSchema.currency, 'USD'),
        eq(tripBookingSchema.mode, options.mode),
        gte(tripBookingItemSchema.createdAt, options.since),
      ),
    );

  return rows.map(({ createdBy, ...row }) => ({ ...row, fromSite: createdBy === 'site' }));
};
