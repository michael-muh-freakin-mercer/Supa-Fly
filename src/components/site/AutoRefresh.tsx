'use client';

import { useEffect } from 'react';
import { useRouter } from '@/libs/I18nNavigation';

// Re-renders the page from the server every few seconds while it's mounted: the waiting board polls its build this
// way. Polling the server is the one job here an effect is for.
export const AutoRefresh = (props: { everyMs: number }) => {
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => {
      router.refresh();
    }, props.everyMs);

    return () => {
      clearInterval(timer);
    };
  }, [router, props.everyMs]);

  return null;
};
