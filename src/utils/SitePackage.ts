import type { ProfileValues } from '@/validations/ProfileValidation';
import type { FlightOffer, HotelOffer } from './NuiteeConnect';
import type { AllInPrice } from './Pricing';

/**
 * The place a package goes to, as the catalog or a pick had it when the package was priced.
 */
type PackagePlace = {
  id: string;
  city: string;
  region: string;
  airport: string;
  lat: number;
  lon: number;
  timeZone: string;
  photo: string | undefined;
  photoCredit: string | undefined;
};

/**
 * A hotel offer, as a package keeps it.
 */
export type PackageHotel = Pick<
  HotelOffer,
  | 'hotelId'
  | 'offerId'
  | 'name'
  | 'stars'
  | 'rating'
  | 'reviewCount'
  | 'photo'
  | 'address'
  | 'total'
  | 'currency'
  | 'payAtHotel'
  | 'refundable'
  | 'cancelTimes'
  | 'roomName'
  | 'board'
>;

/**
 * Why a built trip fits the traveler, quoting their answers (SpinTrip docs/DECISIONS.md, D-011).
 */
type WhyItFits = {
  mustHaves: string[];
  interests: string[];
  bestMonth: boolean;
  pinned: boolean;
};

/**
 * One trip the traveler can book: where and when, the round-trip flight, the hotel and the hotels to fall back on
 * from the same search, things to do and the all-in price.
 */
export type SitePackage = {
  place: PackagePlace;
  origin: string;
  checkin: string;
  checkout: string;
  nights: number;
  adults: number;
  flight: FlightOffer;
  sessionId: string | undefined;
  hotels: PackageHotel[];
  acts: string[];
  eves: string[];
  dayIdeas: string[];
  price: AllInPrice;
  why: WhyItFits | undefined;
  pick: { slug: string; title: string; hotelFull: boolean } | undefined;
  // Set once a hotel holds at checkout: the hotel held, with the price and terms its prebook gave.
  heldHotel?: PackageHotel;
};

/**
 * Who a site trip is booked for. Birthdays and genders go to the airline at the hold and aren't kept.
 */
export type SiteContact = {
  travelers: { firstName: string; lastName: string }[];
  email: string;
  phoneNumber: string;
  state: string;
};

/**
 * What the traveler asked for: dates, the airport they leave from and how many go. A build adds the all-in budget,
 * the occasion and, from a spin, a pinned place; a pick names itself.
 */
export type TripRequest = {
  checkin: string;
  checkout: string;
  origin: string;
  adults: number;
  budgetCents: number | undefined;
  occasion: string | undefined;
  pinned: string | undefined;
  pick: string | undefined;
};

/**
 * How far a build got: the places being priced now and those done, for the waiting board.
 */
export type BuildProgress = {
  pricing: string[];
  priced: string[];
};

/**
 * What a build found: up to three packages, best first, or why nothing fit.
 */
export type BuildResult = {
  packages: SitePackage[];
  nothingFits: 'budget' | 'dates' | 'nothing' | undefined;
};

/**
 * One questionnaire answer, with the questionnaire version it was given under.
 */
type Answer<T> = { value: T; version: number; answeredAt: string };

/**
 * A traveler's answers, by question.
 */
export type ProfileAnswers = { [K in keyof ProfileValues]?: Answer<ProfileValues[K]> };
