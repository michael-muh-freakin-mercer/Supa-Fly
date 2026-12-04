import { describe, expect, it } from 'vitest';
import type { ProfileAnswers } from './ProfileValidation';
import {
  mergeAnswer,
  QUESTIONNAIRE_VERSION,
  readAnswerForm,
  readStoredAnswers,
} from './ProfileValidation';

const now = new Date('2026-12-03T15:00:00Z');

const answered = <T>(value: T) => ({ value, version: 1, answeredAt: '2026-12-01T10:00:00.000Z' });

const form = (entries: [string, string][]) => {
  const data = new FormData();

  for (const [name, value] of entries) {
    data.append(name, value);
  }

  return data;
};

describe('ProfileValidation', () => {
  describe(mergeAnswer, () => {
    it('saves an answer with the questionnaire version and time', () => {
      expect(mergeAnswer({ answers: {}, question: 'party', value: 'couple', now })).toStrictEqual({
        answers: {
          party: { value: 'couple', version: QUESTIONNAIRE_VERSION, answeredAt: now.toISOString() },
        },
      });
    });

    it('keeps the answers already saved', () => {
      const merged = mergeAnswer({
        answers: { party: answered('solo') },
        question: 'pace',
        value: 'slow',
        now,
      });

      expect(merged.answers?.party?.value).toBe('solo');
    });

    it('names a missing choice as required', () => {
      expect(mergeAnswer({ answers: {}, question: 'clock', value: null, now })).toStrictEqual({
        error: 'required',
      });
    });

    it('requires at least one interest', () => {
      expect(mergeAnswer({ answers: {}, question: 'interests', value: [], now })).toStrictEqual({
        error: 'required',
      });
    });

    it('refuses a fourth must-have', () => {
      const answers: ProfileAnswers = { interests: answered(['food', 'art', 'hiking', 'beaches']) };

      expect(
        mergeAnswer({
          answers,
          question: 'mustHaves',
          value: ['food', 'art', 'hiking', 'beaches'],
          now,
        }),
      ).toStrictEqual({ error: 'too_many' });
    });

    it('drops must-haves that are no longer interests', () => {
      const merged = mergeAnswer({
        answers: { interests: answered(['food', 'art']), mustHaves: answered(['food', 'art']) },
        question: 'interests',
        value: ['art', 'hiking'],
        now,
      });

      expect(merged.answers?.mustHaves?.value).toStrictEqual(['art']);
    });

    it('refuses a flight length outside the options', () => {
      expect(mergeAnswer({ answers: {}, question: 'maxFlightHours', value: 5, now })).toStrictEqual(
        {
          error: 'required',
        },
      );
    });
  });

  describe(readAnswerForm, () => {
    it('reads the hours as a number', () => {
      expect(readAnswerForm('maxFlightHours', form([['value', '4']]))).toBe(4);
    });

    it('reads every ticked interest', () => {
      expect(
        readAnswerForm(
          'interests',
          form([
            ['value', 'food'],
            ['value', 'art'],
          ]),
        ),
      ).toStrictEqual(['food', 'art']);
    });

    it('counts a place ticked as both as never', () => {
      expect(
        readAnswerForm(
          'places',
          form([
            ['been', 'austin'],
            ['been', 'vegas'],
            ['never', 'vegas'],
          ]),
        ),
      ).toStrictEqual({ beenLately: ['austin'], never: ['vegas'] });
    });

    it('drops a place the catalog does not have', () => {
      expect(readAnswerForm('places', form([['never', 'atlantis']]))).toStrictEqual({
        beenLately: [],
        never: [],
      });
    });
  });

  describe(readStoredAnswers, () => {
    it('reads answers that still fit', () => {
      expect(readStoredAnswers({ party: answered('solo') })).toStrictEqual({
        party: answered('solo'),
      });
    });

    it('drops answers that no longer fit', () => {
      expect(readStoredAnswers({ party: answered('family') })).toStrictEqual({});
    });
  });
});
