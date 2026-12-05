import { describe, expect, it } from 'vitest';
import { boardChars, boardRows, FLAP_LEAD_MS, FLAP_SETTLE_MS, landAt, letterCount } from './Flap';

describe('Flap', () => {
  it('pads rows to the longest line', () => {
    expect(boardRows(['RENO', 'BOSTON'])).toStrictEqual(['RENO  ', 'BOSTON']);
  });

  it('counts the letters, not the blanks', () => {
    expect(letterCount(['NEW ORLN'])).toBe(7);
  });

  it('lands the first letter at the lead and the last at the settle', () => {
    expect(landAt(0, 5)).toBe(FLAP_LEAD_MS);
    expect(landAt(4, 5)).toBe(FLAP_SETTLE_MS);
  });

  it('shows the rows as written when static', () => {
    expect(boardChars({ rows: ['LISBON'], mode: 'static', now: 0 })).toStrictEqual(['LISBON']);
  });

  it('keeps blank tiles blank while shuffling', () => {
    const [row] = boardChars({ rows: ['NEW ORLN'], mode: 'shuffle', now: 1234 });

    expect(row?.[3]).toBe(' ');
    expect(row).toMatch(/^[A-Z]{3} [A-Z]{4}$/u);
  });

  it('lands every letter once the settle is over', () => {
    expect(
      boardChars({ rows: ['TOKYO'], mode: 'settle', now: 5000 + FLAP_SETTLE_MS, since: 5000 }),
    ).toStrictEqual(['TOKYO']);
  });

  it('blanks every tile in blank mode', () => {
    expect(boardChars({ rows: ['OAXACA'], mode: 'blank', now: 0 })).toStrictEqual(['      ']);
  });
});
