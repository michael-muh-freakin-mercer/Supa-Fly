# SpinTrip's public site on Supa Fly

SpinTrip's public site runs in Supa Fly's `(marketing)` group, on the Nuitee Connect client Supa Fly already has. Trips built for you are the main event. Editors' picks come second and the globe spin third. Travelers pay through Nuitee's Payment SDK, one card form per leg. This is the Open mode of SpinTrip's `docs/REWORK_PLAN.md`. Judgment calls go in SpinTrip's `docs/DECISIONS.md`, from D-007.

Branch: `feat/spintrip-site`, from `main`. `feat/nuitee-connect` is already merged into `main` with no commits left over (D-010).

## What the sandbox showed before building (2026-12-03)

- **Both prebooks with `usePaymentSdk: true`** return `prebookId`, `transactionId` and `secretKey`. The flight prebook also returns the airline PNR.
- **Flight `passengerType`** is `0` for an adult; `1` is a child. The wiring guide's excerpt has it wrong.
- **An SDK payment is an authorization** (Stripe `capture_method: manual`). Booking captures it.
- **Booking before payment** fails with `2014 payment not completed`.
- **The SDK always redirects to `returnUrl` after paying.** It ignores `appearance` and `options.business`: its Stripe provider sets its own look.
- **After a flight timeout,** the booking is found with `GET /flights/bookings?airlinePnr=…&lastName=…`. That answers 404 (`47002`) until it's booked.
- **`aiSearch` near a point** (8 km, refundable only, margin 20) returned 15 to 29 hotels in Las Vegas, Austin, Savannah, New Orleans, New York, Asheville and Denver. Many carry pay-at-hotel fees.
- **Nuitée Air** flies one nonstop round trip on every route tried. Cancelling a booked Nuitée Air fare paid by SDK refunded $66.83 of $534.62 to the card.

## Build order (one commit per working step)

1. **This plan.**
2. **Phase A: the site shell.**
   - SpinTrip tokens and fonts on the `(marketing)` group only, and a new `SiteTemplate` with the nav and footer.
   - The home page: trips built for you, a row of picks, and the spin, lower down.
   - Remove Counter and Portfolio. Rewrite About from `brand-voice.md` section 1.
3. **Phase B: the booking core.**
   1. The client: payment option (SDK or account card) on both prebooks and books, flight session and filters, `aiSearch` and `hotelIds` rates, places search, fuller hotel details, and flight lookup by PNR.
   2. Pure rules, with unit tests: price math, the price-change rule, terms in plain words, traveler validation, and the kill-switch gate.
   3. Schema: SDK columns, the package snapshot, and the `trip_build` and `traveler_profile` tables (`npm run db:generate`).
   4. Hold, then checkout (two SDK forms), then `bookLeg`, the rollback, the expiry cron and the trip page.
   5. The Bookings page labels site trips "Site" and flags `needs_attention`.
4. **Phase C: editors' picks.** Schema, the empty list, the docs template, the list and detail pages, and live pricing for a pick.
5. **Phase D: the questionnaire and profile.** The cookie profile, one question per screen, the profile page and the trip request.
6. **Phase E: trips built for you.** The catalog, shortlist and scoring, live pricing, validation, the why-it-fits line, the build API and the waiting board.
7. **Phase F: the spin.** Port the globe and hold-to-spin. `/spin` and the home section. Make it mine. Built, then taken out of the MVP by the founder (D-031); it's in commit `1c856df` to bring back.
8. **Tests and checks.** Sandbox tests (`test:sandbox`, `test:sandbox:book`), E2E, and the client-bundle key check.

## How it fits together

- **Package.** A destination and dates, the round-trip flight offer, the hotel offer and up to five fallback hotels from the same search, the things to do, the all-in price and the terms of each leg. A build or a pick pricing stores packages in `trip_build`. Checkout reads a package back from there by build id and index, never from the browser.
- **Price.**
  - `HOTEL_MARGIN_PERCENT = 20` on hotel searches. Flights are searched at `rateSearch: 0`.
  - All-in = flight total + hotel `retailRate.total[0]` + every hotel fee with `included: false`.
  - Under it: `Flight $… · Hotel $… (paid now) · $… paid at the hotel`, plus per person for two.
- **Hold.** The gates come first: the kill switch, Arcjet, then traveler validation. The flight is prebooked next, then hotels down the list. Each prebook's ids and secret are saved the moment they arrive. A higher price, or a different hotel, needs a confirm.
- **Checkout.** `/[locale]/checkout/[reference]` shows the terms, then "Hotel · Flight".
  - Each form is the SDK with that leg's `secretKey`. The `publicKey` comes from the server (`sandbox` or `live`).
  - The return URL `/[locale]/checkout/[reference]?leg=…` streams while `bookLeg` runs, then shows the next form.
  - The SDK redirects after paying, so there is one reload of the same page between the two forms (D-009).
- **`bookLeg(reference, leg)`.**
  - It moves the leg `paid` → `booking` with a conditional update, then books with `TRANSACTION_ID`.
  - On a timeout it looks the booking up first: the hotel by `clientReference`, the flight by PNR and last name.
  - A `2014` puts the leg back to `held`, so the form shows again.
- **Half-failed packages.**
  - The flight fails after the hotel books: cancel the hotel, record Nuitee's refund and mark the trip `needs_attention`.
  - The hotel is booked but the flight is never paid: `/api/cron/expire-holds` runs every 15 minutes (Vercel Schedule, `vercel.json`). It cancels the hotel when the flight hold expires or 30 minutes pass, whichever comes first.
- **Storage.**
  - `trip_booking` gets `site_status`, `details` (the package snapshot) and `contact` (names, email and phone for booking).
  - `trip_booking_item` gets `transaction_id`, `secret_key` (cleared once paid), `hold_expires_at` and `paid_at`.
  - New tables: `trip_build` (progress, result, cache key) and `traveler_profile` (the cookie id and versioned answers).
- **Build.**
  - `POST /api/trips/build` makes the `trip_build` row and returns its id. The search runs in `after()`; the page polls every 2 s.
  - Limits: 60 s cap, 15-minute cache on profile plus request, Arcjet bot check and rate limit.
  - In the sandbox the flight pick keeps Nuitée Air, the only airline that books there (D-013).

## Catalog: 32 domestic destinations, for you to check

Copied from SpinTrip's `src/data/` (every `domestic: true` entry), with photos from `public/photos/dest/`. The fictional hotel names are dropped. `interests` and `bestMonths` are my drafts, marked `reviewed: false`.

Interest tags (20): food, live music, nightlife, hiking, beaches, history, art, sports, wellness, markets, museums, architecture, wildlife, water sports, breweries and wine, scenic drives, snow sports, theater, shopping, stargazing.

| Place | Interests | Best months |
| --- | --- | --- |
| St. John | beaches, water sports, hiking, wildlife, wellness | Dec–May |
| New York City | food, art, museums, theater, nightlife, shopping, architecture, live music, history, sports | Apr–Jun, Sep–Dec |
| New Orleans | food, live music, nightlife, history, architecture, breweries and wine, markets | Feb–May, Oct–Nov |
| Miami Beach | beaches, nightlife, food, art, water sports, architecture | Dec–Apr |
| Key West | beaches, water sports, nightlife, history, wildlife | Dec–May |
| Charleston | food, history, architecture, beaches, breweries and wine, markets | Mar–May, Oct–Nov |
| Savannah | history, architecture, food, art, markets | Mar–May, Oct–Nov |
| Asheville | hiking, breweries and wine, food, art, scenic drives, live music, wellness | May–Jun, Sep–Oct |
| Chicago | food, architecture, museums, live music, sports, theater, nightlife, art | May–Oct |
| Nashville | live music, nightlife, food, history, breweries and wine | Apr–Jun, Sep–Oct |
| Austin | live music, food, nightlife, water sports, sports, breweries and wine | Mar–May, Oct–Nov |
| Santa Fe | art, history, architecture, food, hiking, markets, wellness, stargazing | May–Jun, Sep–Oct |
| Denver | hiking, breweries and wine, sports, live music, food, art, snow sports | Jun–Sep |
| Moab | hiking, scenic drives, stargazing, water sports | Mar–May, Sep–Oct |
| Jackson Hole | hiking, wildlife, snow sports, scenic drives | Jan–Feb, Jul–Sep |
| Sedona | hiking, wellness, scenic drives, stargazing, art | Mar–May, Sep–Nov |
| Las Vegas | nightlife, live music, food, theater, wellness, shopping | Mar–May, Oct–Nov |
| San Diego | beaches, food, breweries and wine, water sports, wildlife, sports | Apr–Oct |
| San Francisco | food, architecture, history, art, museums, hiking, breweries and wine | Apr–May, Sep–Nov |
| Seattle | food, markets, museums, hiking, breweries and wine, live music | Jun–Sep |
| Lake Tahoe | snow sports, hiking, water sports, scenic drives, beaches | Jan–Mar, Jul–Sep |
| Portland, Maine | food, breweries and wine, history, markets, scenic drives | Jun–Oct |
| Honolulu | beaches, water sports, history, food, hiking | Apr–Jun, Sep–Oct |
| Maui | beaches, water sports, hiking, scenic drives, wildlife, wellness | Apr–May, Sep–Oct |
| Anchorage | wildlife, hiking, scenic drives, stargazing | Jun–Aug |
| San Juan | beaches, history, nightlife, food, architecture, live music | Dec–Apr |
| Kauaʻi | hiking, beaches, water sports, scenic drives, wildlife | Apr–Jun, Sep–Oct |
| Kona | water sports, beaches, wildlife, stargazing, hiking, breweries and wine | Apr–May, Sep–Oct |
| Glacier National Park | hiking, scenic drives, wildlife, water sports | Jul–Sep |
| Zion National Park | hiking, scenic drives, stargazing | Apr–May, Sep–Oct |
| Acadia National Park | hiking, scenic drives, food, wildlife, beaches | Jun–Oct |
| Juneau | wildlife, hiking, water sports, history | May–Sep |

Each entry also gets its IANA time zone. Hotel cancellation deadlines (sent in GMT) are shown in the hotel's local time (D-012).

## Copy and languages

- Every string goes through next-intl, in page namespaces ending in `Page`.
- `fr.json` carries the English copy for now, so `check:i18n` passes. Translating it is a later job.
- The why-it-fits line breaks `brand-voice.md`'s "never explain the pick" on purpose, for built trips only (D-011). The spin still never explains.

## Not now (next steps)

- Traveler accounts and sign-in. Confirmation emails (Resend, from @spintrip.fly).
- AI day plans, AI tagging of free text, and "this or that" picture pairs.
- Climate limits (needs weather data per month).
- Surprise and Sealed modes, which need a spoiler audit of every email and charge.
- The admin review queue. Payment comes right before booking, so a review would come after the money is taken (D-014).
- Self-serve cancellation, post-trip ratings, international trips, groups, children, more than one room.
- Live mode: needs a sandbox booking proven end to end, the terms live, `LITEAPI_LIVE=1` and the SDK's `live` key.
- A Content-Security-Policy. None is set today. When one is, allow `payment-wrapper.liteapi.travel`, `js.stripe.com` and Stripe's frames.
