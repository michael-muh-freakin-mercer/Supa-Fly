# Editors' picks

Editors' picks are trips we'd take ourselves. Each one lives in `src/data/EditorsPicks.ts`, in the `EDITORS_PICKS` list. The site checks every pick against `editorsPickSchema` (`src/validations/EditorsPickValidation.ts`), so a pick with a missing or wrong field stops the build.

Picks can be abroad. Set `country`, and the pick page tells travelers to bring a passport. A pick prices one hotel, so a trip across two towns prices the hotel in the town it flies into.

## How a pick is priced

1. The traveler picks dates, the airport they leave from, and one or two travelers.
2. The site prices the round trip and the hotel live, refundable rates only, with our 20% hotel margin.
3. With a `hotelId`, it prices that hotel first. When that hotel is full, it searches with `aiSearch` within 8 km of `area`, and the page says the pick's hotel is full.
4. Without a `hotelId`, it goes straight to the `aiSearch` near `area`.

Cards never show a price until dates are picked. No estimates.

## Picks we don't book

Some trips belong to someone else, such as a rally with its own entry. Leave out `hotel`, `nights` and `dates`, and add an `organizer` instead:

```ts
organizer: { name: 'The Adventurists', url: 'https://theadventurists.com/mongol-rally' },
```

The page shows the note and day ideas, and a button to the organizer in place of the price form. The card says "Read why we'd go" instead of asking for dates. A pick has a hotel and nights, or an organizer, never both.

## Fill-in template

Copy this into the `EDITORS_PICKS` list and replace every value.

```ts
{
  // Lowercase words joined by hyphens. It becomes the page address: /picks/<slug>.
  slug: 'asheville-in-october',
  // Up to 80 characters, in our voice.
  title: 'Asheville when the leaves turn',
  place: {
    city: 'Asheville',
    // Shown after the city: the two-letter state code at home, the country's name abroad ('Thailand').
    region: 'NC',
    // Optional. ISO country code, 'US' when left out. Abroad, the page tells travelers to bring a passport.
    country: 'US',
    // The airport the trip flies into (IATA).
    airport: 'AVL',
    lat: 35.6,
    lon: -82.55,
    // IANA time zone. Hotel cancellation deadlines show in it.
    timeZone: 'America/New_York',
  },
  // Optional. The dates we'd go, such as a festival's. The form starts on them while they're ahead.
  dates: { checkin: '2027-10-15', checkout: '2027-10-18' },
  // Nights: [shortest, ideal, longest]. The ideal sets the default dates.
  nights: [2, 3, 4],
  // Months it's at its best, 1 to 12.
  bestMonths: [9, 10],
  hotel: {
    // Optional. The Nuitee hotel id of the hotel we'd book, such as 'lp1a2b3'.
    hotelId: 'lp1a2b3',
    // What to ask the AI hotel search for when there's no hotelId or that hotel is full.
    aiSearch: 'small hotel downtown, walk to dinner',
    // Where to search. Name it the way a local would.
    area: { name: 'Downtown', lat: 35.595, lon: -82.551 },
  },
  // From the 20 interest tags in src/validations/ProfileValidation.ts.
  interests: ['hiking', 'food', 'breweries_wine'],
  // Up to 400 characters. Written as "we". Says why we'd go, not what the place is.
  note: 'We would go for the Parkway and stay for the biscuits.',
  // Up to 8 ideas, one line each.
  dayIdeas: ['Drive the Parkway north to Craggy Gardens', 'Biscuits first. Then everything else.'],
  photo: {
    // A file in public/photos/ or a full URL.
    src: '/photos/dest/asheville.webp',
    // What the photo shows, for screen readers.
    alt: 'Asheville at dusk, mountains behind',
    // Who took it and the license, as the source asks.
    credit: 'Photographer name, CC BY-SA 4.0, Wikimedia Commons',
  },
},
```

## Voice

- Write as "we". Short sentences.
- Say why we'd go. Don't describe the place like a brochure.
- No banned words: adventure, journey, wanderlust, explore, getaway, escape, awaits, unlock, exclusive, deal, savings, curated, seamless, Oops. No emoji.

## Tests

Tests never touch `EDITORS_PICKS`. They point `EDITORS_PICKS_FIXTURE` at `tests/fixtures/editors-picks.json`, which the site reads in its place.
