import { cn } from '@/lib/utils';

/** Done, what comes next, or what is still far away. Something that went wrong is done as well. */
export type Step = 'past' | 'now' | 'next' | 'late' | 'bad';

const DOT: Record<Step, string> = {
  past: 'bg-brand',
  now: 'bg-now shadow-[0_0_0_3px_var(--card),0_0_0_4px_var(--now)]',
  next: 'bg-card shadow-[inset_0_0_0_1.5px_var(--thumb)]',
  late: 'bg-warn',
  bad: 'bg-now'
};
const isOver = (step: Step | undefined) => step !== undefined && step !== 'now' && step !== 'next';

/**
 * A thin line with a dot for each thing, as in a changelog. It is filled as far as things are done, and draws itself
 * once when it comes up.
 */
export function Timeline<T>({
  items,
  keyOf,
  stepOf,
  children,
  className
}: {
  items: T[];
  keyOf: (item: T) => React.Key;
  stepOf: (item: T) => Step;
  children: (item: T) => React.ReactNode;
  className?: string;
}) {
  return (
    <ol className={className}>
      {items.map((item, index) => {
        const step = stepOf(item);
        const last = index === items.length - 1;
        // The line to the next dot is filled when this is done, and the next one is reached.
        const filled = isOver(step) && !last && stepOf(items[index + 1]!) !== 'next';
        return (
          <li key={keyOf(item)} className="relative">
            {!last && (
              <span aria-hidden className="absolute top-[29px] bottom-[-21px] left-[23px] w-px bg-input md:left-[27px]">
                {filled && (
                  <i
                    className="block size-full origin-top animate-line bg-brand motion-reduce:animate-none"
                    style={{ animationDelay: `${120 + index * 130}ms` }}
                  />
                )}
              </span>
            )}
            <i
              aria-hidden
              className={cn(
                'pointer-events-none absolute top-[21px] left-5 z-10 size-[7px] rounded-full md:left-6',
                DOT[step]
              )}
            />
            {children(item)}
          </li>
        );
      })}
    </ol>
  );
}
