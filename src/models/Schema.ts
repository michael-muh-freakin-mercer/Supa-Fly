import {
  date,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { PayAtHotelFee } from '@/utils/NuiteeConnect';
import type {
  BuildProgress,
  BuildResult,
  SiteContact,
  SitePackage,
  TripRequest,
} from '@/utils/SitePackage';
import type { ProfileAnswers } from '@/validations/ProfileValidation';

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
 * Where a supplier booking stands. `held`: prebooked on the public site, waiting for the traveler's card. `paid`: the
 * traveler paid through the Payment SDK and the booking hasn't been sent yet. `booking`: the call to Nuitee is under
 * way. `unknown`: the call timed out, so the booking may exist; check Nuitee before booking again. `not_booked`:
 * skipped because the flight didn't book. `cancelling`: a scheduled run is cancelling a site hotel whose flight was
 * never paid.
 */
export const TRIP_ITEM_STATUSES = [
  'held',
  'paid',
  'booking',
  'booked',
  'failed',
  'unknown',
  'not_booked',
  'cancel_pending',
  'cancelling',
  'cancelled',
] as const;

/**
 * Where a trip booked on the public site stands. `holding`: prebooking the legs. `confirm_price`: held, but the total
 * rose or the hotel changed, so the traveler must confirm. `held`: ready to pay. `paying`: at least one leg is paid
 * or booked. `booked`: both legs booked. `released`: nothing was booked and nothing is owed. `cancelled`: the hotel
 * was cancelled because the flight was never paid. `needs_attention`: half booked; an admin must look.
 */
export const SITE_TRIP_STATUSES = [
  'holding',
  'confirm_price',
  'held',
  'paying',
  'booked',
  'released',
  'cancelled',
  'needs_attention',
] as const;

// One row per booking form sent from the hub, or per checkout on the public site (`createdBy: "site"`). `reference`
// comes from the form, or is a long random id on the site, so sending it twice books once.
export const tripBookingSchema = pgTable('trip_booking', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  mode: text('mode', { enum: ['sandbox', 'live'] }).notNull(),
  travelerName: text('traveler_name').notNull(),
  travelerEmail: text('traveler_email').notNull(),
  createdBy: text('created_by').notNull(),
  // Public site only: where the trip stands, the package as the traveler saw it, and who to book it for.
  siteStatus: text('site_status', { enum: SITE_TRIP_STATUSES }),
  details: jsonb('details').$type<SitePackage>(),
  contact: jsonb('contact').$type<SiteContact>(),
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
    // Public site only: the Payment SDK transaction, its secret (cleared once paid), when the hold lapses and when
    // the traveler paid.
    transactionId: text('transaction_id'),
    secretKey: text('secret_key'),
    holdExpiresAt: timestamp('hold_expires_at', { mode: 'date', withTimezone: true }),
    paidAt: timestamp('paid_at', { mode: 'date', withTimezone: true }),
    error: text('error'),
    updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('trip_booking_item_trip_id_idx').on(table.tripId),
    // One flight and one hotel per trip, so a hold sent twice can't keep two.
    uniqueIndex('trip_booking_item_trip_kind_idx').on(table.tripId, table.kind),
  ],
);

// One row per trip build or editor's pick pricing on the public site. The id is random and goes in the page URL;
// checkout reads packages back from here, never from the browser.
export const tripBuildSchema = pgTable(
  'trip_build',
  {
    id: text('id').primaryKey(),
    kind: text('kind', { enum: ['build', 'pick'] }).notNull(),
    // Same profile and request within 15 minutes: the build is reused.
    cacheKey: text('cache_key').notNull(),
    profileId: text('profile_id'),
    status: text('status', { enum: ['running', 'done', 'failed'] }).notNull(),
    request: jsonb('request').$type<TripRequest>().notNull(),
    progress: jsonb('progress').$type<BuildProgress>().notNull(),
    result: jsonb('result').$type<BuildResult>(),
    updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('trip_build_cache_key_idx').on(table.cacheKey)],
);

// A traveler's questionnaire answers, with no account: the id lives in an httpOnly cookie. Each answer records the
// questionnaire version it was given under.
export const travelerProfileSchema = pgTable('traveler_profile', {
  id: text('id').primaryKey(),
  answers: jsonb('answers').$type<ProfileAnswers>().notNull(),
  updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  createdAt: timestamp('created_at', { mode: 'date', withTimezone: true }).defaultNow().notNull(),
});
