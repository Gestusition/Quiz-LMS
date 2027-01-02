import { useId } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { Chosen } from './motion';

/** A label, its control and what is wrong with it. The control gets the ids that belong together. */
export function Field({
  label,
  hint,
  error,
  aside,
  className,
  children
}: {
  label: string;
  hint?: string;
  error?: string;
  aside?: React.ReactNode;
  className?: string;
  children: (props: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => React.ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline">
        <label htmlFor={id} className="text-soft">
          {label}
        </label>
        {aside && <span className="ml-auto">{aside}</span>}
      </div>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && (
        <p
          id={`${id}-note`}
          className={cn('mt-1.5 text-[13px] md:text-xs', error ? 'text-destructive' : 'text-muted-foreground')}
        >
          {note}
        </p>
      )}
    </div>
  );
}

/** On a phone the row of tabs scrolls, and the chosen one should not hide behind the edge. */
const showTab = (tab: HTMLButtonElement | null) => {
  const row = tab?.parentElement;
  if (row && row.scrollWidth > row.clientWidth)
    row.scrollTo({ left: tab!.offsetLeft - row.offsetLeft - (row.clientWidth - tab!.offsetWidth) / 2 });
};

/** Small tabs that choose what a list shows. */
export function Pills<T extends string>({
  value,
  onChange,
  items,
  label,
  className
}: {
  value: T;
  onChange: (value: T) => void;
  items: { value: T; label: React.ReactNode; count?: number }[];
  label: string;
  className?: string;
}) {
  const name = useId();
  return (
    // It can be scrolled on a phone, and the mark has to know how far.
    <motion.div
      layoutScroll
      role="tablist"
      aria-label={label}
      className={cn('flex gap-1 overflow-x-auto [scrollbar-width:none]', className)}
    >
      {items.map(item => (
        <button
          key={item.value}
          ref={item.value === value ? showTab : undefined}
          role="tab"
          aria-selected={item.value === value}
          onClick={() => onChange(item.value)}
          className={cn(
            'relative isolate flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:h-[30px] md:px-3 md:text-[12.5px]',
            item.value !== value && 'text-muted-foreground hover:text-foreground'
          )}
        >
          {item.value === value && <Chosen name={name} className="rounded-full bg-accent" />}
          {item.label}
          {item.count !== undefined && <span className="font-normal text-muted-foreground">{item.count}</span>}
        </button>
      ))}
    </motion.div>
  );
}
