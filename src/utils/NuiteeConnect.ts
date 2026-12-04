import * as z from 'zod';

/**
 * Nuitee Connect error code for a hotel search with no rooms to sell. It arrives with HTTP 200.
 */
export const NO_AVAILABILITY = 2001;

export type NuiteeSetup =
  | { state: 'live' | 'sandbox'; apiKey: string }
  | { state: 'off' }
  | { state: 'live_key_missing' };

/**
 * Picks the Nuitee Connect key. Live takes two locks: the `LITEAPI_LIVE` switch and a production key.
 * Without the switch, everything runs on the sandbox key.
 * @param options - The raw values of `LITEAPI_LIVE`, `LITEAPI_PROD_KEY` and `LITEAPI_SANDBOX_KEY`.
 * @returns Which environment to call and its key, or why there is none.
 */
export const pickNuiteeKey = (options: {
  live?: string;
  prodKey?: string;
  sandboxKey?: string;
}): NuiteeSetup => {
  if (options.live === '1') {
    return options.prodKey
      ? { state: 'live', apiKey: options.prodKey }
      : { state: 'live_key_missing' };
  }

  return options.sandboxKey ? { state: 'sandbox', apiKey: options.sandboxKey } : { state: 'off' };
};

/**
 * A failed Nuitee Connect call. `code` is Nuitee's own error code, or `timeout` and `unexpected_response`.
 */
export class NuiteeError extends Error {
  readonly status: number;

  readonly code: number | string | undefined;

  readonly endpoint: string;

  constructor(options: {
    status: number;
    code?: number | string;
    endpoint: string;
    message: string;
  }) {
    super(`${options.endpoint}: ${options.message}`);
    this.name = 'NuiteeError';
    this.status = options.status;
    this.code = options.code;
    this.endpoint = options.endpoint;
  }
}

/**
 * Works out how long to wait after Nuitee answers HTTP 429. Nuitee sends the end of the window as
 * `x-ratelimit-reset` (seconds since the epoch); `retry-after` (seconds) is the fallback, then doubling.
 * @param options - Both headers, the retry number (from 0) and the current time in milliseconds.
 * @returns The wait in milliseconds, between half a second and ten seconds.
 */
export const rateLimitDelayMs = (options: {
  resetHeader: string | null;
  retryAfterHeader: string | null;
  attempt: number;
  now: number;
}) => {
  const reset = Number(options.resetHeader);
  const retryAfter = Number(options.retryAfterHeader);
  let waitMs = 1000 * 2 ** options.attempt;

  if (options.resetHeader && Number.isFinite(reset)) {
    waitMs = reset * 1000 - options.now + 250;
  } else if (options.retryAfterHeader && Number.isFinite(retryAfter)) {
    waitMs = retryAfter * 1000;
  }

  return Math.min(10_000, Math.max(500, waitMs));
};

const errorBodySchema = z.object({
  error: z.object({
    code: z.union([z.number(), z.string()]).optional(),
    description: z.string().optional(),
    message: z.string().optional(),
  }),
});

/**
 * Reads the error out of a Nuitee Connect response. Nuitee sometimes reports errors with HTTP 200.
 * @param options - The HTTP status, the parsed body and the endpoint, for the message.
 * @returns The error, or null when the call succeeded.
 */
export const readNuiteeError = (options: { status: number; body: unknown; endpoint: string }) => {
  const parsed = errorBodySchema.safeParse(options.body);
  const isOk = options.status >= 200 && options.status < 300;

  if (!parsed.success && isOk) {
    return null;
  }

  const error = parsed.success ? parsed.data.error : undefined;
  const message =
    [error?.description, error?.message].filter(Boolean).join(': ') || `HTTP ${options.status}`;

  return new NuiteeError({
    status: options.status,
    code: error?.code,
    endpoint: options.endpoint,
    message,
  });
};

const amountSchema = z.object({ amount: z.number(), currency: z.string() });

/**
 * Accepts either one object or a list of them and keeps the first, since Nuitee wraps some single results in a list.
 * @param schema - The schema of one item.
 * @returns A schema that yields one item.
 */
const listSchema = z.array(z.unknown()).min(1);

const oneOrFirst = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => {
    const list = listSchema.safeParse(value);

    return list.success ? list.data[0] : value;
  }, schema);

// Flights

const segmentSchema = z.object({
  originCode: z.string(),
  destinationCode: z.string(),
  departureTime: z.string(),
  arrivalTime: z.string(),
  direction: z.string().optional(),
  duration: z.object({ minutes: z.number() }).optional(),
  carrier: z
    .object({ marketingCode: z.string().optional(), marketingName: z.string().optional() })
    .optional(),
  flight: z.object({ marketingNumber: z.string().optional() }).optional(),
});

const flightPriceSchema = z.object({
  total: z.number(),
  currency: z.string(),
  base: z.number().optional(),
  taxes: z.number().optional(),
  fees: z.number().optional(),
});

const flightOfferSchema = z.object({
  offerId: z.string(),
  expiration: z.string().optional(),
  pricing: z.object({ display: flightPriceSchema }),
  terms: z
    .object({
      refundable: z.boolean().optional(),
      changeable: z.boolean().optional(),
      hasRefundFee: z.boolean().nullish(),
      hasChangeFee: z.boolean().nullish(),
      summary: z.array(z.object({ level: z.string().optional(), message: z.string() })).nullish(),
    })
    .optional(),
  fare: z.object({ family: z.string().optional() }).optional(),
  baggage: z
    .object({ hasCarryOnBag: z.boolean().optional(), hasCheckedBag: z.boolean().optional() })
    .optional(),
});

const journeySchema = z.object({
  segments: z.array(segmentSchema).min(1),
  offers: z.array(flightOfferSchema),
});

const flightSearchSchema = z.object({
  data: z.array(z.object({ journeys: z.array(z.unknown()).optional() })).nullish(),
});

type Segment = z.infer<typeof segmentSchema>;

export type FlightLeg = {
  from: string;
  to: string;
  departAt: string;
  arriveAt: string;
  stops: number;
  minutes: number;
  flights: string[];
};

/**
 * Whether a fare allows something (a refund or a change): free, for a fee, or not at all.
 */
export type FareRule = 'free' | 'fee' | 'none';

type FareTerms = z.infer<typeof flightOfferSchema>['terms'];

/**
 * Reads one fare rule from Nuitee's two flags.
 * @param allowed - Whether the fare allows it at all.
 * @param hasFee - Whether it costs a fee.
 * @returns The rule.
 */
const fareRule = (allowed: boolean | undefined, hasFee: boolean | null | undefined): FareRule => {
  if (!allowed) {
    return 'none';
  }

  return hasFee ? 'fee' : 'free';
};

/**
 * Reads a fare's refund and change rules. Nuitee's `refundable` alone reads true on fares that refund only as a
 * voucher, minus a fee, so the fee flags and the summary decide.
 * @param terms - The offer's terms.
 * @returns The refund and change rules, whether refunds come as a voucher, and Nuitee's own lines about fees.
 */
export const readFareTerms = (terms: FareTerms) => {
  const summary = (terms?.summary ?? []).map((line) => line.message);

  return {
    refund: fareRule(terms?.refundable, terms?.hasRefundFee),
    change: fareRule(terms?.changeable, terms?.hasChangeFee),
    voucherOnly: summary.some((message) => /voucher/iu.test(message)),
    feeNotes: summary.filter((message) => /\bfee\b/iu.test(message)),
  };
};

export type FlightOffer = {
  offerId: string;
  expiresAt: string | undefined;
  carrier: string;
  total: number;
  currency: string;
  base: number | undefined;
  taxes: number | undefined;
  outbound: FlightLeg;
  inbound: FlightLeg | undefined;
  refund: FareRule;
  change: FareRule;
  voucherOnly: boolean;
  feeNotes: string[];
  fareFamily: string | undefined;
  hasCarryOnBag: boolean;
  hasCheckedBag: boolean;
};

/**
 * Sums up one direction of a journey. Times are local to each airport, as Nuitee sends them.
 * @param segments - The segments of one direction, in order.
 * @returns The leg, or undefined when there are no segments.
 */
const toLeg = (segments: Segment[]): FlightLeg | undefined => {
  const first = segments.at(0);
  const last = segments.at(-1);

  if (!first || !last) {
    return undefined;
  }

  return {
    from: first.originCode,
    to: last.destinationCode,
    departAt: first.departureTime,
    arriveAt: last.arrivalTime,
    stops: segments.length - 1,
    minutes: segments.reduce((sum, segment) => sum + (segment.duration?.minutes ?? 0), 0),
    flights: segments.map((segment) =>
      `${segment.carrier?.marketingCode ?? ''} ${segment.flight?.marketingNumber ?? ''}`.trim(),
    ),
  };
};

type Journey = z.infer<typeof journeySchema>;

/**
 * Splits a journey's segments into its outbound and return legs.
 * @param segments - Every segment of the journey, in order.
 * @returns Both legs; `inbound` is undefined on a one-way journey.
 */
const toLegs = (segments: Segment[]) => {
  const hasReturn = segments.some((segment) => segment.direction === 'INBOUND');

  if (!hasReturn) {
    return { outbound: toLeg(segments), inbound: undefined };
  }

  return {
    outbound: toLeg(segments.filter((segment) => segment.direction !== 'INBOUND')),
    inbound: toLeg(segments.filter((segment) => segment.direction === 'INBOUND')),
  };
};

/**
 * Turns one journey into its offers.
 * @param journey - A journey from the search, with its segments and offers.
 * @returns The offers, or none when the journey has no outbound leg.
 */
const toFlightOffers = (journey: Journey): FlightOffer[] => {
  const { outbound, inbound } = toLegs(journey.segments);
  const carrier = journey.segments[0]?.carrier;

  if (!outbound) {
    return [];
  }

  return journey.offers.map((offer) => ({
    offerId: offer.offerId,
    expiresAt: offer.expiration,
    carrier: carrier?.marketingName ?? carrier?.marketingCode ?? '',
    total: offer.pricing.display.total,
    currency: offer.pricing.display.currency,
    base: offer.pricing.display.base,
    taxes: offer.pricing.display.taxes,
    outbound,
    inbound,
    ...readFareTerms(offer.terms),
    fareFamily: offer.fare?.family,
    hasCarryOnBag: offer.baggage?.hasCarryOnBag ?? false,
    hasCheckedBag: offer.baggage?.hasCheckedBag ?? false,
  }));
};

/**
 * Turns a flight search response into offers, cheapest first. Journeys that don't match the expected shape are
 * skipped instead of failing the whole search.
 * @param body - The parsed response of `POST /flights/rates`.
 * @returns The offers and how many journeys were skipped.
 */
export const parseFlightOffers = (body: unknown) => {
  const journeys =
    flightSearchSchema.parse(body).data?.flatMap((item) => item.journeys ?? []) ?? [];
  const offers: FlightOffer[] = [];
  let skipped = 0;

  for (const raw of journeys) {
    const journey = journeySchema.safeParse(raw);
    const journeyOffers = journey.success ? toFlightOffers(journey.data) : [];

    if (!journey.success || (journeyOffers.length === 0 && journey.data.offers.length > 0)) {
      skipped += 1;
    }

    offers.push(...journeyOffers);
  }

  offers.sort((a, b) => a.total - b.total);

  return { offers, skipped };
};

export const flightVerifySchema = z
  .object({
    data: oneOrFirst(
      z.object({
        journey: flightOfferSchema
          .omit({ offerId: true })
          .extend({ segments: z.array(segmentSchema).min(1) }),
      }),
    ),
  })
  .transform((body) => body.data.journey);

/**
 * Turns a verified journey into an offer, with the price and terms as they stand now.
 * @param offerId - The offer that was verified.
 * @param journey - The verified journey.
 * @returns The offer, or undefined when the journey has no outbound leg.
 */
export const toVerifiedFlight = (offerId: string, journey: z.output<typeof flightVerifySchema>) =>
  toFlightOffers({ segments: journey.segments, offers: [{ ...journey, offerId }] }).at(0);

const airlineLocatorSchema = z.object({ airlineCode: z.string(), airlinePnr: z.string() });

export const flightPrebookSchema = z
  .object({
    data: oneOrFirst(
      z.object({
        prebookId: z.string(),
        price: z.number(),
        currency: z.string(),
        paymentTypes: z.array(z.string()).optional(),
        // Only with `usePaymentSdk: true`: the Payment SDK's transaction and its secret.
        transactionId: z.string().nullish(),
        secretKey: z.string().nullish(),
        sessionId: z.string().nullish(),
        booking: z.object({ airlineLocators: z.array(airlineLocatorSchema).nullish() }).nullish(),
        servicesAttachable: z.object({ expiresAt: z.string().nullish() }).nullish(),
      }),
    ),
  })
  .transform((body) => ({
    prebookId: body.data.prebookId,
    price: body.data.price,
    currency: body.data.currency,
    paymentTypes: body.data.paymentTypes,
    transactionId: body.data.transactionId ?? undefined,
    secretKey: body.data.secretKey ?? undefined,
    sessionId: body.data.sessionId ?? undefined,
    airlinePnrs:
      body.data.booking?.airlineLocators?.map((pnr) => ({
        airlineCode: pnr.airlineCode,
        pnr: pnr.airlinePnr,
      })) ?? [],
    holdExpiresAt: body.data.servicesAttachable?.expiresAt ?? undefined,
  }));

export const flightBookingSchema = z
  .object({
    data: oneOrFirst(
      z.object({
        booking: z.object({
          bookingId: z.string(),
          status: z.string(),
          order: z
            .object({
              reference: z
                .object({
                  airlineBookings: z
                    .array(z.object({ airlineCode: z.string(), airlinePnr: z.string() }))
                    .optional(),
                })
                .optional(),
            })
            .optional(),
        }),
      }),
    ),
  })
  .transform((body) => ({
    bookingId: body.data.booking.bookingId,
    status: body.data.booking.status,
    airlinePnrs:
      body.data.booking.order?.reference?.airlineBookings?.map(
        (pnr) => `${pnr.airlineCode} ${pnr.airlinePnr}`,
      ) ?? [],
  }));

/**
 * The flight bookings found by airline PNR and last name. Nuitee answers 404 (`47002`) when there are none.
 */
export const flightBookingLookupSchema = z
  .object({
    data: z
      .array(
        z.object({
          bookings: z
            .array(
              z.object({
                bookingId: z.string(),
                status: z.string(),
                airlineLocators: z.array(airlineLocatorSchema).nullish(),
              }),
            )
            .nullish(),
        }),
      )
      .nullish(),
  })
  .transform((body) =>
    (body.data ?? []).flatMap((item) =>
      (item.bookings ?? []).map((booking) => ({
        bookingId: booking.bookingId,
        status: booking.status,
        airlinePnrs: (booking.airlineLocators ?? []).map(
          (pnr) => `${pnr.airlineCode} ${pnr.airlinePnr}`,
        ),
      })),
    ),
  );

/**
 * Nuitee Connect error code for a flight booking lookup that found nothing.
 */
export const BOOKING_NOT_FOUND = 47_002;

/**
 * Nuitee Connect error code for a booking sent before its Payment SDK payment went through.
 */
export const PAYMENT_NOT_COMPLETED = 2014;

const displayAmountSchema = z.object({
  display: z.object({ amount: z.number(), currency: z.string().optional() }),
});

const cancellationQuoteSchema = z.object({
  confidence: z.string().optional(),
  isRefundable: z.boolean().optional(),
  isVoidable: z.boolean().optional(),
  refund: displayAmountSchema.optional(),
  penalties: z
    .array(z.object({ type: z.string().optional(), pricing: displayAmountSchema.optional() }))
    .optional(),
  destination: z.string().optional(),
});

export const flightCancellationQuoteSchema = z
  .object({ data: z.union([z.array(cancellationQuoteSchema), cancellationQuoteSchema]) })
  .transform((body) =>
    (Array.isArray(body.data) ? body.data : [body.data]).map((quote) => ({
      confidence: quote.confidence,
      refundable: quote.isRefundable ?? false,
      voidable: quote.isVoidable ?? false,
      refund: quote.refund?.display.amount,
      penalty: quote.penalties?.reduce(
        (sum, penalty) => sum + (penalty.pricing?.display.amount ?? 0),
        0,
      ),
      refundTo: quote.destination,
    })),
  );

const cancellationSchema = z.object({
  status: z.string(),
  cancellation_fee: z.number().nullish(),
  refund_amount: z.number().nullish(),
  currency: z.string().nullish(),
});

/**
 * Builds the schema of a cancellation result. Flights wrap it in a list; hotels don't.
 * @returns The schema, which yields the status, fee, refund and currency.
 */
const cancellationResult = () =>
  z.object({ data: oneOrFirst(cancellationSchema) }).transform((body) => ({
    status: body.data.status,
    fee: body.data.cancellation_fee ?? undefined,
    refund: body.data.refund_amount ?? undefined,
    currency: body.data.currency ?? undefined,
  }));

export const flightCancellationSchema = cancellationResult();

// Hotels

const hotelRateSchema = z.object({
  name: z.string().optional(),
  boardName: z.string().optional(),
  retailRate: z
    .object({
      total: z.array(amountSchema).optional(),
      taxesAndFees: z
        .array(
          z.object({
            included: z.boolean(),
            description: z.string().nullish(),
            amount: z.number().nullish(),
            currency: z.string().nullish(),
          }),
        )
        .nullish(),
    })
    .optional(),
  cancellationPolicies: z
    .object({
      refundableTag: z.string().optional(),
      cancelPolicyInfos: z.array(z.object({ cancelTime: z.string().optional() })).nullish(),
    })
    .optional(),
  commission: z.array(amountSchema).optional(),
});

const hotelRatesSchema = z.object({
  hotelId: z.string(),
  roomTypes: z
    .array(
      z.object({
        offerId: z.string(),
        offerRetailRate: amountSchema.optional(),
        suggestedSellingPrice: amountSchema.optional(),
        rates: z.array(hotelRateSchema).min(1),
      }),
    )
    .min(1),
});

const hotelCardSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  stars: z.number().nullish(),
  rating: z.number().nullish(),
  review_count: z.number().nullish(),
  city_name: z.string().nullish(),
  main_photo: z.string().nullish(),
  address: z.string().nullish(),
  latitude: z.number().nullish(),
  longitude: z.number().nullish(),
  // Sent with `aiSearch` only.
  tags: z.array(z.string()).nullish(),
  story: z.string().nullish(),
});

const hotelSearchSchema = z.object({
  data: z.array(z.unknown()).nullish(),
  hotels: z.array(z.unknown()).nullish(),
});

/**
 * A tax or fee the guest pays at the hotel, on top of the booking total, such as a Las Vegas resort fee.
 */
export type PayAtHotelFee = {
  description: string | undefined;
  amount: number | undefined;
  currency: string | undefined;
};

type HotelRate = z.infer<typeof hotelRateSchema>;

/**
 * Lists the taxes and fees a rate leaves out of its total, which the guest pays at the hotel.
 * @param rates - The rates of one booking.
 * @returns The fees, in Nuitee's order.
 */
const payAtHotelFees = (rates: HotelRate[]): PayAtHotelFee[] =>
  rates.flatMap((rate) =>
    (rate.retailRate?.taxesAndFees ?? [])
      .filter((fee) => !fee.included)
      .map((fee) => ({
        description: fee.description ?? undefined,
        amount: fee.amount ?? undefined,
        currency: fee.currency ?? undefined,
      })),
  );

export type HotelOffer = {
  hotelId: string;
  offerId: string;
  name: string;
  stars: number | undefined;
  rating: number | undefined;
  reviewCount: number | undefined;
  city: string | undefined;
  photo: string | undefined;
  address: string | undefined;
  latitude: number | undefined;
  longitude: number | undefined;
  tags: string[];
  story: string | undefined;
  total: number;
  currency: string;
  suggestedSellingPrice: number | undefined;
  commission: number;
  payAtHotel: PayAtHotelFee[];
  refundable: boolean;
  cancelBy: string | undefined;
  cancelTimes: string[];
  roomName: string | undefined;
  board: string | undefined;
};

type HotelRates = z.infer<typeof hotelRatesSchema>;
type HotelCard = z.infer<typeof hotelCardSchema>;
type RoomType = HotelRates['roomTypes'][number];

/**
 * Reads the price of a room type: the offer total, or the one rate's total when Nuitee leaves the offer total out.
 * @param roomType - The room type.
 * @returns The amount and currency, or undefined without a price.
 */
const roomTypeTotal = (roomType: RoomType) => {
  const onlyRate = roomType.rates.length === 1 ? roomType.rates[0] : undefined;

  return roomType.offerRetailRate ?? onlyRate?.retailRate?.total?.[0];
};

/**
 * Lists every cancel deadline of a room type's rates, in GMT as Nuitee sends them.
 * @param rates - The rates, one per room.
 * @returns The deadlines, `YYYY-MM-DD HH:mm:ss`.
 */
const cancelTimesOf = (rates: RoomType['rates']) =>
  rates.flatMap((rate) =>
    (rate.cancellationPolicies?.cancelPolicyInfos ?? []).flatMap((info) =>
      info.cancelTime ? [info.cancelTime] : [],
    ),
  );

/**
 * Sums up the terms of a room type's rates.
 * @param rates - The rates, one per room.
 * @returns The commission, whether taxes are included and whether every rate is refundable.
 */
const rateTerms = (rates: RoomType['rates']) => ({
  commission: rates.reduce(
    (sum, rate) => sum + (rate.commission ?? []).reduce((inner, item) => inner + item.amount, 0),
    0,
  ),
  payAtHotel: payAtHotelFees(rates),
  refundable: rates.every((rate) => rate.cancellationPolicies?.refundableTag === 'RFN'),
  cancelTimes: cancelTimesOf(rates),
});

/**
 * Reads the hotel card fields every search sends, falling back to the hotel id when the card is missing.
 * @param hotelId - The hotel.
 * @param card - The hotel card from the same response, if any.
 * @returns The name, stars, rating, review count, city and photo.
 */
const cardFields = (hotelId: string, card: HotelCard | undefined) => ({
  name: card?.name ?? hotelId,
  stars: card?.stars ?? undefined,
  rating: card?.rating ?? undefined,
  reviewCount: card?.review_count ?? undefined,
  city: card?.city_name ?? undefined,
  photo: card?.main_photo ?? undefined,
});

/**
 * Reads the hotel card fields an AI search adds.
 * @param card - The hotel card from the same response, if any.
 * @returns The address, the point, the tags and the story.
 */
const aiCardFields = (card: HotelCard | undefined) => ({
  address: card?.address ?? undefined,
  latitude: card?.latitude ?? undefined,
  longitude: card?.longitude ?? undefined,
  tags: card?.tags ?? [],
  story: card?.story ?? undefined,
});

/**
 * Turns one hotel's rates into an offer: its first room type.
 * @param hotel - The hotel's rates.
 * @param card - The hotel card, if any.
 * @returns The offer, or undefined when the room type has no price.
 */
const toHotelOffer = (hotel: HotelRates, card: HotelCard | undefined): HotelOffer | undefined => {
  const [roomType] = hotel.roomTypes;
  const total = roomType ? roomTypeTotal(roomType) : undefined;
  const firstRate = roomType?.rates[0];

  if (!roomType || !total || !firstRate) {
    return undefined;
  }

  return {
    hotelId: hotel.hotelId,
    offerId: roomType.offerId,
    ...cardFields(hotel.hotelId, card),
    ...aiCardFields(card),
    total: total.amount,
    currency: total.currency,
    suggestedSellingPrice: roomType.suggestedSellingPrice?.amount,
    ...rateTerms(roomType.rates),
    cancelBy: firstRate.cancellationPolicies?.cancelPolicyInfos?.[0]?.cancelTime,
    roomName: firstRate.name,
    board: firstRate.boardName,
  };
};

/**
 * Turns a hotel search response into offers, cheapest first: one per hotel, its first room type. Hotels that don't
 * match the expected shape are skipped instead of failing the whole search.
 * @param body - The parsed response of `POST /hotels/rates`, sent with `includeHotelData: true`.
 * @returns The offers and how many hotels were skipped.
 */
export const parseHotelOffers = (body: unknown) => {
  const parsed = hotelSearchSchema.parse(body);
  const cards = new Map<string, HotelCard>();

  for (const raw of parsed.hotels ?? []) {
    const card = hotelCardSchema.safeParse(raw);

    if (card.success) {
      cards.set(card.data.id, card.data);
    }
  }

  const offers: HotelOffer[] = [];
  let skipped = 0;

  for (const raw of parsed.data ?? []) {
    const hotel = hotelRatesSchema.safeParse(raw);
    const offer = hotel.success
      ? toHotelOffer(hotel.data, cards.get(hotel.data.hotelId))
      : undefined;

    if (offer) {
      offers.push(offer);
    } else {
      skipped += 1;
    }
  }

  offers.sort((a, b) => a.total - b.total);

  return { offers, skipped };
};

export const hotelPrebookSchema = z
  .object({
    data: z.object({
      prebookId: z.string(),
      hotelId: z.string(),
      checkin: z.string(),
      checkout: z.string(),
      price: z.number(),
      currency: z.string(),
      commission: z.number().optional(),
      priceDifferencePercent: z.number().nullish(),
      cancellationChanged: z.boolean().nullish(),
      boardChanged: z.boolean().nullish(),
      roomTypes: z.array(z.object({ rates: z.array(hotelRateSchema) })).optional(),
      // Only with `usePaymentSdk: true`: the Payment SDK's transaction and its secret.
      transactionId: z.string().nullish(),
      secretKey: z.string().nullish(),
    }),
  })
  .transform((body) => {
    const rates = body.data.roomTypes?.[0]?.rates ?? [];
    const [rate] = rates;

    return {
      prebookId: body.data.prebookId,
      transactionId: body.data.transactionId ?? undefined,
      secretKey: body.data.secretKey ?? undefined,
      hotelId: body.data.hotelId,
      checkin: body.data.checkin,
      checkout: body.data.checkout,
      price: body.data.price,
      currency: body.data.currency,
      commission: body.data.commission,
      roomName: rate?.name,
      board: rate?.boardName,
      payAtHotel: payAtHotelFees(rates),
      refundable: rate?.cancellationPolicies?.refundableTag === 'RFN',
      cancelBy: rate?.cancellationPolicies?.cancelPolicyInfos?.[0]?.cancelTime,
      cancelTimes: cancelTimesOf(rates),
      priceChangePercent: body.data.priceDifferencePercent ?? 0,
      termsChanged: Boolean(body.data.cancellationChanged) || Boolean(body.data.boardChanged),
    };
  });

/**
 * Reads an empty string as missing.
 * @param value - The value.
 * @returns The value, or undefined when empty.
 */
const nonEmpty = (value: string | undefined) => (value === '' ? undefined : value);

// Captions that show the hotel itself. Nuitee's main photo is sometimes the gym, a plate of food or a bathroom.
const SHOWS_THE_HOTEL = /building|exterior|facade|view|lobby|entrance|room|living/iu;
const SHOWS_OUTSIDE = /building|exterior|facade|view/iu;
const SHOWS_A_ROOM = /room/iu;

/**
 * Picks the photo that shows the hotel: Nuitee's main photo when its caption shows the hotel or is blank, else the
 * first outside shot, else the first room, else the main photo anyway.
 * @param input - The main photo and the hotel's photos with their captions.
 * @returns The photo's URL, if the hotel has any.
 */
export const pickHotelPhoto = (input: {
  mainPhoto: string | undefined;
  images: { url: string; caption?: string | null; defaultImage?: boolean | null }[];
}) => {
  const main = input.mainPhoto ?? input.images.find((image) => image.defaultImage)?.url;
  const mainCaption = input.images.find((image) => image.url === main)?.caption ?? '';
  if (main && (mainCaption === '' || SHOWS_THE_HOTEL.test(mainCaption))) {
    return main;
  }
  const captioned = (pattern: RegExp) =>
    input.images.find((image) => pattern.test(image.caption ?? ''))?.url;

  return captioned(SHOWS_OUTSIDE) ?? captioned(SHOWS_A_ROOM) ?? main;
};

export const hotelDetailsSchema = z
  .object({
    data: z.object({
      name: z.string(),
      address: z.string().optional(),
      city: z.string().optional(),
      starRating: z.number().optional(),
      checkinCheckoutTimes: z
        .object({ checkin_start: z.string().optional(), checkout: z.string().optional() })
        .optional(),
      // HTML, from the hotel: clean it before rendering.
      hotelDescription: z.string().nullish(),
      hotelImportantInformation: z.string().nullish(),
      main_photo: z.string().nullish(),
      hotelImages: z
        .array(
          z.object({
            url: z.string(),
            caption: z.string().nullish(),
            defaultImage: z.boolean().nullish(),
          }),
        )
        .nullish(),
      hotelFacilities: z.array(z.string()).nullish(),
      location: z.object({ latitude: z.number(), longitude: z.number() }).nullish(),
    }),
  })
  .transform((body) => ({
    name: body.data.name,
    address: [body.data.address, body.data.city].filter(Boolean).join(', '),
    stars: body.data.starRating,
    checkinFrom: nonEmpty(body.data.checkinCheckoutTimes?.checkin_start),
    checkoutBy: nonEmpty(body.data.checkinCheckoutTimes?.checkout),
    descriptionHtml: body.data.hotelDescription ?? undefined,
    importantInformationHtml: body.data.hotelImportantInformation ?? undefined,
    photo: pickHotelPhoto({
      mainPhoto: body.data.main_photo ?? undefined,
      images: body.data.hotelImages ?? [],
    }),
    photos: (body.data.hotelImages ?? []).map((image) => image.url),
    facilities: body.data.hotelFacilities ?? [],
    location: body.data.location ?? undefined,
  }));

/**
 * The places Nuitee finds for a free-text search, for autocomplete.
 */
export const placesSchema = z
  .object({
    data: z
      .array(
        z.object({
          placeId: z.string(),
          displayName: z.string(),
          formattedAddress: z.string().nullish(),
        }),
      )
      .nullish(),
  })
  .transform((body) =>
    (body.data ?? []).map((place) => ({
      placeId: place.placeId,
      name: place.displayName,
      address: place.formattedAddress ?? undefined,
    })),
  );

const hotelBookingFields = z.object({
  bookingId: z.string(),
  status: z.string(),
  hotelConfirmationCode: z.string().nullish(),
  clientReference: z.string().nullish(),
  checkin: z.string().optional(),
  checkout: z.string().optional(),
  price: z.number().optional(),
  currency: z.string().optional(),
  hotel: z.object({ hotelId: z.string().optional(), name: z.string().optional() }).optional(),
  cancellationPolicies: z.object({ refundableTag: z.string().nullish() }).nullish(),
  lastFreeCancellationDate: z.string().nullish(),
});

/**
 * Flattens one hotel booking into the fields the hub shows.
 * @param booking - A booking as Nuitee returns it.
 * @returns The booking summary.
 */
const toHotelBooking = (booking: z.infer<typeof hotelBookingFields>) => ({
  bookingId: booking.bookingId,
  status: booking.status,
  hotelConfirmationCode: booking.hotelConfirmationCode ?? undefined,
  clientReference: booking.clientReference ?? undefined,
  checkin: booking.checkin,
  checkout: booking.checkout,
  price: booking.price,
  currency: booking.currency,
  hotelName: booking.hotel?.name,
  refundable: booking.cancellationPolicies?.refundableTag === 'RFN',
  freeCancelUntil: booking.lastFreeCancellationDate ?? undefined,
});

/**
 * Says what cancelling a hotel booking now gives back. A refundable booking past its deadline, or without one, may
 * refund nothing, so it is never called free.
 * @param options - Whether the booking is refundable, its free cancellation deadline (ISO) and the time now (ms).
 * @returns `free` until the deadline, `late` after it, `none` when the rate is non-refundable.
 */
export const hotelCancelTerms = (options: {
  refundable: boolean;
  freeCancelUntil: string | undefined;
  now: number;
}) => {
  if (!options.refundable) {
    return 'none' as const;
  }

  return options.freeCancelUntil && Date.parse(options.freeCancelUntil) > options.now
    ? ('free' as const)
    : ('late' as const);
};

export const hotelBookingSchema = z
  .object({ data: hotelBookingFields })
  .transform((body) => toHotelBooking(body.data));

export const hotelBookingListSchema = z
  .object({ data: z.array(hotelBookingFields).nullish() })
  .transform((body) => (body.data ?? []).map(toHotelBooking));

export const hotelCancellationSchema = cancellationResult();
