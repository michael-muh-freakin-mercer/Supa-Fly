# Supa Fly

The code behind [SpinTrip](https://www.spintrip.fly): real trips, priced live and all-in, under your budget.

Tell SpinTrip how you travel, your dates and your budget. It builds up to three trips that fit, each with a round-trip flight, a hotel, things to do and one all-in price. Book one, and you pay through Nuitee's card form, one form per leg.

## What's in it

- **Trips built for you.** A short questionnaire, then `POST /api/trips/build` shortlists places from the catalog and prices each one live. The waiting board fills in as prices land.
- **Editors' picks.** Trips we'd take ourselves, priced live once you pick dates. See [docs/editors-picks.md](docs/editors-picks.md) to add one.
- **Checkout and booking.** Holds the flight and the hotel, takes payment per leg, then books both. Unpaid holds expire on a 15-minute schedule.
- **Admin dashboard** (Clerk sign-in, one admin): live supplier search, every booking with its status at Nuitee, the kill switch, the waitlist and the funnel.

## Stack

- [Next.js](https://nextjs.org) 16 (App Router), React 19, TypeScript
- [Tailwind CSS](https://tailwindcss.com) v4
- [Nuitee Connect](https://connect.nuitee.com) (LiteAPI) for flights, hotels and payment
- [Drizzle ORM](https://orm.drizzle.team) on PostgreSQL ([PGlite](https://pglite.dev) locally, no Docker needed)
- [Clerk](https://clerk.com) for the admin sign-in
- [next-intl](https://next-intl.dev) for English and French
- Vitest, Playwright and Storybook for tests
- Hosted on [Vercel](https://vercel.com)

## Getting started

Requires Node.js 22+.

```shell
npm install
npm run dev
```

Open http://localhost:3000. The local database starts with the dev server.

## Environment variables

- `.env`: shared, non-secret defaults (committed)
- `.env.local`: your secrets (not committed)
- `.env.production`: production defaults; put production secrets in `.env.production.local`

Every variable is validated in `src/libs/Env.ts`. The ones you'll set most:

| Variable | What it's for |
| --- | --- |
| `LITEAPI_SANDBOX_KEY` | Nuitee sandbox key (`sand_…`). Everything runs on it by default |
| `LITEAPI_PROD_KEY` | Nuitee production key (`prod_…`). Used only with `LITEAPI_LIVE=1` |
| `LITEAPI_LIVE` | Set to `1` to search and book live. With no production key, nothing runs |
| `CLERK_SECRET_KEY` | Clerk, for the admin sign-in |
| `ADMIN_USER_ID` | The Clerk user who can open the dashboard. Unset, nobody can |
| `SPINTRIP_SUPABASE_URL`, `SPINTRIP_SUPABASE_SECRET_KEY` | SpinTrip's Supabase, for the kill switch, waitlist and funnel |
| `ARCJET_KEY` | Bot check and rate limit on holds and builds. Skipped when unset |
| `CRON_SECRET` | Lets Vercel's scheduler call `/api/cron/expire-holds` |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server and local database |
| `npm run build-local` | Production build against an in-memory database |
| `npm run lint` | Lint and type-check |
| `npm run test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright) |
| `npm run test:sandbox` | Search and prebook (no booking) against the Nuitee sandbox |
| `npm run test:sandbox:book` | Also book a flight and a hotel in the sandbox, then cancel both. Nothing is charged |
| `npm run db:generate` | Create a migration after editing `src/models/Schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Browse the database |

## Where things live

- Public site: `src/app/[locale]/(marketing)/`
- Admin dashboard: `src/app/[locale]/(auth)/dashboard/`
- Trip building, pricing and booking: `src/libs/` (`TripBuilder.ts`, `TripPricing.ts`, `SiteBooking.ts`, `NuiteeConnect.ts`)
- Destination catalog and editors' picks: `src/data/`
- Copy and translations: `src/locales/`
- Plans: `docs/plans/`

## License

MIT. Built on [Next.js Boilerplate](https://github.com/ixartz/Next-js-Boilerplate) by Remi W. See `LICENSE`.
