'use client';

import { useQuery } from '@tanstack/react-query';
import { Link } from '@/lib/router';
import { Box } from '@/components/app/box';
import { DotArt } from '@/components/app/dot-art';
import { CourseIcon } from '@/components/app/glyphs';
import { Page } from '@/components/app/page';
import { AccountButton } from '@/components/app/shell';
import { Failed, Loading } from '@/components/app/state';
import { Timeline, type Step } from '@/components/app/timeline';
import { KIND, points, useStart } from '@/components/app/work-row';
import { Button } from '@/components/ui/button';
import { usePhone } from '@/hooks/use-media';
import { ago, bucket, due, longDay } from '@/lib/time';
import type { StudentHome as Data, WorkItem } from '@/lib/types';
import { cn } from '@/lib/utils';

/** In the middle of a sentence a day is written small: "opens tomorrow 14:00". */
const at = (value: string) =>
  due(value)
    .replace(/^T(omorrow)/, 't$1')
    .replace(/^Y(esterday)/, 'y$1');

interface Entry {
  key: string;
  to: string;
  title: string;
  text: string;
  time: number;
  step?: Step;
}
/** Lectures of the next days and work with a date, in one line of time. */
function comingUp({ open, lectures }: Data, without?: WorkItem): Entry[] {
  const now = Date.now();
  const work = open.flatMap((item): Entry[] => {
    const time = item.state === 'soon' ? item.opensAt : item.closesAt;
    if (!time || item.id === without?.id) return [];
    const past = Date.parse(time) < now;
    const kind = KIND[item.kind].label;
    return [
      {
        key: `work-${item.id}`,
        to: `/work/${item.id}`,
        title: item.title,
        text:
          item.state === 'soon'
            ? `${kind}, opens ${at(time)}`
            : `${kind}, ${past ? 'was due' : item.kind === 'quiz' ? 'open until' : 'due'} ${at(time)}`,
        time: Date.parse(time),
        step: past ? 'bad' : undefined
      }
    ];
  });
  const meets = lectures.flatMap((lecture): Entry[] => {
    if (Date.parse(`${lecture.date}T${lecture.endsAt}`) < now) return [];
    const start = `${lecture.date}T${lecture.startsAt}`;
    return [
      {
        key: `lecture-${lecture.id}`,
        to: lecture.week ? `/weeks/${lecture.week.id}` : `/courses/${lecture.course.id}`,
        title: lecture.course.title,
        text: [`${lecture.kind === 'lab' ? 'Lab' : 'Lecture'}, ${at(start)}`, lecture.room].filter(Boolean).join(', '),
        time: Date.parse(start)
      }
    ];
  });
  return [...work, ...meets].sort((a, b) => a.time - b.time).slice(0, 5);
}

/** What a student should open first: a quiz that runs or ends today, or else what is due next. */
function firstOf(open: WorkItem[]) {
  const ready = open.filter(item => item.state !== 'soon');
  return (
    ready.find(item => item.kind === 'quiz' && item.state === 'started') ??
    ready.find(item => item.canStart && bucket(item.closesAt) === 'today') ??
    ready.find(item => item.closesAt && Date.parse(item.closesAt) > Date.now())
  );
}

function First({ data, item }: { data: Data; item?: WorkItem }) {
  const phone = usePhone();
  const start = useStart();
  const course = data.courses.find(course => course.id === item?.courseId) ?? data.courses[0];
  const text = !data.courses.length
    ? 'You are in no course of this term yet. Your teacher or the school adds you.'
    : !item
      ? 'Nothing with a date waits for you.'
      : [
          course!.title,
          item.state === 'started' && item.answered !== null && `${item.answered} answered`,
          item.closesAt && `${item.kind === 'quiz' ? 'open until' : 'due'} ${at(item.closesAt)}`
        ]
          .filter(Boolean)
          .join(', ');
  return (
    <section className="relative h-[212px] overflow-hidden rounded-xl bg-card shadow-[0_0_0_1px_var(--border)] md:h-[232px]">
      <DotArt
        art={course?.art ?? 'sphere'}
        tone={course?.tone}
        color={course?.color}
        fit={phone ? 'all' : 'window'}
        rest={20}
        className="absolute inset-x-0 top-1 h-[186px] md:top-0 md:h-full md:[mask-image:linear-gradient(90deg,transparent_24%,#000_62%)]"
      />
      {/* Frosted glass, which begins softly, so that the drawing goes on behind the words. */}
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-[104px] bg-card/75 [mask-image:linear-gradient(transparent,#000_34%)] backdrop-blur-[10px]"
      />
      <div className="absolute inset-x-0 bottom-0 flex h-[76px] items-center gap-3 pr-3.5 pl-4 md:h-[84px] md:pr-5 md:pl-6">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[19px] leading-6 font-medium tracking-tight md:text-[24px] md:leading-8 md:tracking-[-0.025em]">
            {item ? item.title : data.courses.length ? 'You are done' : 'Welcome'}
          </h2>
          <p className="truncate text-[14px] text-soft md:text-ui">{text}</p>
        </div>
        {item?.canStart ? (
          <Button size="lg" disabled={start.isPending} onClick={() => start.mutate(item.id)}>
            {item.state === 'started' ? 'Go on' : 'Start'}
          </Button>
        ) : (
          <Button size="lg" asChild>
            <Link to={item ? `/work/${item.id}` : '/courses'}>{item ? 'Open' : 'Your courses'}</Link>
          </Button>
        )}
      </div>
    </section>
  );
}

const Part = ({
  title,
  to,
  more,
  empty,
  children
}: {
  title: string;
  to: string;
  more: string;
  /** Stands there when there is nothing else. */
  empty: string | false;
  children: React.ReactNode;
}) => (
  <Box className="flex flex-col">
    <header className="flex h-12 shrink-0 items-center border-b px-5">
      <h2 className="font-medium">{title}</h2>
      <Link
        to={to}
        className="ml-auto rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        {more}
      </Link>
    </header>
    {empty ? <p className="m-auto max-w-[38ch] px-5 py-9 text-center text-muted-foreground">{empty}</p> : children}
  </Box>
);
const row =
  'flex min-h-[58px] items-center gap-3.5 px-5 py-2.5 outline-none hover:bg-muted focus-visible:bg-muted md:gap-3';
const small = 'block truncate text-[13px] text-muted-foreground md:text-xs';

export function StudentHome() {
  const { data, error, refetch } = useQuery<Data>({
    queryKey: ['/my/home'],
    refetchOnMount: 'always',
    refetchInterval: 60_000
  });
  const first = data && firstOf(data.open);
  const next = data ? comingUp(data, first) : [];
  return (
    <Page
      title="Home"
      note={<span className="hidden md:inline">{longDay(new Date())}</span>}
      actions={<AccountButton />}
    >
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading shape="home" />
      ) : (
        <div className="grid gap-4 px-5 pt-1 pb-8 md:pt-5 lg:grid-cols-2">
          <div className="lg:col-span-2">
            <First data={data} item={first} />
          </div>
          <Part
            title="Coming up"
            to="/calendar"
            more="Calendar"
            empty={!next.length && 'No lectures and nothing due in the next days.'}
          >
            <Timeline
              className="py-2"
              items={next}
              keyOf={entry => entry.key}
              stepOf={entry => entry.step ?? (entry === next.find(one => one.step === undefined) ? 'now' : 'next')}
            >
              {entry => (
                <Link
                  to={entry.to}
                  className="block min-h-[62px] py-3 pr-5 pl-12 outline-none hover:bg-muted focus-visible:bg-muted md:pl-[52px]"
                >
                  <span className="block truncate font-medium">{entry.title}</span>
                  <span className={small}>{entry.text}</span>
                </Link>
              )}
            </Timeline>
          </Part>
          <Part
            title="New results"
            to="/work"
            more="All work"
            empty={!data.results.length && 'Your first result shows up here.'}
          >
            <ul className="py-2">
              {data.results.map(item => {
                const course = data.courses.find(course => course.id === item.courseId);
                return (
                  <li key={item.id}>
                    <Link to={`/work/${item.id}`} className={row}>
                      {course && <CourseIcon course={course} className="size-[19px] md:size-4" />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{item.title}</span>
                        <span className={small}>{[course?.title, ago(item.resultAt!)].filter(Boolean).join(', ')}</span>
                      </span>
                      <span className="shrink-0">
                        <b className="font-medium">{points(item.given!)}</b>
                        <span className="text-muted-foreground"> / {points(item.points)}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Part>
          <Part
            title="Courses"
            to="/grades"
            more="Grades"
            empty={!data.courses.length && 'You are in no course of this term.'}
          >
            <ul className="py-2">
              {data.courses.map(course => (
                <li key={course.id}>
                  <Link to={`/courses/${course.id}`} className={row}>
                    <CourseIcon course={course} className="size-[19px] md:size-4" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{course.title}</span>
                      <span className={small}>
                        {course.held ? `There in ${course.there} of ${course.held} lectures` : 'No lists yet'}
                      </span>
                    </span>
                    {course.percent === null ? (
                      <span className="text-muted-foreground">No grade yet</span>
                    ) : (
                      <span className="shrink-0">
                        <b className="font-medium">{points(course.percent)}</b>
                        <span className="text-muted-foreground">% {course.letter}</span>
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </Part>
          <Part
            title="Messages"
            to="/inbox"
            more={data.messages.unread ? `${data.messages.unread} new` : 'Inbox'}
            empty={!data.messages.items.length && 'News and answers from your teachers show up here.'}
          >
            <ul className="py-2">
              {data.messages.items.map(thread => (
                <li key={thread.id}>
                  <Link to={`/inbox/${thread.id}`} className={row}>
                    <i
                      aria-hidden
                      className={cn(
                        'mx-1.5 size-[7px] shrink-0 rounded-full md:mx-[4.5px]',
                        thread.unread && 'bg-brand'
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate', thread.unread ? 'font-medium' : 'text-soft')}>
                        {thread.unread && <span className="sr-only">New: </span>}
                        {thread.title}
                      </span>
                      <span className={small}>{[thread.lastAuthor, thread.course].filter(Boolean).join(', ')}</span>
                    </span>
                    <span className="shrink-0 text-muted-foreground">{ago(thread.lastAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Part>
        </div>
      )}
    </Page>
  );
}
