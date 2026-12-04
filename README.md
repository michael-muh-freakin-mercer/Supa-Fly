# Supa Fly

Build fast. Ship faster.

## Stack

- [Next.js](https://nextjs.org) (App Router) + TypeScript
- [Tailwind CSS](https://tailwindcss.com) v4
- [Clerk](https://clerk.com) for authentication
- [Drizzle ORM](https://orm.drizzle.team) with PostgreSQL (PGlite locally, no Docker needed)
- [next-intl](https://next-intl.dev) for i18n (English, French)
- Vitest, Playwright, and Storybook for testing

## Getting started

Requires Node.js 22+.

```shell
npm install
npm run dev
```

Open http://localhost:3000.

## Environment variables

- `.env`: shared, non-secret defaults (committed)
- `.env.local`: your secrets, such as `CLERK_SECRET_KEY` and `ARCJET_KEY` (not committed)
- `.env.production`: production defaults; put production secrets in `.env.production.local`

All variables are validated in `src/libs/Env.ts`.

### Nuitee Connect (flights and hotels)

The Suppliers page and `src/libs/NuiteeConnect.ts` call Nuitee Connect (LiteAPI) from the server only.

- `LITEAPI_SANDBOX_KEY`: the sandbox key (`sand_…`) from connect.nuitee.com. Everything runs on it by default.
- `LITEAPI_PROD_KEY`: the production key (`prod_…`). Used only when `LITEAPI_LIVE=1` is also set.
- `LITEAPI_LIVE`: set to `1` to search and book live, charged to the card saved on the Nuitee account. With it on and no production key, nothing runs.

To book, pick a flight, a hotel or both in the Suppliers results, then **Review and book**. The review page re-prices the flight and holds the hotel; booking holds both again, books the flight, then the hotel, and saves every booking. **Bookings** lists them, with each one's status at Nuitee and a cancel button. Run `npm run db:migrate` once to create the booking tables.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server and local database |
| `npm run build-local` | Production build against an in-memory database |
| `npm run lint` | Lint and type-check |
| `npm run test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright) |
| `npm run test:sandbox` | Search and prebook (no booking) against the Nuitee sandbox |
| `npm run test:sandbox:book` | Also book a flight and a hotel in the Nuitee sandbox, then cancel both. Nothing is charged |
| `npm run db:generate` | Create a migration after editing `src/models/Schema.ts` |
| `npm run db:studio` | Browse the database |

## Customizing

- App name and locales: `src/utils/AppConfig.ts`
- Layout and theme: `src/templates/BaseTemplate.tsx`
- Text and translations: `src/locales/`
- Icons: `public/`

## License

MIT. Built on [Next.js Boilerplate](https://github.com/ixartz/Next-js-Boilerplate) by Remi W. See `LICENSE`.
