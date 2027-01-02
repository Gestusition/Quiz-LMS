import { useSyncExternalStore } from 'react';

/** Apple keyboards have a key of their own for what Ctrl does elsewhere. An iPad or iPhone can have one as well. */
export const isApple = (platform: string) => /mac|iphone|ipad|ipod/i.test(platform);
const platform = () =>
  (navigator as { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || '';

const never = () => () => undefined;
/** The name of the key that goes with a shortcut: the sign on a Mac, and Ctrl everywhere else. Both of them work. */
export const useMod = () =>
  useSyncExternalStore(
    never,
    () => (isApple(platform()) ? '⌘' : 'Ctrl'),
    () => 'Ctrl'
  );
