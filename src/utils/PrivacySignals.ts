/**
 * Tells whether the browser asks not to be tracked, through Do Not Track or Global Privacy Control.
 * @param signals - The browser's `navigator.doNotTrack` and `navigator.globalPrivacyControl`.
 * @returns True when either signal is on.
 */
export const declinesTracking = (signals: {
  doNotTrack: string | null;
  globalPrivacyControl?: boolean;
}) => signals.doNotTrack === '1' || signals.globalPrivacyControl === true;
