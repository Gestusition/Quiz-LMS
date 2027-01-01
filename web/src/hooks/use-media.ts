import { useSyncExternalStore } from 'react';

export const useMedia = (query: string) =>
  useSyncExternalStore(
    notify => {
      const media = matchMedia(query);
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
    () => matchMedia(query).matches
  );
/** The layout for a phone: tabs below, and details in a sheet. */
export const usePhone = () => useMedia('(max-width: 767px)');
