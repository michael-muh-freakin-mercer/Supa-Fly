import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Env } from '@/libs/Env';
import type { EditorsPick } from '@/validations/EditorsPickValidation';
import { editorsPicksSchema } from '@/validations/EditorsPickValidation';

// Editors' picks, written by hand from the founder's itineraries. To add one, copy the template in
// `docs/editors-picks.md`.
const EDITORS_PICKS: EditorsPick[] = [
  {
    slug: 'songkran-in-bangkok',
    title: 'Songkran Festival: Sacred Waters & Neon Nights',
    place: {
      city: 'Bangkok',
      region: 'Thailand',
      country: 'TH',
      airport: 'BKK',
      lat: 13.7563,
      lon: 100.5018,
      timeZone: 'Asia/Bangkok',
    },
    dates: { checkin: '2027-04-12', checkout: '2027-04-16' },
    nights: [3, 4, 5],
    bestMonths: [4],
    hotel: {
      // The Siam, on the river in Dusit.
      hotelId: 'lp606f5',
      aiSearch: 'quiet riverside hotel on the Chao Phraya, walk to a boat pier',
      area: { name: 'Dusit riverside', lat: 13.7805, lon: 100.506 },
    },
    interests: ['food', 'nightlife', 'history', 'markets', 'architecture'],
    note: "Thai New Year, three days of it. Mornings, we pour jasmine water over the Buddhas at Wat Pho next to people who mean it. Afternoons, all of Silom Road is a water fight, and you're in it. Nights are rooftops and Chinatown. We'd go for the splash and come home talking about the temples.",
    dayIdeas: [
      'Morning blessings at Wat Pho, then the water fight on Silom Road',
      'A day in Ayutthaya, the old capital, where locals bless you with flower water',
      'Alms for the monks at dawn by the river, then the Grand Palace',
      'Khao San Road from a balcony, with a locker for your phone',
      'Boat noodles and fruit at the Khlong Lat Mayom floating market',
      'Splash rules: never monks, older people, babies or anyone in uniform',
      'Pack water shoes, a waterproof phone case and one outfit that covers shoulders and knees',
    ],
    photo: {
      src: '/photos/picks/songkran-bangkok.webp',
      alt: 'A tuk-tuk full of people firing water guns on a Bangkok street during Songkran',
      credit: 'Credit to confirm',
    },
  },
  {
    slug: 'toros-de-fuego-tultepec',
    title: 'Toros de Fuego: Fire, Folklore & Pre-Hispanic Wonders',
    place: {
      city: 'Mexico City',
      region: 'Mexico',
      country: 'MX',
      airport: 'MEX',
      lat: 19.4326,
      lon: -99.1332,
      timeZone: 'America/Mexico_City',
    },
    dates: { checkin: '2027-03-06', checkout: '2027-03-10' },
    nights: [3, 4, 5],
    bestMonths: [3],
    hotel: {
      // Condesa df, on Parque España.
      hotelId: 'lp3721c',
      aiSearch: 'design hotel in Condesa or Roma Norte, walk to dinner',
      area: { name: 'Condesa', lat: 19.416, lon: -99.1719 },
    },
    interests: ['history', 'food', 'museums', 'nightlife', 'sports'],
    note: "Tultepec makes Mexico's fireworks. On March 8, the feast of San Juan de Dios, it sets hundreds of papier-mâché bulls on fire and runs them through the streets. We'd watch from a balcony in a cotton jacket. The rest of the week is Mexico City: tacos, mezcal, the pyramids at sunrise and lucha libre on Tuesday night.",
    dayIdeas: [
      'Tuna tostadas at Contramar, then a walk through Roma Norte and Condesa',
      'A fireworks workshop in Tultepec, then the castillo towers lit after dark',
      'March 8: the bull parade to Plaza Hidalgo, then the burning of the toros',
      'Sunrise over the Pyramids of the Sun and Moon at Teotihuacán',
      'Lucha libre at Arena México on Tuesday night',
      'A trajinera and a chinampa lunch in Xochimilco',
      'Churros and hot chocolate at El Moro before the flight home',
      'Wear cotton near the toros, not synthetics. Sparks melt them.',
    ],
    photo: {
      src: '/photos/picks/toros-de-fuego-tultepec.webp',
      alt: 'A papier-mâché bull showering sparks over runners at night in Tultepec',
      credit: 'Credit to confirm',
    },
  },
  {
    slug: 'quito-to-banos',
    title: 'Quito to Baños: Avenue of the Volcanoes & Cloud-Forest Adrenaline',
    place: {
      city: 'Quito',
      region: 'Ecuador',
      country: 'EC',
      airport: 'UIO',
      lat: -0.1807,
      lon: -78.4678,
      timeZone: 'America/Guayaquil',
    },
    dates: { checkin: '2027-07-14', checkout: '2027-07-18' },
    nights: [3, 4, 6],
    bestMonths: [6, 7, 8, 9],
    hotel: {
      // Casa Gangotena, on Plaza San Francisco.
      hotelId: 'lp60d80',
      aiSearch: 'historic hotel in Quito Old Town near Plaza San Francisco',
      area: { name: 'Old Town', lat: -0.2211, lon: -78.5154 },
    },
    interests: ['hiking', 'scenic_drives', 'water_sports', 'wellness', 'architecture'],
    note: "We'd land in Quito, ride the gondola to 13,000 feet, then drive south past Cotopaxi to Baños, where the Andes drop into the Amazon. Waterfalls, a swing over a canyon, hot springs at night. The hotel we price is in Quito's Old Town. Two of the nights belong in Baños: book those once you're sorted.",
    dayIdeas: [
      'The TelefériQo gondola to Cruz Loma, then the gold inside La Compañía',
      'Cotopaxi National Park and the wild horses at Limpiopungo Lagoon',
      'The Ruta de las Cascadas by e-bike, down to the Pailón del Diablo',
      'The Swing at the End of the World at La Casa del Árbol',
      'Canyoning in the Río Blanco, or rafting the Pastaza',
      'Hot springs at Termas de la Virgen after dark',
      'The crater lake at Quilotoa on the drive back north',
      'One foot in each hemisphere at the Intiñan museum',
    ],
    photo: {
      src: '/photos/picks/banos-swing.webp',
      alt: 'A rider on the swing at La Casa del Árbol, over a green valley near Baños',
      credit: 'Credit to confirm',
    },
  },
];

/**
 * Lists the editors' picks. Tests point `EDITORS_PICKS_FIXTURE` at a JSON file of picks to use instead.
 * @returns The picks, checked against the schema.
 */
export const getEditorsPicks = () => {
  if (!Env.EDITORS_PICKS_FIXTURE) {
    return editorsPicksSchema.parse(EDITORS_PICKS);
  }

  const file = path.resolve(process.cwd(), Env.EDITORS_PICKS_FIXTURE);

  return editorsPicksSchema.parse(JSON.parse(readFileSync(file, 'utf-8')));
};

/**
 * Finds one editors' pick.
 * @param slug - The pick's slug.
 * @returns The pick, or undefined.
 */
export const findEditorsPick = (slug: string) =>
  getEditorsPicks().find((pick) => pick.slug === slug);
