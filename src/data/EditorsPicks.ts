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
  {
    slug: 'holi-in-jaipur',
    title: 'Holi in Jaipur: Bonfires, Color & the Pink City',
    place: {
      city: 'Jaipur',
      region: 'India',
      country: 'IN',
      airport: 'JAI',
      lat: 26.9124,
      lon: 75.7873,
      timeZone: 'Asia/Kolkata',
    },
    dates: { checkin: '2027-03-20', checkout: '2027-03-24' },
    nights: [3, 4, 5],
    bestMonths: [3],
    hotel: {
      // Chelon Haveli, inside the old walled city near Jalebi Chowk. Samode Haveli was full for Holi.
      hotelId: 'lp6558b052',
      aiSearch: 'heritage haveli hotel inside the old walled city, with a quiet courtyard',
      area: { name: 'Old City', lat: 26.9332, lon: 75.8373 },
    },
    interests: ['history', 'architecture', 'food', 'markets', 'art'],
    note: "Holi starts the night before, when every neighborhood in Jaipur lights a bonfire. Next morning the whole city throws colored powder at anyone walking by, and that's you. By early afternoon it's done: wash, sleep, then forts and palaces while the Pink City is quiet. We'd stay in an old haveli inside the walls, so the color comes to the door.",
    dayIdeas: [
      'Amber Fort at opening time, before the tour buses, then the Panna Meena stepwell',
      'March 21, Holika Dahan: the bonfires in the old city after dark',
      'March 22, Holi: color in the lanes, then the Dhulandi party at Khasa Kothi',
      'Lassi at Lassiwala on MI Road, then the bazaars of Johari and Bapu',
      'City Palace and the giant sundials of Jantar Mantar on the quiet day after',
      'Sunset over the whole city from Nahargarh Fort',
      'Oil your skin and hair before you go out. Wear white you never need back.',
    ],
    photo: {
      src: '/photos/picks/holi-jaipur.webp',
      alt: 'A crowd covered in colored powder dancing in a street in old Jaipur on Holi',
      credit: 'Adert, CC BY-SA 4.0, Wikimedia Commons',
    },
  },
  {
    slug: 'bay-to-breakers-san-francisco',
    title: 'Bay to Breakers: Costumes, Hills & Ocean Beach',
    place: {
      city: 'San Francisco',
      region: 'CA',
      country: 'US',
      airport: 'SFO',
      lat: 37.7749,
      lon: -122.4194,
      timeZone: 'America/Los_Angeles',
    },
    dates: { checkin: '2027-05-14', checkout: '2027-05-17' },
    nights: [2, 3, 4],
    bestMonths: [5],
    hotel: {
      // Hotel Griffon, on the Embarcadero, a short walk to the start line.
      hotelId: 'lp1d7b3',
      aiSearch: 'hotel on the Embarcadero, walk to Howard and Fremont streets',
      area: { name: 'Embarcadero', lat: 37.7928, lon: -122.3924 },
    },
    interests: ['sports', 'nightlife', 'food', 'live_music', 'beaches'],
    note: "A 12K across San Francisco, bay to ocean, and half the field is in costume. Some race it. Most walk it with friends and a speaker. We'd sleep near the start, climb Hayes Street Hill, and finish at Ocean Beach with the whole Sunday still ahead. The rest of the weekend is burritos, bridges and fog.",
    dayIdeas: [
      'Friday: oysters at the Ferry Building, then the stairs up to Coit Tower',
      'Saturday: pick up your bib at the expo and finish the costume',
      'Sunday: the start at Howard and Fremont, Hayes Street Hill, then Golden Gate Park',
      'The finish at Ocean Beach, then the N Judah back across town',
      'Burritos in the Mission and an afternoon in Dolores Park',
      'Walk the Golden Gate Bridge to Sausalito and take the ferry back',
      'Costumes are welcome on the course. Alcohol and floats are not.',
      'Bring layers: the start is cold, the hills are warm, Ocean Beach is foggy',
    ],
    photo: {
      src: '/photos/picks/bay-to-breakers.webp',
      alt: 'Runners dressed as a banana and a bunch of grapes on a San Francisco street during Bay to Breakers',
      credit: 'Tom Hilton, CC BY 2.0, Wikimedia Commons',
    },
  },
  {
    slug: 'san-fermin-in-pamplona',
    title: 'San Fermín in Pamplona: Bulls at Dawn & a Week in White',
    place: {
      city: 'Pamplona',
      region: 'Spain',
      country: 'ES',
      airport: 'PNA',
      lat: 42.8125,
      lon: -1.6458,
      timeZone: 'Europe/Madrid',
    },
    dates: { checkin: '2027-07-05', checkout: '2027-07-09' },
    nights: [3, 4, 6],
    bestMonths: [7],
    hotel: {
      // Hotel Apartamentos San Fermín, 2.5 km from the old town. The old town is full for the fiesta.
      hotelId: 'lp40c9e',
      aiSearch: 'hotel in the old town near Plaza del Castillo, walk to the bull run',
      area: { name: 'Casco Viejo', lat: 42.8176, lon: -1.6427 },
    },
    interests: ['sports', 'food', 'nightlife', 'history', 'breweries_wine'],
    note: "San Fermín starts at noon on July 6 with a rocket from the town hall, and Pamplona doesn't sleep for nine days. Every morning at 8, six bulls run through the old town to the bullring. We'd watch from a balcony first and run only once we'd seen it twice. The rest is red scarves, brass bands, and lunch that turns into dinner.",
    dayIdeas: [
      'July 6 at noon: the Chupinazo at the town hall. Wear white, tie the red scarf after.',
      'The encierro at 8 a.m. from a rented balcony on Calle Estafeta',
      'Pintxos along Calle San Nicolás, with a glass of Navarra rosado at each bar',
      'July 7: the San Fermín procession, with giants and big-heads dancing through the old town',
      'Fireworks over the Ciudadela park at 11 p.m.',
      'A day out to the Bardenas Reales desert when the town needs a break',
      'Running? Be on the course before 7:30, sober, in running shoes, and never touch a bull.',
    ],
    photo: {
      src: '/photos/picks/san-fermin-pamplona.webp',
      alt: 'Runners in white and red running with bulls down Calle Estafeta in Pamplona',
      credit: 'Atkins525, CC BY-SA 4.0, Wikimedia Commons',
    },
  },
  {
    slug: 'mongol-rally-from-prague',
    title: 'Mongol Rally: Prague to the Kazakh Steppe in a Tiny Car',
    place: {
      city: 'Prague',
      region: 'Czechia',
      country: 'CZ',
      airport: 'PRG',
      lat: 50.0755,
      lon: 14.4378,
      timeZone: 'Europe/Prague',
    },
    bestMonths: [7, 8],
    // We don't book this one. The page sends travelers to The Adventurists, who run it.
    organizer: { name: 'The Adventurists', url: 'https://theadventurists.com/mongol-rally' },
    interests: ['scenic_drives', 'hiking', 'stargazing', 'wildlife', 'history'],
    note: "No set route, no support crew, a small car, and six weeks to cross half the world. The Adventurists launch it near Prague on July 18, and the 2027 finish line is in far-eastern Kazakhstan in late August. Teams raise money for charity on the way. We don't book this one. We just think everyone should do it once, and send us a postcard from the Pamirs.",
    dayIdeas: [
      'Two days in Prague first: Charles Bridge at dawn, beer at Lokál, a last check of the car',
      'July 18: the launch party west of Prague, then east with a few hundred other cars',
      'Week 1: Vienna, Budapest and the Transfăgărășan road over the Carpathians',
      'Week 2: Istanbul, the Black Sea coast and the Georgian Military Road',
      'Week 3: the ferry across the Caspian, then Samarkand and Bukhara in Uzbekistan',
      'Week 4: the Pamir Highway through Tajikistan, at 4,000 meters, on roads that come and go',
      'Around August 28: the finish line party in eastern Kazakhstan',
      'Visas take months. Start them in spring, with spare passport photos for every border.',
    ],
    photo: {
      src: '/photos/picks/mongol-rally.webp',
      alt: 'Two rally drivers on the steppe beside an old ambulance loaded onto a recovery truck',
      credit: 'HolidayExtras.com, CC BY 2.0, Wikimedia Commons',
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
