import { date, index, integer, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
import type { PayAtHotelFee } from '@/utils/NuiteeConnect';

// This file defines the structure of your database tables using the Drizzle ORM.

// To modify the database schema:
// 1. Update this file with your desired changes.
// 2. Generate a new migration by running: `npm run db:generate`

// The generated migration file will reflect your schema changes.
// It automatically run the command `db-server:file`, which apply the migration before Next.js starts in development mode,
// Alternatively, if your database is running, you can run `npm run db:migrate` and there is no need to restart the server.

export const counterSchema = pgTable('counter', {
  id: serial('id').primaryKey(),
  count: integer('count').default(0),
  updatedAt: timestamp('updated_at', { mode: 'date' })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  createdAt: timestamp('created_at', { mode: 'date' }).defaultNow().notNull(),
});

/**
 * Where a supplier booking stands. `booking`: the call to Nuitee is under way. `unknown`: the call timed out, so
 * the booking may exist; check Nuitee before booking again. `not_booked`: skipped because the flight didn't book.
 */
export const TRIP_ITEM_STATUSES = [
  'booking',
  'booked',
  'failed',
  'unknown',
  'not_booked',
  'cancel_pending',
  'cancelled',
] as const;

// One row per booking form sent from the hub. `reference` comes from the form, so sending it twice books once.
export const tripBookingSchema = pgTable('trip_booking', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  mode: text('mode', { enum: ['sandbox', 'live'] }).notNull(),
  travelerName: text('traveler_name').notNull(),
  travelerEmail: text('traveler_email').notNull(),
  createdBy: text('created_by').notNull(),
  updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  createdAt: timestamp('created_at', { mode: 'date', withTimezone: true }).defaultNow().notNull(),
});

// One row per supplier booking in a trip: its flight, its hotel. Amounts are in cents.
export const tripBookingItemSchema = pgTable(
  'trip_booking_item',
  {
    id: serial('id').primaryKey(),
    tripId: integer('trip_id')
      .notNull()
      .references(() => tripBookingSchema.id),
    kind: text('kind', { enum: ['flight', 'hotel'] }).notNull(),
    status: text('status', { enum: TRIP_ITEM_STATUSES }).notNull(),
    summary: text('summary').notNull(),
    startDate: date('start_date', { mode: 'string' }).notNull(),
    endDate: date('end_date', { mode: 'string' }),
    totalCents: integer('total_cents').notNull(),
    currency: text('currency').notNull(),
    commissionCents: integer('commission_cents'),
    prebookId: text('prebook_id').notNull(),
    bookingId: text('booking_id'),
    supplierStatus: text('supplier_status'),
    confirmation: text('confirmation'),
    refundCents: integer('refund_cents'),
    // Hotels only: taxes and fees the guest pays at the hotel, on top of the total.
    payAtHotel: jsonb('pay_at_hotel').$type<PayAtHotelFee[]>(),
    error: text('error'),
    updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('trip_booking_item_trip_id_idx').on(table.tripId)],
);
