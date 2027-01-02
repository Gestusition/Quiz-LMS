'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CornerDownLeft, Presentation } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from '@/lib/router';
import { DotArt } from '@/components/app/dot-art';
import { Pills } from '@/components/app/field';
import { CourseIcon, Ring } from '@/components/app/glyphs';
import { Facts, GroupHead, Page, usePanelOpen } from '@/components/app/page';
import { AccountButton } from '@/components/app/shell';
import { Empty, Failed, Loading } from '@/components/app/state';
import { KIND, points, RING, STATE, useStart } from '@/components/app/work-row';
import { Button } from '@/components/ui/button';
import { usePhone } from '@/hooks/use-media';
import { bucket, due, left, longDay, moment, type Bucket } from '@/lib/time';
import type { MyWork as Data, WorkItem } from '@/lib/types';
import { cn } from '@/lib/utils';

type View = 'todo' | 'sent' | 'graded';
const VIEW_OF: Record<WorkItem['state'], View> = {
  soon: 'todo',
  todo: 'todo',
  started: 'todo',
  handed_in: 'sent',
  graded: 'graded',
  done: 'graded',
  missed: 'graded',
  returned: 'todo'
};
const GROUPS: { key: Bucket; title: string }[] = [
  { key: 'late', title: 'Late' },
  { key: 'today', title: 'Today' },
  { key: 'week', title: 'This week' },
  { key: 'next', title: 'Next week' },
  { key: 'later', title: 'Later' },
  { key: 'open', title: 'Any time' }
];
/** A quiz that can be started today stands above everything else. */
const isNow = (item: WorkItem) =>
  item.kind === 'quiz' && (item.state === 'started' || (item.canStart && bucket(item.closesAt) === 'today'));

function Row({
  item,
  course,
  selected,
  onSelect,
  panel
}: {
  item: WorkItem;
  course?: Data['courses'][number];
  selected: boolean;
  onSelect: () => void;
  panel: boolean;
}) {
  const start = useStart();
  const note =
    item.state === 'started' && item.answered !== null
      ? `${item.answered} answered`
      : item.state === 'handed_in'
        ? 'you will see the result here'
        : item.given !== null
          ? `${points(item.given)} of ${points(item.points)}`
          : '';
  return (
    <div
      className={cn(
        'relative mx-2 flex h-[60px] items-center gap-3.5 rounded-md px-3 transition-colors md:h-[41px] md:gap-3',
        selected ? 'bg-accent/70' : 'hover:bg-muted'
      )}
    >
      <Ring state={RING[item.state]} label={STATE[item.state]} />
      <div className="min-w-0 md:flex md:flex-1 md:items-center md:gap-3">
        {/* The link covers the row. With the details beside it, the first click only selects. */}
        <Link
          to={`/work/${item.id}`}
          onClick={event => {
            if (panel && !selected && !event.metaKey && !event.ctrlKey) {
              event.preventDefault();
              onSelect();
            }
          }}
          className="block truncate font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {item.title}
        </Link>
        <span className="hidden truncate text-muted-foreground md:block">{note}</span>
        {course && (
          <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground md:hidden">
            <CourseIcon course={course} className="size-3" />
            {course.title}
          </span>
        )}
        {!panel && item.canStart && isNow(item) && (
          <Button
            className="relative z-10 max-md:hidden md:h-6"
            disabled={start.isPending}
            onClick={() => start.mutate(item.id)}
          >
            {item.state === 'started' ? 'Go on' : 'Start'}
          </Button>
        )}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-4 text-muted-foreground">
        {course && (
          <span className="hidden w-[150px] items-center gap-1.5 lg:flex">
            <CourseIcon course={course} className="size-3.5" />
            <span className="truncate">{course.title}</span>
          </span>
        )}
        <span className="hidden w-[66px] xl:block">{KIND[item.kind].label}</span>
        <span
          className={cn(
            'text-right text-[14px] whitespace-nowrap md:w-[108px] md:text-ui',
            isNow(item) && 'font-medium text-foreground',
            item.late && 'text-destructive'
          )}
        >
          {item.state === 'soon' && item.opensAt ? `from ${due(item.opensAt)}` : due(item.closesAt)}
        </span>
      </div>
    </div>
  );
}

function Details({ item, course }: { item: WorkItem; course?: Data['courses'][number] }) {
  return (
    <>
      <h3 className="text-[15px] leading-5 font-semibold tracking-tight">{item.title}</h3>
      <div className="mt-3">
        <Facts
          items={[
            [
              'Status',
              <>
                <Ring state={RING[item.state]} />
                {STATE[item.state]}
              </>
            ],
            course && [
              'Course',
              <>
                <CourseIcon course={course} />
                <span className="truncate">{course.title}</span>
              </>
            ],
            item.opensAt && item.state === 'soon' ? ['Opens', moment(item.opensAt)] : null,
            item.closesAt ? [item.kind === 'quiz' ? 'Open until' : 'Due', moment(item.closesAt)] : null,
            item.closesAt && Date.parse(item.closesAt) > Date.now() ? ['Left', left(item.closesAt)] : null,
            item.kind === 'quiz' && ['Time', item.minutes ? `${item.minutes} minutes` : 'No limit'],
            item.kind === 'quiz' && [
              'Tries',
              item.tries === null ? 'No limit' : item.triesUsed ? `${item.triesUsed} of ${item.tries} used` : item.tries
            ],
            item.points > 0 && [
              'Points',
              item.given === null ? points(item.points) : `${points(item.given)} of ${points(item.points)}`
            ],
            item.changedNote !== null && [
              'Set by',
              item.changedNote ? `your teacher: ${item.changedNote}` : 'your teacher'
            ]
          ]}
        />
      </div>
    </>
  );
}

export function MyWork() {
  const { data, error, refetch } = useQuery<Data>({ queryKey: ['/my/work'] });
  const [view, setView] = useState<View>('todo');
  const [chosen, setChosen] = useState<number | null>(null);
  const phone = usePhone();
  const beside = usePanelOpen();
  const navigate = useNavigate();
  const start = useStart();

  const lists = useMemo(() => {
    const items = data?.items ?? [];
    const shown = items.filter(item => VIEW_OF[item.state] === view);
    const now = view === 'todo' ? shown.filter(isNow) : [];
    const rest = shown.filter(item => !now.includes(item));
    return { count: (key: View) => items.filter(item => VIEW_OF[item.state] === key).length, now, rest };
  }, [data, view]);
  const order = useMemo(
    () =>
      view === 'todo'
        ? [...lists.now, ...GROUPS.flatMap(({ key }) => lists.rest.filter(item => bucket(item.closesAt) === key))]
        : [...lists.rest].reverse(),
    [lists, view]
  );
  const selected = phone ? undefined : (order.find(item => item.id === chosen) ?? order[0]);
  const courseOf = (item: WorkItem) => data?.courses.find(course => course.id === item.courseId);

  // Up, down and Enter walk through the list, as in a mail program.
  useEffect(() => {
    if (phone) return;
    const onKey = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('input, textarea, [role="menu"], [role="dialog"]')
      )
        return;
      const by =
        event.key === 'ArrowDown' || event.key === 'j' ? 1 : event.key === 'ArrowUp' || event.key === 'k' ? -1 : 0;
      const next = by && order[order.findIndex(item => item.id === selected?.id) + by];
      if (next) {
        event.preventDefault();
        setChosen(next.id);
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [order, selected, phone]);

  const row = (item: WorkItem) => (
    <Row
      key={item.id}
      item={item}
      course={courseOf(item)}
      selected={beside && selected?.id === item.id}
      onSelect={() => setChosen(item.id)}
      panel={beside}
    />
  );
  const hero = phone && view === 'todo' ? lists.now[0] : undefined;
  return (
    <Page
      title="My work"
      actions={<AccountButton />}
      toolbar={
        <>
          <Pills
            label="Which work"
            value={view}
            onChange={setView}
            items={[
              { value: 'todo', label: 'To do', count: data && lists.count('todo') },
              { value: 'sent', label: 'Handed in', count: data && lists.count('sent') },
              { value: 'graded', label: 'Done', count: data && lists.count('graded') }
            ]}
          />
          <span className="ml-auto hidden text-muted-foreground md:block">{longDay(new Date())}</span>
        </>
      }
      panel={
        selected && !phone
          ? {
              title: 'Details',
              content: <Details item={selected} course={courseOf(selected)} />,
              footer: selected.canStart ? (
                <Button disabled={start.isPending} onClick={() => start.mutate(selected.id)}>
                  {selected.state === 'started' ? 'Go on' : 'Start'}
                  <CornerDownLeft className="opacity-60" />
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => navigate(`/work/${selected.id}`)}>
                  Open
                  <ArrowRight className="opacity-60" />
                </Button>
              )
            }
          : undefined
      }
    >
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading rows={10} />
      ) : (
        <div className="pb-6">
          {hero && (
            <section className="relative mx-5 mt-1 mb-3 h-[212px] overflow-hidden rounded-xl bg-card shadow-panel">
              <DotArt
                art={courseOf(hero)?.art ?? 'roots'}
                tone={courseOf(hero)?.tone}
                color={courseOf(hero)?.color}
                fit="all"
                className="absolute inset-x-0 top-1 h-[186px]"
              />
              {/* Frosted glass, which begins softly, so that the drawing goes on behind the words. */}
              <div
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-[104px] bg-card/75 [mask-image:linear-gradient(transparent,#000_34%)] backdrop-blur-[10px]"
              />
              <div className="absolute inset-x-0 bottom-0 flex h-[76px] items-center gap-3 pr-3.5 pl-4">
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[19px] leading-6 font-medium tracking-tight">{hero.title}</h2>
                  <p className="truncate text-[14px] text-soft">
                    {hero.closesAt ? `Open until ${due(hero.closesAt)}` : courseOf(hero)?.title}
                  </p>
                </div>
                <Button size="lg" disabled={start.isPending} onClick={() => start.mutate(hero.id)}>
                  {hero.state === 'started' ? 'Go on' : 'Start'}
                </Button>
              </div>
            </section>
          )}
          {view === 'todo' ? (
            <>
              {lists.now.length > (hero ? 1 : 0) && (
                <>
                  <GroupHead title="Open now" count={lists.now.length} now />
                  {lists.now.slice(hero ? 1 : 0).map(row)}
                </>
              )}
              {GROUPS.map(({ key, title }) => {
                const items = lists.rest.filter(item => bucket(item.closesAt) === key);
                const lectures = key === 'today' ? data.lectures : [];
                if (!items.length && !lectures.length) return null;
                return (
                  <section key={key}>
                    <GroupHead title={title} count={items.length + lectures.length} />
                    {items.map(row)}
                    {lectures.map(lecture => (
                      <div
                        key={lecture.id}
                        className="relative mx-2 flex h-[60px] items-center gap-3.5 rounded-md px-3 hover:bg-muted md:h-[41px] md:gap-3"
                      >
                        <Presentation aria-hidden className="size-[19px] shrink-0 text-faint md:size-[15px]" />
                        <Link
                          to={lecture.week ? `/weeks/${lecture.week.id}` : `/courses/${lecture.course.id}`}
                          className="min-w-0 truncate font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
                        >
                          {lecture.week?.title ?? (lecture.kind === 'lab' ? 'Lab' : 'Lecture')}
                        </Link>
                        <div className="ml-auto flex shrink-0 items-center gap-4 text-muted-foreground">
                          <span className="hidden w-[150px] items-center gap-1.5 lg:flex">
                            <CourseIcon course={lecture.course} className="size-3.5" />
                            <span className="truncate">{lecture.course.title}</span>
                          </span>
                          <span className="hidden w-[66px] truncate md:block">{lecture.room}</span>
                          <span className="text-right text-[14px] md:w-[108px] md:text-ui">{lecture.startsAt}</span>
                        </div>
                      </div>
                    ))}
                  </section>
                );
              })}
              {!lists.now.length && !lists.rest.length && !data.lectures.length && (
                <Empty title="Nothing to do">
                  {data.courses.length
                    ? 'New work shows up here as soon as a teacher publishes it.'
                    : 'You are in no course of this term yet. Your teacher or the school adds you.'}
                </Empty>
              )}
            </>
          ) : lists.rest.length ? (
            <div className="pt-2">{[...lists.rest].reverse().map(row)}</div>
          ) : (
            <Empty title={view === 'sent' ? 'Nothing waits for a result' : 'Nothing is graded yet'} />
          )}
        </div>
      )}
    </Page>
  );
}
