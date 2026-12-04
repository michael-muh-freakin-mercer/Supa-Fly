/**
 * The second half of the result line, after the city. Short, and never a reason.
 */
export const SPIN_TAILS = [
  'pack_light',
  'good_shoes',
  'clear_calendar',
  'dont_overthink',
  'tell_your_boss',
  'go',
] as const;

/**
 * Picks where the spin lands: any catalog place but the last one, so two spins in a row never land on the same place.
 * Catalog only: nothing is priced or searched.
 * @param options - The places, the last place landed on, and a random number source in [0, 1).
 * @returns The place, and the tail of its result line.
 */
export const pickSpin = <T extends { id: string }>(options: {
  places: readonly T[];
  previous: string | undefined;
  random: () => number;
}) => {
  const pool =
    options.places.length > 1
      ? options.places.filter((place) => place.id !== options.previous)
      : options.places;
  const place = pool[Math.floor(options.random() * pool.length)] ?? pool[0];
  const tail = SPIN_TAILS[Math.floor(options.random() * SPIN_TAILS.length)] ?? 'go';

  return place && { place, tail };
};
