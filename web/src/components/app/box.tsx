import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/** A white field with a thin edge, in which things stand that belong together. */
export const Box = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <section className={cn('overflow-hidden rounded-xl bg-card shadow-[0_0_0_1px_var(--border)]', className)}>
    {children}
  </section>
);
export const BoxHead = ({ title, aside }: { title: string; aside?: React.ReactNode }) => (
  <h2 className="flex min-h-11 items-center gap-3 border-b px-4 font-medium">
    {title}
    <span className="ml-auto font-normal text-muted-foreground">{aside}</span>
  </h2>
);

/**
 * A first page fits into the window of a computer. Its parts give up height before the page has to scroll, and what does
 * not fit into a part scrolls inside it. On a phone everything goes down the page.
 */
export const Fit = ({ children }: { children: React.ReactNode }) => (
  <div className="above-bar min-h-0 flex-1 animate-swap overflow-y-auto motion-reduce:animate-none [scrollbar-color:var(--thumb)_transparent] [scrollbar-width:thin]">
    <div className="flex flex-col gap-5 pb-10 lg:h-full lg:min-h-[588px] lg:gap-3 lg:pb-3">{children}</div>
  </div>
);
/** Parts side by side in such a page. */
export const FIT_ROW = 'grid gap-y-5 lg:min-h-0 lg:grid-rows-[minmax(0,1fr)]';

export const PART_HEAD = 'text-[17px] leading-5 font-medium tracking-[-0.01em] md:text-[15px]';
/**
 * A part of a first page. Only what waits for somebody, or happens right now, gets a frame. Everything else stands open
 * on the page, so that the eye goes to the work first.
 */
export const Part = ({
  title,
  count,
  aside,
  framed,
  className,
  children
}: {
  title: React.ReactNode;
  count?: React.ReactNode;
  aside?: React.ReactNode;
  framed?: boolean;
  className?: string;
  children: React.ReactNode;
}) => (
  <section
    className={cn(
      'min-w-0 pt-3.5 lg:flex lg:min-h-0 lg:flex-col',
      framed && 'rounded-[14px] bg-card px-4 pb-1 shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(0_0_0/0.03)] md:px-5',
      className
    )}
  >
    <div className="flex min-h-8 shrink-0 items-start gap-2 pb-2.5">
      {typeof title === 'string' ? <h2 className={PART_HEAD}>{title}</h2> : title}
      {count !== undefined && <span className="leading-5 text-muted-foreground">{count}</span>}
      {aside && <div className="ml-auto leading-5 text-muted-foreground">{aside}</div>}
    </div>
    {children}
  </section>
);
/** One line in such a part. */
export const PART_ROW =
  'relative flex min-h-[60px] items-center gap-3.5 border-t py-2 max-md:[&_[data-slot=button]]:relative max-md:[&_[data-slot=button]]:z-[1] md:min-h-[54px]';
/** A word at the edge. A finger may miss it by a little. */
export const PART_LINK =
  'relative max-md:after:absolute max-md:after:-inset-3 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring';
/** The name of a line. On a phone the whole line belongs to it, so what stands around it has to be `relative`. */
export const PART_TITLE =
  'block truncate max-md:whitespace-normal max-md:after:absolute max-md:after:inset-0 rounded-sm font-medium outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring';
export const PART_TEXT = 'block text-[13px] leading-[18px] text-muted-foreground md:truncate md:text-xs md:leading-4';

const TONE = {
  now: 'bg-now',
  new: 'bg-brand',
  look: 'bg-warn',
  later: 'shadow-[inset_0_0_0_1.5px_var(--thumb)]'
};
/** How pressing a line is. The words next to it say the same. */
export const Mark = ({ tone }: { tone: keyof typeof TONE }) => (
  <i aria-hidden className={cn('size-[7px] shrink-0 rounded-full', TONE[tone])} />
);
/** Everything is done. */
export const Done = ({ children }: { children: React.ReactNode }) => (
  <p className="flex min-h-[60px] items-center border-t py-2 text-muted-foreground md:min-h-[54px]">{children}</p>
);

/**
 * The lines of a part. When there are many, the part keeps its height and they scroll inside it. The last one then fades
 * out, so that everybody sees that it goes on.
 */
export function PartList({
  children,
  label,
  open,
  tall
}: {
  children: React.ReactNode;
  label: string;
  /** Without a frame around it. */
  open?: boolean;
  /** Room for six lines in place of four. */
  tall?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  // Without a link in it, the list itself has to take the keys, or nobody could scroll it without a mouse.
  const [keys, setKeys] = useState(false);
  const look = () => {
    const list = box.current;
    if (!list) return;
    setMore(list.scrollHeight - list.scrollTop - list.clientHeight > 6);
    setKeys(list.scrollHeight > list.clientHeight && !list.querySelector('a, button'));
  };
  // Lines come and go while the page is open, and the width of the page changes how tall they are.
  useLayoutEffect(() => {
    const list = box.current;
    if (!list) return;
    const observer = new ResizeObserver(look);
    observer.observe(list);
    for (const line of list.children) observer.observe(line);
    look();
    return () => observer.disconnect();
  }, [children]);
  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      tabIndex={keys ? 0 : undefined}
      onScroll={look}
      className={cn(
        'animate-swap overflow-y-auto outline-none motion-reduce:animate-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-0 [scrollbar-color:var(--thumb)_transparent] [scrollbar-width:thin]',
        open ? '-mr-3 pr-3' : '-mx-4 px-4 md:-mx-5 md:px-5',
        tall ? 'max-h-[430px] md:max-h-[358px]' : 'max-h-[330px] md:max-h-[250px]',
        more && '[mask-image:linear-gradient(#000_calc(100%-44px),transparent)]'
      )}
    >
      {children}
    </div>
  );
}
