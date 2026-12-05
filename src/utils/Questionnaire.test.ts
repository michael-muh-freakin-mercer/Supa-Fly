import { describe, expect, it } from 'vitest';
import { answeredCount, firstUnanswered, isQuestionId } from './Questionnaire';

const answered = <T>(value: T) => ({ value, version: 1, answeredAt: '2026-12-01T10:00:00.000Z' });

describe('Questionnaire', () => {
  it('starts with who is going', () => {
    expect(firstUnanswered({})).toBe('party');
  });

  it('finds the first question skipped', () => {
    expect(firstUnanswered({ party: answered('solo'), clock: answered('either') })).toBe('pace');
  });

  it('finds nothing once every question is answered', () => {
    expect(
      firstUnanswered({
        party: answered('solo'),
        pace: answered('slow'),
        clock: answered('either'),
        comfort: answered('comfy'),
        hotelStyle: answered('any'),
        interests: answered(['food']),
        mustHaves: answered([]),
        places: answered({ beenLately: [], never: [] }),
        maxFlightHours: answered(4),
        stops: answered('one_stop'),
        redEyes: answered('no'),
        accessibility: answered([]),
      }),
    ).toBeUndefined();
  });

  it('counts the answers given', () => {
    expect(answeredCount({ party: answered('solo'), mustHaves: answered([]) })).toBe(2);
  });

  it('knows a question id from a route segment', () => {
    expect([isQuestionId('redEyes'), isQuestionId('passport')]).toStrictEqual([true, false]);
  });
});
