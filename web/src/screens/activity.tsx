'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useSearchParams } from '@/lib/router';
import { Link } from '@/lib/router';
import { Pills } from '@/components/app/field';
import { SearchBox } from '@/components/app/filters';
import { Avatar } from '@/components/app/glyphs';
import { GroupHead, Page } from '@/components/app/page';
import { AccountButton } from '@/components/app/shell';
import { Empty, Failed, Loading } from '@/components/app/state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { changesIn, sentence } from '@/lib/changes';
import { clock, daysFromNow, longDay } from '@/lib/time';
import type { ActivityPage } from '@/lib/types';

type Row = ActivityPage['items'][number];
const WHERE: Record<string, (id: number) => string> = {
  person: id => `/people/${id}`,
  'sign-in': id => `/people/${id}`,
  student: id => `/work/${id}`,
  course: id => `/courses/${id}`,
  share: id => `/courses/${id}/questions`,
  work: id => `/work/${id}`,
  question: id => `/questions/${id}`,
  attempt: id => `/attempts/${id}`,
  message: id => `/inbox/${id}`
};
/** What was before and what is now, field by field. */
export function Change({ row }: { row: Pick<Row, 'before' | 'after'> }) {
  const after = (row.after ?? {}) as Record<string, unknown>;
  const look = 'mt-1 text-[13px] text-muted-foreground md:text-xs';
  if (typeof after.address === 'string')
    return (
      <p className={look}>
        {after.tries === 1 ? 'Once' : `${after.tries} times`} from {after.address}
      </p>
    );
  const lines = changesIn(row.before, row.after);
  if (!lines.length) return null;
  return (
    <ul className={look}>
      {lines.slice(0, MOST).map(({ name, values }, index) => (
        <li key={index} className="break-words">
          {values ? (
            <>
              {name}: {values[0]} became <span className="text-foreground">{values[1]}</span>
            </>
          ) : (
            `${name}: changed`
          )}
        </li>
      ))}
      {lines.length > MOST && <li>and {lines.length - MOST} more</li>}
    </ul>
  );
}
const MOST = 6;

const KINDS = [
  { value: 'all', label: 'Changes' },
  { value: 'person', label: 'People' },
  { value: 'course', label: 'Courses' },
  { value: 'work', label: 'Work' },
  { value: 'attempt', label: 'Grades' },
  { value: 'settings', label: 'Settings' },
  { value: 'import', label: 'Tables' },
  { value: 'share', label: 'Shared' },
  { value: 'student', label: 'Student work' },
  { value: 'sign-in', label: 'Failed sign-ins' }
];

export function ActivityLog() {
  const [params, setParams] = useSearchParams();
  const [kind, query, day] = [params.get('kind') ?? 'all', params.get('q') ?? '', params.get('day') ?? ''];
  const set = (key: string, value: string) =>
    setParams(
      old => {
        const next = new URLSearchParams(old);
        if (value && value !== 'all') next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true }
    );
  const path = `/activity?${new URLSearchParams({ ...(kind !== 'all' && { target: kind }), ...(query && { q: query }), ...(day && { on: day }) })}`;
  const { data, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: [path, 'pages'],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api.get<ActivityPage>(pageParam ? `${path}${path.endsWith('?') ? '' : '&'}before=${pageParam}` : path, signal),
    getNextPageParam: page => (page.more ? page.items.at(-1)!.id : undefined)
  });
  const rows = data?.pages.flatMap(page => page.items) ?? [];
  const days = [...new Set(rows.map(row => new Date(row.at).toDateString()))];
  const dayName = (day: string) => {
    const away = daysFromNow(new Date(day));
    return away === 0 ? 'Today' : away === -1 ? 'Yesterday' : longDay(new Date(day));
  };
  return (
    <Page
      title="Activity"
      actions={<AccountButton />}
      toolbar={
        <>
          <Pills label="Kind" value={kind} onChange={next => set('kind', next)} items={KINDS} className="min-w-0" />
          <Input
            type="date"
            aria-label="Only this day"
            value={day}
            onChange={event => set('day', event.target.value)}
            className="ml-auto w-[150px] shrink-0 max-lg:hidden md:h-7 dark:[color-scheme:dark]"
          />
          <span className="hidden w-56 md:flex max-lg:ml-auto">
            <SearchBox filters={{ query, setQuery: text => set('q', text) }} label="Search what happened" />
          </span>
        </>
      }
    >
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading rows={12} />
      ) : !rows.length ? (
        <Empty title="Nothing here">What people change shows up here, with the values before and after.</Empty>
      ) : (
        <div className="pb-8">
          {days.map(day => (
            <section key={day}>
              <GroupHead title={dayName(day)} />
              {rows
                .filter(row => new Date(row.at).toDateString() === day)
                .map(row => {
                  const to = row.targetId ? WHERE[row.target]?.(row.targetId) : undefined;
                  return (
                    <div key={row.id} className="mx-5 flex gap-3 border-b py-2.5 last:border-0 md:py-2">
                      <Avatar name={row.actor ?? '?'} picture={row.picture} className="md:size-5 md:text-[8.5px]" />
                      <div className="min-w-0 flex-1">
                        <p>
                          {row.target !== 'sign-in' && (
                            <b className="font-medium">{`${row.actor ?? 'Somebody who left'} `}</b>
                          )}
                          {to && !row.action.startsWith('deleted') ? (
                            <Link
                              to={to}
                              className="text-soft underline decoration-thumb underline-offset-4 hover:text-foreground hover:underline"
                            >
                              {sentence(row)}
                            </Link>
                          ) : (
                            <span className="text-soft">{sentence(row)}</span>
                          )}
                        </p>
                        <Change row={row} />
                      </div>
                      <time dateTime={row.at} className="text-muted-foreground">
                        {clock(row.at)}
                      </time>
                    </div>
                  );
                })}
            </section>
          ))}
          {hasNextPage && (
            <div className="px-5 pt-3">
              <Button
                variant="ghost"
                className="-ml-4 md:-ml-3.5"
                disabled={isFetchingNextPage}
                onClick={() => fetchNextPage()}
              >
                Show older ones
              </Button>
            </div>
          )}
        </div>
      )}
    </Page>
  );
}
