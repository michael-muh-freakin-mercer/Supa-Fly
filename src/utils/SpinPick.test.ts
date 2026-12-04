import { describe, expect, it } from 'vitest';
import { pickSpin, SPIN_TAILS } from './SpinPick';

const places = [{ id: 'asheville' }, { id: 'austin' }, { id: 'moab' }];

describe('SpinPick', () => {
  it('picks the place the random number lands on', () => {
    expect(pickSpin({ places, previous: undefined, random: () => 0.5 })?.place.id).toBe('austin');
  });

  it('never lands on the last place twice in a row', () => {
    const landed = [0, 0.34, 0.67, 0.99].map(
      (value) => pickSpin({ places, previous: 'austin', random: () => value })?.place.id,
    );

    expect(landed).not.toContain('austin');
  });

  it('lands on the only place when there is one', () => {
    expect(
      pickSpin({ places: [{ id: 'moab' }], previous: 'moab', random: () => 0.2 })?.place.id,
    ).toBe('moab');
  });

  it('picks a tail for the result line', () => {
    expect(SPIN_TAILS).toContain(
      pickSpin({ places, previous: undefined, random: () => 0.99 })?.tail,
    );
  });

  it('lands on nothing without places', () => {
    expect(pickSpin({ places: [], previous: undefined, random: () => 0.5 })).toBeUndefined();
  });
});
