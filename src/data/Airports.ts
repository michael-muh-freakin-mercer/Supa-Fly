/**
 * A fare region: where an airport sits, for the catalog's rough fares.
 */
export type FareRegion = 'NE' | 'SE' | 'MW' | 'SC' | 'MT' | 'W';

/**
 * An airport a traveler can leave from.
 */
export type Airport = {
  code: string;
  city: string;
  name: string;
  lat: number;
  lon: number;
  region: FareRegion;
};

// Copied from SpinTrip's `src/data/airports.ts` (US airports only), sorted by city.
export const AIRPORTS: Airport[] = [
  {
    code: 'ATL',
    city: 'Atlanta',
    name: 'Hartsfield–Jackson Atlanta International',
    lat: 33.64,
    lon: -84.43,
    region: 'SE',
  },
  {
    code: 'AUS',
    city: 'Austin',
    name: 'Austin–Bergstrom International',
    lat: 30.19,
    lon: -97.67,
    region: 'SC',
  },
  {
    code: 'BOS',
    city: 'Boston',
    name: 'Logan International',
    lat: 42.36,
    lon: -71.01,
    region: 'NE',
  },
  {
    code: 'CLT',
    city: 'Charlotte',
    name: 'Charlotte Douglas International',
    lat: 35.21,
    lon: -80.94,
    region: 'SE',
  },
  {
    code: 'ORD',
    city: 'Chicago',
    name: "O'Hare International",
    lat: 41.98,
    lon: -87.9,
    region: 'MW',
  },
  {
    code: 'CVG',
    city: 'Cincinnati',
    name: 'Cincinnati/Northern Kentucky International',
    lat: 39.05,
    lon: -84.66,
    region: 'MW',
  },
  {
    code: 'DFW',
    city: 'Dallas',
    name: 'Dallas Fort Worth International',
    lat: 32.9,
    lon: -97.04,
    region: 'SC',
  },
  {
    code: 'DEN',
    city: 'Denver',
    name: 'Denver International',
    lat: 39.86,
    lon: -104.67,
    region: 'MT',
  },
  {
    code: 'DTW',
    city: 'Detroit',
    name: 'Detroit Metropolitan',
    lat: 42.21,
    lon: -83.35,
    region: 'MW',
  },
  {
    code: 'IAH',
    city: 'Houston',
    name: 'George Bush Intercontinental',
    lat: 29.98,
    lon: -95.34,
    region: 'SC',
  },
  {
    code: 'IND',
    city: 'Indianapolis',
    name: 'Indianapolis International',
    lat: 39.72,
    lon: -86.29,
    region: 'MW',
  },
  {
    code: 'MCI',
    city: 'Kansas City',
    name: 'Kansas City International',
    lat: 39.3,
    lon: -94.71,
    region: 'MW',
  },
  {
    code: 'LAS',
    city: 'Las Vegas',
    name: 'Harry Reid International',
    lat: 36.08,
    lon: -115.15,
    region: 'MT',
  },
  {
    code: 'LAX',
    city: 'Los Angeles',
    name: 'Los Angeles International',
    lat: 33.94,
    lon: -118.41,
    region: 'W',
  },
  {
    code: 'SDF',
    city: 'Louisville',
    name: 'Muhammad Ali International',
    lat: 38.17,
    lon: -85.74,
    region: 'MW',
  },
  {
    code: 'MEM',
    city: 'Memphis',
    name: 'Memphis International',
    lat: 35.04,
    lon: -89.98,
    region: 'SE',
  },
  {
    code: 'MIA',
    city: 'Miami',
    name: 'Miami International',
    lat: 25.79,
    lon: -80.29,
    region: 'SE',
  },
  {
    code: 'MSP',
    city: 'Minneapolis',
    name: 'Minneapolis–Saint Paul International',
    lat: 44.88,
    lon: -93.22,
    region: 'MW',
  },
  {
    code: 'BNA',
    city: 'Nashville',
    name: 'Nashville International',
    lat: 36.12,
    lon: -86.68,
    region: 'SE',
  },
  {
    code: 'MSY',
    city: 'New Orleans',
    name: 'Louis Armstrong International',
    lat: 29.99,
    lon: -90.26,
    region: 'SC',
  },
  {
    code: 'JFK',
    city: 'New York',
    name: 'John F. Kennedy International',
    lat: 40.64,
    lon: -73.78,
    region: 'NE',
  },
  {
    code: 'EWR',
    city: 'Newark',
    name: 'Newark Liberty International',
    lat: 40.69,
    lon: -74.17,
    region: 'NE',
  },
  {
    code: 'MCO',
    city: 'Orlando',
    name: 'Orlando International',
    lat: 28.43,
    lon: -81.31,
    region: 'SE',
  },
  { code: 'PAH', city: 'Paducah', name: 'Barkley Regional', lat: 37.06, lon: -88.77, region: 'MW' },
  {
    code: 'PHL',
    city: 'Philadelphia',
    name: 'Philadelphia International',
    lat: 39.87,
    lon: -75.24,
    region: 'NE',
  },
  {
    code: 'PHX',
    city: 'Phoenix',
    name: 'Phoenix Sky Harbor International',
    lat: 33.43,
    lon: -112.01,
    region: 'MT',
  },
  {
    code: 'PDX',
    city: 'Portland',
    name: 'Portland International',
    lat: 45.59,
    lon: -122.6,
    region: 'W',
  },
  {
    code: 'SLC',
    city: 'Salt Lake City',
    name: 'Salt Lake City International',
    lat: 40.79,
    lon: -111.98,
    region: 'MT',
  },
  {
    code: 'SAN',
    city: 'San Diego',
    name: 'San Diego International',
    lat: 32.73,
    lon: -117.19,
    region: 'W',
  },
  {
    code: 'SFO',
    city: 'San Francisco',
    name: 'San Francisco International',
    lat: 37.62,
    lon: -122.38,
    region: 'W',
  },
  {
    code: 'SEA',
    city: 'Seattle',
    name: 'Seattle–Tacoma International',
    lat: 47.45,
    lon: -122.31,
    region: 'W',
  },
  {
    code: 'STL',
    city: 'St. Louis',
    name: 'St. Louis Lambert International',
    lat: 38.75,
    lon: -90.37,
    region: 'MW',
  },
  {
    code: 'TPA',
    city: 'Tampa',
    name: 'Tampa International',
    lat: 27.98,
    lon: -82.53,
    region: 'SE',
  },
  {
    code: 'IAD',
    city: 'Washington, D.C.',
    name: 'Dulles International',
    lat: 38.95,
    lon: -77.46,
    region: 'NE',
  },
];

/**
 * Finds an airport by its IATA code.
 * @param code - The code, such as `BNA`.
 * @returns The airport, or undefined.
 */
export const findAirport = (code: string) => AIRPORTS.find((airport) => airport.code === code);
