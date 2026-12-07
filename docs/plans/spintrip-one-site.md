# One SpinTrip site on Supa Fly

spintrip.fly's look and feel, on Supa Fly's Next.js foundation and booking core. One site, one domain, live.

Plan only. Building starts once the founder approves it.

## Decided (founder, 2026-12-04)

Logged in SpinTrip's `docs/DECISIONS.md` as D-035 to D-037.

- **One site.** Supa Fly's `(marketing)` group becomes www.spintrip.fly. The v1 Vite app retires.
- **v1's look.** The board, split-flap, marker, sticker, globe, dark and amber replace Supa Fly's current look.
- **The spin is the hero again** (reverses D-031). It picks a random place and builds a real, priced trip. Booking it is optional.
- **Built trips and editors' picks stay.** The questionnaire is redone: twelve forms is too many and too dull.
- **Copy keeps the voice and loses the over-explaining.**
- **No seller-of-travel registration yet.** Travelers who live in CA, FL, WA or HI can spin and build, not book.

## The copy rule

- If the screen already shows it, the copy doesn't say it.
- No line narrates how the product works: not "hold 1.5 seconds", not "we pick, you see the price, you book", not "nothing here is scripted".
- One idea per line. A joke lands once per page.
- Money stays exact: the price, what it includes, the two card charges, each leg's cancellation terms.

## Steps

One pull request each, in Supa Fly, from `feat/spintrip-site`.

| # | Step | Time |
|---|------|------|
| 0 | Push `feat/spintrip-site` and open its pull request. New Vercel project for Supa Fly (only `spintrip` exists), sandbox keys, so every branch gets CI and a preview. | 1 hr |
| 1 | The look | 1.5 days |
| 2 | The spin | 1.5 days |
| 3 | The questionnaire | 1 day, after the founder picks a direction |
| 4 | State block and legal pages | half a day, plus the founder's review |
| 5 | Go live | half a day |

### 1. The look

- v1's tokens, fonts, wordmark, split-flap board, sticker and marker scrawl move into the `(marketing)` group.
- Every marketing page takes them: home, picks, trip, checkout, your trips, profile. The admin keeps its own look.
- The home page is v1's landing: the spin hero, the departures board and the budget dial. The excuse shredder was cut on 2026-12-06 (v1's D-042). Prices on the board come from real builds, not samples.
- Cut: the dare section (groups are "Not now"), the waitlist as the goal, the 10% fee and the 24-hour cancel. The deal section shows the real deal.
- Checked at 1262×589 and on a mid-range phone. The globe still loads after the page is interactive.

### 2. The spin

- Restore commit `1c856df` (globe, sticker) and restyle it to v1's hero.
- Before the first spin: budget, dates and home airport, as v1's guardrail steps. Each fits on screen.
- The spin lands on a random catalog place whose rough floor fits the budget, and starts `POST /api/trips/build` pinned to it.
- A build takes 10 to 25 s, longer than the spin. The place lands first; the price flips in on the board when it's ready.
- The reveal is v1's boarding pass with the real all-in price. Two buttons: book it, spin again. Over budget live: the board says so and offers a spin.
- The bot check and rate limit on the build already cover the spin.

### 3. The questionnaire

- Mockups first: two directions in one page. The founder picks, then it's built.
- Direction to show: five or six steps that feel like v1's guardrails (tap cards, a dial, a board), not twelve forms. Stops, red-eyes and longest flight fold into one step.

### 4. State block and legal pages

- Checkout refuses a contact state of CA, FL, WA or HI, with one line and the waitlist.
- Terms, privacy and cancellation policy rewritten for the real deal:
  - Nuitee charges the card once per leg.
  - Hotel prices include SpinTrip's margin; flights are at cost.
  - Each leg keeps its own cancellation terms.
- The founder approves the legal text before it's published.

### 5. Go live

Each of these waits for the founder's yes:

1. Live LiteAPI and Payment SDK keys, in Vercel Production only.
2. One live booking of a refundable trip, then a cancel.
3. www.spintrip.fly moves to the new project. The old project stays a week for rollback.

The checklist from SpinTrip's production standards (alerts, support schedule, data export and delete, backups) is run here. Anything missing is listed for the founder's call.

## Not in this plan

Dares and groups, traveler accounts, confirmation emails, built trips abroad, Surprise and Sealed modes.
