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
/** A wide screen that is not tall. The same as the variant `short` in the style sheet. */
export const useShort = () => useMedia('(min-width: 1024px) and (max-height: 900px)');
/** The layout for a phone: tabs below, and details in a sheet. */
export const usePhone = () => useMedia('(max-width: 767px)');
