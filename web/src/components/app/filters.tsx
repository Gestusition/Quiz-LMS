import { Check, ListFilter, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from '@/lib/router';
import { Button } from '@/components/ui/button';
import { fold } from '../../../../shared/text';
import { cn } from '@/lib/utils';

export interface FilterGroup<T> {
  key: string;
  label: string;
  /** Every value that a row can have here. Rows with none of them match no choice. */
  of: (row: T) => string | string[];
  items: { value: string; label: string; icon?: React.ReactNode }[];
}

type Choosable = Pick<FilterGroup<never>, 'key' | 'label' | 'items'>;

/** What somebody has chosen. It lives in the address, so that going back and sending a link keep it. */
export function useChoices<G extends Choosable>(groups: G[]) {
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const query = params.get('q') ?? '';
  const chosen = useMemo(
    () => Object.fromEntries(groups.map(({ key }) => [key, params.get(key)?.split('~').filter(Boolean) ?? []])),
    [groups, params]
  );

  const write = useCallback(
    (key: string, value: string) =>
      setParams(
        old => {
          const next = new URLSearchParams(old);
          if (value) next.set(key, value);
          else next.delete(key);
          next.delete('page');
          return next;
        },
        { replace: true }
      ),
    [setParams]
  );
  const toggle = (key: string, value: string) => {
    const now = chosen[key]!;
    write(key, (now.includes(value) ? now.filter(other => other !== value) : [...now, value]).join('~'));
  };
  const clear = () =>
    setParams(
      old => {
        const next = new URLSearchParams(old);
        for (const { key } of groups) next.delete(key);
        next.delete('q');
        next.delete('page');
        return next;
      },
      { replace: true }
    );

  // F opens the filters, as long as nobody is writing.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'f' || event.metaKey || event.ctrlKey || event.altKey) return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('input, textarea, [role="dialog"], [role="menu"]')
      )
        return;
      event.preventDefault();
      setOpen(old => !old);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const active = groups.flatMap(group =>
    chosen[group.key]!.map(value => ({
      key: group.key,
      value,
      label: group.items.find(item => item.value === value)?.label ?? value
    }))
  );
  return { groups, chosen, query, setQuery: (text: string) => write('q', text), toggle, clear, active, open, setOpen };
}

/**
 * Filters a list that is already here. Inside a group one match is enough, and every group has to match.
 * Each number says how many rows a click would show.
 */
export function useFilters<T>(rows: T[] | undefined, groups: FilterGroup<T>[], search: (row: T) => string) {
  const choices = useChoices(groups);
  const { query, chosen } = choices;
  const result = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    const found = (rows ?? []).filter(row => {
      const text = words.length ? fold(search(row)) : '';
      return words.every(word => text.includes(word));
    });
    const fits = (row: T, group: FilterGroup<T>, values: string[]) =>
      !values.length || [group.of(row)].flat().some(value => values.includes(value));
    const counts: Record<string, number> = {};
    for (const group of groups) {
      const others = found.filter(row =>
        groups.every(other => other === group || fits(row, other, chosen[other.key]!))
      );
      for (const { value } of group.items)
        counts[`${group.key}:${value}`] = others.filter(row => [group.of(row)].flat().includes(value)).length;
    }
    const shown = found.filter(row => groups.every(group => fits(row, group, chosen[group.key]!)));
    return { shown, total: shown.length, counts };
  }, [rows, query, groups, chosen, search]);
  return { ...choices, ...result };
}
type Filters = Omit<ReturnType<typeof useChoices>, 'groups'> & {
  groups: Choosable[];
  counts: Record<string, number>;
  total: number;
};

export const SearchBox = ({
  filters,
  label = 'Search'
}: {
  filters: Pick<Filters, 'query' | 'setQuery'>;
  label?: string;
}) => (
  <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-card px-4 text-muted-foreground shadow-[inset_0_0_0_1px_var(--input)] focus-within:shadow-[inset_0_0_0_1.5px_var(--foreground)] md:h-[30px] md:max-w-64 md:bg-muted md:px-3.5 md:shadow-none">
    <Search aria-hidden className="size-4 shrink-0 md:size-3.5" />
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      value={filters.query}
      onChange={event => filters.setQuery(event.target.value)}
      className="w-full min-w-0 bg-transparent text-foreground outline-none placeholder:text-muted-foreground max-md:text-base [&::-webkit-search-cancel-button]:hidden"
    />
  </label>
);

export const FilterButton = ({ filters }: { filters: Filters }) => (
  <Button
    variant={filters.open ? 'secondary' : 'ghost'}
    aria-expanded={filters.open}
    onClick={() => filters.setOpen(!filters.open)}
    title="F"
  >
    <ListFilter className={cn(filters.open && 'animate-pop motion-reduce:animate-none')} />
    Filter
    <AnimatePresence initial={false}>
      {filters.active.length > 0 && (
        <motion.span
          key="count"
          initial={{ scale: 0, width: 0 }}
          animate={{ scale: 1, width: 'auto' }}
          exit={{ scale: 0, width: 0 }}
          transition={{ duration: 0.2 }}
          className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] leading-none text-white md:h-4 md:min-w-4 md:text-[10px] dark:text-background"
        >
          {filters.active.length}
        </motion.span>
      )}
    </AnimatePresence>
  </Button>
);

/** What is filtered right now, each with a cross to take it away. */
export const FilterChips = ({ filters, className }: { filters: Filters; className?: string }) => (
  <div className={cn('flex flex-wrap items-center gap-1.5', filters.active.length > 0 && className)}>
    <AnimatePresence initial={false} mode="popLayout">
      {filters.active.map(({ key, value, label }) => (
        <motion.button
          key={`${key}:${value}`}
          layout
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.85 }}
          transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
          onClick={() => filters.toggle(key, value)}
          aria-label={`Remove the filter ${label}`}
          className="flex h-9 items-center gap-1.5 rounded-full pr-2.5 pl-3.5 text-[14px] text-foreground shadow-[inset_0_0_0_1px_var(--input)] transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:h-[26px] md:pr-2 md:pl-3 md:text-xs"
        >
          {label}
          <X className="size-3.5 md:size-3" />
        </motion.button>
      ))}
    </AnimatePresence>
  </div>
);

export function FilterPanel({ filters }: { filters: Filters }) {
  return (
    <div className="space-y-5">
      {filters.groups
        .filter(group => group.items.length > 1)
        .map(group => (
          <fieldset key={group.key}>
            <legend className="mb-1 text-muted-foreground">{group.label}</legend>
            {group.items.map(item => {
              const on = filters.chosen[group.key]!.includes(item.value);
              const count = filters.counts[`${group.key}:${item.value}`] ?? 0;
              return (
                <label
                  key={item.value}
                  className={cn(
                    'relative -mx-2 flex h-11 cursor-pointer items-center gap-2.5 rounded-md px-2 transition-colors hover:bg-accent/60 has-focus-visible:ring-2 has-focus-visible:ring-ring md:h-[30px]',
                    !count && !on && 'text-muted-foreground'
                  )}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => filters.toggle(group.key, item.value)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className={cn(
                      'grid size-5 shrink-0 place-items-center rounded-sm transition-[background-color,box-shadow] duration-150 md:size-4',
                      on ? 'bg-primary text-primary-foreground' : 'bg-card shadow-[inset_0_0_0_1.5px_var(--faint)]'
                    )}
                  >
                    <Check
                      strokeWidth={3}
                      className={cn(
                        'size-3 transition-transform duration-200 ease-spring',
                        on ? 'scale-100' : 'scale-0'
                      )}
                    />
                  </span>
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                  <span className="ml-auto text-muted-foreground">{count}</span>
                </label>
              );
            })}
          </fieldset>
        ))}
    </div>
  );
}

export const FilterFooter = ({ filters, what }: { filters: Filters; what: string }) => (
  <div className="flex items-center gap-2">
    <span aria-live="polite" className="text-muted-foreground">
      {filters.total} {what}
    </span>
    <Button
      variant="secondary"
      className="ml-auto"
      disabled={!filters.active.length && !filters.query}
      onClick={filters.clear}
    >
      Clear
    </Button>
  </div>
);
