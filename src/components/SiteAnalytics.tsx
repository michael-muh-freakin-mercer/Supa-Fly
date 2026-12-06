'use client';

import { Analytics } from '@vercel/analytics/next';
import { declinesTracking } from '@/utils/PrivacySignals';

// Vercel Web Analytics: cookieless page-view counts, dropped for browsers that send Do Not Track or Global Privacy
// Control.
export const SiteAnalytics = () => (
  <Analytics
    beforeSend={(event) =>
      declinesTracking({
        doNotTrack: navigator.doNotTrack,
        globalPrivacyControl:
          'globalPrivacyControl' in navigator ? navigator.globalPrivacyControl === true : undefined,
      })
        ? null
        : event
    }
  />
);
