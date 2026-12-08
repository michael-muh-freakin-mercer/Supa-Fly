'use client';

import { useEffect } from 'react';
import { useRouter } from '@/libs/I18nNavigation';

// Re-renders the page from the server every few seconds while it's mounted: the waiting board polls its build this
// way. Polling the server is the one job here an effect is for. With `forMs`, it stops after that long.
export const AutoRefresh = (props: { everyMs: number; forMs?: number }) => {
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => {
      router.refresh();
    }, props.everyMs);
    const stop =
      props.forMs === undefined
        ? undefined
        : setTimeout(() => {
            clearInterval(timer);
          }, props.forMs);

    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, [router, props.everyMs, props.forMs]);

  return null;
};
