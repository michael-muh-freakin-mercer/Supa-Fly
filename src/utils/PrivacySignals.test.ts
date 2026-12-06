import { describe, expect, it } from 'vitest';
import { declinesTracking } from './PrivacySignals';

describe(declinesTracking, () => {
  it('declines with Do Not Track on', () => {
    expect(declinesTracking({ doNotTrack: '1' })).toBeTruthy();
  });

  it('declines with Global Privacy Control on', () => {
    expect(declinesTracking({ doNotTrack: null, globalPrivacyControl: true })).toBeTruthy();
  });

  it('allows with neither signal sent', () => {
    expect(declinesTracking({ doNotTrack: null })).toBeFalsy();
  });

  it('allows with Do Not Track explicitly off', () => {
    expect(declinesTracking({ doNotTrack: '0', globalPrivacyControl: false })).toBeFalsy();
  });
});
