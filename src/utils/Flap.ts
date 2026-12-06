// What a split-flap board shows at a given instant (from SpinTrip v1's `src/lib/flap.ts`). It is a pure function of
// time, so every tile is drawn from the clock alone and the board survives re-renders without drifting.

export type FlapMode = 'blank' | 'shuffle' | 'settle' | 'static';

/** How long one tile takes to turn over, in ms. */
export const FLAP_TICK_MS = 64;

/** After a settle begins, the first letter lands at the lead and the last at the settle. */
export const FLAP_LEAD_MS = 260;
export const FLAP_SETTLE_MS = 1200;

const WHEEL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Pads every line to the same length, so the board is a clean rectangle of tiles.
 * @param lines - The lines.
 * @returns The padded lines.
 */
export const boardRows = (lines: string[]) => {
  const width = Math.max(...lines.map((line) => line.length));

  return lines.map((line) => line.padEnd(width, ' '));
};

/**
 * Counts the tiles that carry a letter.
 * @param rows - The board's rows.
 * @returns How many tiles aren't blank.
 */
export const letterCount = (rows: string[]) => rows.join('').replaceAll(' ', '').length;

/**
 * Says when a letter lands, in ms after the settle begins.
 * @param order - The letter's place in reading order.
 * @param count - How many letters the board carries.
 * @returns The ms after the settle begins.
 */
export const landAt = (order: number, count: number) =>
  FLAP_LEAD_MS + (count > 1 ? order / (count - 1) : 0) * (FLAP_SETTLE_MS - FLAP_LEAD_MS);

/**
 * Works out the characters each row shows. Empty tiles stay empty in every mode.
 * @param options - The board.
 * @param options.rows - The rows it settles on.
 * @param options.mode - How it moves.
 * @param options.now - The clock, which drives the shuffle.
 * @param options.since - When the settle began.
 * @returns The characters showing, row by row.
 */
export const boardChars = (options: {
  rows: string[];
  mode: FlapMode;
  now: number;
  since?: number;
}) => {
  const { rows, mode, now } = options;
  const since = options.since ?? 0;

  if (mode === 'static') {
    return rows;
  }

  const count = letterCount(rows);
  let order = 0;

  return rows.map((row, r) =>
    Array.from(row, (target, c) => {
      if (target === ' ') {
        return ' ';
      }

      const mine = order;
      order += 1;

      if (mode === 'blank') {
        return ' ';
      }

      if (mode === 'settle' && now - since >= landAt(mine, count)) {
        return target;
      }

      // Each tile runs slightly out of step with its neighbours, like the real thing.
      const seat = r * 11 + c;

      return WHEEL[(Math.floor((now + seat * 23) / FLAP_TICK_MS) + seat * 7) % WHEEL.length];
    }).join(''),
  );
};
