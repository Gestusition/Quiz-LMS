'use client';

import { usePending } from '@/lib/router';
import { cn } from '@/lib/utils';

/** A thin line at the top while the next page is on its way. On a fast connection nobody gets to see it. */
export function Progress() {
  const pending = usePending();
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2.5px] origin-left bg-brand',
        pending
          ? 'scale-x-[0.86] opacity-100 transition-transform delay-150 duration-[2400ms] ease-out motion-reduce:transition-none'
          : 'scale-x-0 opacity-0 transition-opacity duration-200'
      )}
    />
  );
}
