'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { EyeOff, Undo2 } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useState } from 'react';
import { Link } from '@/lib/router';
import { toast } from 'sonner';
import {
  Done,
  Fit,
  FIT_ROW,
  Mark,
  Part,
  PART_HEAD,
  PartList,
  PART_LINK,
  PART_ROW,
  PART_TEXT,
  PART_TITLE
} from '@/components/app/box';
import { CodesDialog } from '@/components/app/codes';
import { CrowdDots, DayDots, Line, type DayOfDots } from '@/components/app/home-dots';
import { Pills } from '@/components/app/field';
import { CourseIcon } from '@/components/app/glyphs';
import { Chosen, Goes } from '@/components/app/motion';
import { Page } from '@/components/app/page';
import { AccountButton } from '@/components/app/shell';
import { Failed, Loading } from '@/components/app/state';
import { Button } from '@/components/ui/button';
import { usePhone } from '@/hooks/use-media';
import { api, messageOf, refresh } from '@/lib/api';
import { ago, due, readDay, shortDay, weekday } from '@/lib/time';
import type { ActivityPage, Overview, SignInCodes } from '@/lib/types';
import { cn } from '@/lib/utils';
import { sentence } from './activity';

const fail = (error: unknown) => {
  toast.error(messageOf(error));
};
type School = Overview['school'];
type Day = School['days'][number];
type Period = '7' | '30' | 'term';
type Figure = 'handed' | 'here' | 'there' | 'waiting';

const shown = (value: number) => value.toLocaleString('en-GB');
const add = (days: Day[], key: 'handed' | 'here' | 'there' | 'away' | 'waiting') =>
  days.reduce((sum, day) => sum + day[key], 0);
const share = (days: Day[]) => {
  const [there, away] = [add(days, 'there'), add(days, 'away')];
  return there + away ? Math.round((100 * there) / (there + away)) : null;
};

/** The four figures of the school, each with its own drawing. Choosing a figure changes the drawing below. */
function Figures({ school, period }: { school: School; period: Period }) {
  const [figure, setFigure] = useState<Figure>('handed');
  const phone = usePhone();
  const now = school.days.findIndex(day => day.day === school.today);
  const first = school.days.findIndex(day => day.day === school.from);
  const long = period === 'term' ? now - first + 1 : Number(period);
  const mine = school.days.slice(Math.max(0, now - long + 1), now + 1);
  const before = period === 'term' ? [] : school.days.slice(Math.max(0, now - 2 * long + 1), now - long + 1);
  const than = phone ? 'before' : `the ${long} days before`;

  const change = (value: number, old: number) => {
    if (!old) return period === 'term' ? `since ${shortDay(readDay(school.from))}` : `in ${long} days`;
    const percent = Math.round((100 * (value - old)) / old);
    return percent ? `${Math.abs(percent)}% ${percent > 0 ? 'more' : 'less'} than ${than}` : `as much as ${than}`;
  };
  const [there, thereBefore] = [share(mine), share(before)];
  const figures: { key: Figure; title: string; value: string; text: string }[] = [
    {
      key: 'handed',
      title: 'Handed in',
      value: shown(add(mine, 'handed')),
      text: change(add(mine, 'handed'), add(before, 'handed'))
    },
    {
      key: 'here',
      title: 'People here',
      value: shown(add(mine, 'here')),
      text: `of ${shown(school.people)}${school.never ? `, ${shown(school.never)} never yet` : ''}`
    },
    {
      key: 'there',
      title: 'There in lectures',
      value: there === null ? 'None' : `${there}%`,
      text:
        there === null
          ? 'No lists in this time'
          : thereBefore === null
            ? change(0, 0)
            : there === thereBefore
              ? `as many as ${than}`
              : `${Math.abs(there - thereBefore)} ${Math.abs(there - thereBefore) === 1 ? 'point' : 'points'} ${there > thereBefore ? 'more' : 'less'} than ${than}`
    },
    {
      key: 'waiting',
      title: 'Waits for grades',
      value: shown(school.waiting),
      text: school.waitingLong
        ? `${shown(school.waitingLong)} ${phone ? 'for over a week' : 'of them for more than a week'}`
        : school.waiting
          ? 'None for more than a week'
          : 'Everything is graded'
    }
  ];

  // A phone shows the time that was asked for, and a few days of what comes. A wide screen has room for the term.
  const from = phone ? (period === 'term' ? first : Math.max(0, now - Math.max(long, 14) + 1)) : first;
  const visible = phone && period !== 'term' ? school.days.slice(from, now + 4) : school.days.slice(from);
  const week = school.days[Math.max(0, now - 7)]!.day;
  const start = mine[0]?.day ?? school.today;
  const days: DayOfDots[] = visible.map(day => ({
    day: day.day,
    on: figure === 'waiting' || (day.day >= start && day.day <= school.today),
    value: figure === 'waiting' && day.day < week ? 0 : day[figure],
    bad: figure === 'there' ? day.away : figure === 'waiting' && day.day < week ? day.waiting : 0,
    soon: figure === 'handed' ? day.soon : 0
  }));
  const unit: Record<Figure, [string, string]> = {
    handed: ['piece of work', 'pieces of work'],
    here: ['person', 'people'],
    there: ['student', 'students'],
    waiting: ['piece of work', 'pieces of work']
  };
  const note: Partial<Record<Figure, string>> = {
    here: 'The day on which each person was last here.',
    waiting: 'The day on which it was handed in. Red waits for more than a week.'
  };
  const line = (title: string, value: number | string) => (
    <p key={title} className="flex gap-5 text-muted-foreground">
      <span className="truncate">{title}</span>
      <span className="ml-auto">{value}</span>
    </p>
  );
  const about = (key: string) => {
    const day = school.days.find(row => row.day === key)!;
    const date = readDay(day.day);
    const future = day.day > school.today;
    const main = figure === 'handed' && future ? day.soon : day[figure];
    return (
      <>
        <p className="flex gap-5 pb-0.5 font-medium">
          {weekday(date)} {shortDay(date)}
          <span className="ml-auto">{shown(main)}</span>
        </p>
        {figure === 'handed' && (
          <>
            {day.most.map((item, index) => (
              <div key={index}>{line(item.title, shown(item.count))}</div>
            ))}
            {future && day.soon > 0 && <p className="text-muted-foreground">still to come</p>}
            {day.day === school.today && day.soon > 0 && line('Still to come', shown(day.soon))}
            {!main && !day.soon && <p className="text-muted-foreground">Nothing</p>}
          </>
        )}
        {figure === 'here' && (
          <p className="text-muted-foreground">
            {main
              ? `${main === 1 ? 'was' : 'were'} last here on this day`
              : 'Everybody has been here since, or not yet'}
          </p>
        )}
        {figure === 'there' &&
          (day.there + day.away ? (
            <>
              {line('There', shown(day.there))}
              {line('Absent', shown(day.away))}
            </>
          ) : (
            <p className="text-muted-foreground">No lecture with a list</p>
          ))}
        {figure === 'waiting' && <p className="text-muted-foreground">{main ? 'without points' : 'Nothing waits'}</p>}
      </>
    );
  };
  return (
    <div className="lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
      <div
        role="tablist"
        aria-label="Figures of the school"
        className="grid grid-cols-2 gap-x-5 gap-y-1 px-5 md:grid-cols-[1.2fr_1fr_1fr_1fr] md:gap-7 md:px-7"
      >
        {figures.map(({ key, title, value, text }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={figure === key}
            onClick={() => setFigure(key)}
            className={cn(
              'group relative isolate min-w-0 rounded-sm pt-3 pb-2 text-left short:pb-0 outline-none focus-visible:ring-2 focus-visible:ring-ring',
              figure !== key && 'text-soft'
            )}
          >
            {figure === key ? (
              <Chosen name="figure" className="bottom-auto h-[2px] rounded-full bg-foreground max-md:hidden" />
            ) : (
              <i
                aria-hidden
                className="absolute inset-x-0 top-0 h-[2px] rounded-full transition-colors group-hover:bg-thumb max-md:hidden"
              />
            )}
            <span
              className={cn(
                'block truncate font-medium transition-colors',
                figure === key ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground'
              )}
            >
              {figure === key && (
                <i aria-hidden className="mr-1.5 inline-block size-[7px] rounded-full bg-brand md:hidden" />
              )}
              {title}
            </span>
            <span className="block text-[32px] leading-10 font-medium tracking-[-0.045em] md:text-[38px] md:leading-[46px] short:text-[32px] short:leading-[38px]">
              {value}
            </span>
            <span className="block truncate text-[13px] text-muted-foreground md:text-xs">{text}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
        <DayDots
          key={`${figure}-${phone ? period : ''}`}
          days={days}
          today={school.today}
          unit={unit[figure]}
          note={note[figure]}
          about={about}
          label={`${figures.find(row => row.key === figure)!.title}, day by day`}
        />
      </div>
    </div>
  );
}

function NeedsYou({ data }: { data: Overview }) {
  const [codes, setCodes] = useState<SignInCodes | null>(null);
  const [hidden, setHidden] = useState(false);
  const code = useMutation({
    mutationFn: (id: number) => api.post<SignInCodes>('/people/codes', { ids: [id], days: 1 }),
    onSuccess: made => {
      setCodes(made);
      void refresh('/overview', '/inbox', '/people');
    },
    onError: fail
  });
  const ignore = useMutation({
    mutationFn: (body: { key: string; ignore: boolean }) => api.post('/overview/ignore', body),
    onSuccess: () => refresh('/overview'),
    onError: fail
  });
  const count = data.help.length + data.findings.length;
  const finding = (row: Overview['findings'][number], out: boolean) => (
    <Goes key={row.key}>
      <div className={cn(PART_ROW, 'group', out && 'opacity-60')}>
        <Mark tone={row.level === 'wrong' ? 'now' : 'look'} />
        <div className="min-w-0 flex-1">
          <Link to={row.to} className={cn(PART_TITLE, 'max-md:whitespace-normal')}>
            {row.title}
          </Link>
          <span className={PART_TEXT}>{row.detail}</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="-mr-2 shrink-0 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
          title={out ? 'Show it again' : 'This is fine, hide it'}
          aria-label={out ? `Show again: ${row.title}` : `Hide: ${row.title}`}
          onClick={() => ignore.mutate({ key: row.key, ignore: !out })}
        >
          {out ? <Undo2 /> : <EyeOff />}
        </Button>
        <Button variant="secondary" className="max-md:hidden" asChild>
          <Link to={row.to} aria-label={`Look at it: ${row.title}`}>
            Look at it
          </Link>
        </Button>
      </div>
    </Goes>
  );
  return (
    <Part
      framed
      title="Needs you"
      count={count || undefined}
      aside={
        data.ignored.length > 0 && (
          <button type="button" className={PART_LINK} onClick={() => setHidden(!hidden)}>
            {hidden ? 'Hide' : 'Show'} {data.ignored.length} hidden
          </button>
        )
      }
    >
      <PartList label="What needs you">
        {/* People who wait for help come first, whatever else is wrong. */}
        <AnimatePresence initial={false}>
          {data.help.map(row => (
            <Goes key={`help-${row.id}`}>
              <div className={PART_ROW}>
                <Mark tone="now" />
                <div className="min-w-0 flex-1">
                  <Link to={`/inbox/${row.id}`} className={PART_TITLE}>
                    {row.name} cannot sign in
                  </Link>
                  <span className={PART_TEXT}>
                    {[row.number, row.year && `${row.year}${row.section}`, ago(row.lastAt)].filter(Boolean).join(', ')}
                  </span>
                </div>
                <Button variant="secondary" disabled={code.isPending} onClick={() => code.mutate(row.personId!)}>
                  Make a code
                </Button>
              </div>
            </Goes>
          ))}
          {data.findings.map(row => finding(row, false))}
          {!count && <Done>Everything is in order.</Done>}
          {hidden && data.ignored.map(row => finding(row, true))}
        </AnimatePresence>
      </PartList>
      {codes && <CodesDialog made={codes} onClose={() => setCodes(null)} />}
    </Part>
  );
}

function RightNow({ data }: { data: Overview }) {
  const { running, runningAll, next } = data;
  return (
    <Part
      framed
      title="Right now"
      count={runningAll ? `${runningAll} ${runningAll === 1 ? 'quiz' : 'quizzes'}` : undefined}
    >
      <PartList label="Quizzes that run">
        {running.map(quiz => (
          <div key={quiz.id} className="border-t pt-3 pb-4 md:pb-3.5">
            <div className="mb-2.5 flex items-baseline gap-3">
              <div className="min-w-0 flex-1 md:flex md:items-baseline md:gap-2">
                <Link to={`/work/${quiz.id}/live`} className={cn(PART_TITLE, 'md:shrink-0')}>
                  {quiz.title}
                </Link>
                <span className={cn(PART_TEXT, 'truncate')}>
                  {quiz.course}
                  {quiz.closesAt && `, closes ${due(quiz.closesAt)}`}
                </span>
              </div>
              <span className="shrink-0 text-muted-foreground">
                {quiz.writing} writing
                {quiz.lost > 0 && <span className="text-destructive">, {quiz.lost} lost</span>}
              </span>
            </div>
            <CrowdDots {...quiz} />
          </div>
        ))}
        {running.length === 1 && next && (
          <p className={cn(PART_ROW, 'md:min-h-[46px]')}>
            <Mark tone="later" />
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              Next is{' '}
              <Link to={`/work/${next.id}`} className="font-medium text-foreground underline-offset-4 hover:underline">
                {next.title}
              </Link>
            </span>
            <span className="shrink-0 text-muted-foreground">{due(next.opensAt)}</span>
          </p>
        )}
        {runningAll > running.length && <Done>And {runningAll - running.length} more</Done>}
        {!runningAll && (
          <Done>
            {next ? (
              <span>
                No quiz runs. The next one is{' '}
                <Link
                  to={`/work/${next.id}`}
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  {next.title}
                </Link>{' '}
                in {next.course}, which opens {due(next.opensAt).replace(/^Tomorrow/, 'tomorrow')}.
              </span>
            ) : (
              'No quiz runs, and none is planned.'
            )}
          </Done>
        )}
      </PartList>
    </Part>
  );
}

const Courses = ({ school }: { school: School }) => (
  <Part
    title="Courses"
    count={school.allCourses}
    aside={
      school.allCourses > school.courses.length ? (
        <Link to="/courses" className={PART_LINK}>
          All courses
        </Link>
      ) : (
        'Last 30 days'
      )
    }
  >
    <PartList open tall label="Courses">
      {school.courses.map(course => {
        const marks = course.there + course.away;
        return (
          <Link
            key={course.id}
            to={`/courses/${course.id}`}
            className={cn(PART_ROW, 'group outline-none focus-visible:ring-2 focus-visible:ring-ring')}
          >
            <CourseIcon course={course} className="size-[19px] md:size-[17px]" />
            <span className="min-w-0 flex-1 md:w-[240px] md:flex-none">
              <span className="block truncate font-medium underline-offset-4 group-hover:underline">
                {course.title}
              </span>
              <span className={PART_TEXT}>
                {course.teachers ?? 'No teacher'}, {course.students} {course.students === 1 ? 'student' : 'students'}
              </span>
            </span>
            <span className="min-w-0 flex-1 overflow-hidden max-md:hidden">
              <Line values={course.line} />
            </span>
            <span className="w-[120px] shrink-0 text-muted-foreground max-md:hidden">
              {marks ? (
                <>
                  <b className="font-medium text-foreground">{Math.round((100 * course.there) / marks)}%</b> there
                </>
              ) : (
                'No lists'
              )}
            </span>
            <span className="shrink-0 text-right text-muted-foreground md:w-[110px]">
              {course.waiting ? (
                <>
                  <b className="font-medium text-foreground">{course.waiting}</b> to grade
                </>
              ) : (
                'All graded'
              )}
            </span>
          </Link>
        );
      })}
      {!school.courses.length && <Done>No course in this term yet.</Done>}
    </PartList>
  </Part>
);

/** What people did, and the tables that were read in, in one place. */
function Lately({ imports }: { imports: Overview['imports'] }) {
  const [view, setView] = useState<'lately' | 'read'>('lately');
  const { data } = useQuery<ActivityPage>({ queryKey: ['/activity?'] });
  const line = cn(PART_ROW, 'md:min-h-[42px]');
  return (
    <Part
      title={
        <div role="tablist" aria-label="What happened" className="flex gap-4">
          {(
            [
              ['lately', 'Lately'],
              ['read', 'Read in']
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={cn(
                PART_HEAD,
                'rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
                view !== key && 'text-muted-foreground hover:text-foreground'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      }
      aside={
        <Link to={view === 'read' ? '/import' : '/activity'} className={PART_LINK}>
          {view === 'read' ? 'Read in a table' : 'Everything'}
        </Link>
      }
    >
      <PartList key={view} open label={view === 'read' ? 'Tables that were read in' : 'What happened lately'}>
        {view === 'lately' &&
          data?.items.slice(0, 20).map(row => (
            <p key={row.id} className={line}>
              <span className="min-w-0 flex-1 text-muted-foreground md:truncate">
                <span className="text-foreground">{row.actor ?? 'Somebody who left'}</span> {sentence(row)}
              </span>
              <span className="shrink-0 text-muted-foreground">{ago(row.at)}</span>
            </p>
          ))}
        {view === 'lately' && data && !data.items.length && <Done>Nothing has happened yet.</Done>}
        {view === 'read' &&
          imports.map(row => (
            <p key={row.id} className={line}>
              <span className="min-w-0 flex-1 truncate">
                {row.fileName || 'Pasted table'}{' '}
                <span className="text-muted-foreground">
                  {[
                    row.added && `${row.added} new`,
                    row.changed && `${row.changed} changed`,
                    row.left && `${row.left} left out`
                  ]
                    .filter(Boolean)
                    .join(', ') || 'nothing new'}
                </span>
              </span>
              <span className="shrink-0 text-muted-foreground">{ago(row.createdAt)}</span>
            </p>
          ))}
        {view === 'read' && !imports.length && <Done>People, classes and courses can come from a table.</Done>}
      </PartList>
    </Part>
  );
}

export function OverviewPage() {
  const { data, error, refetch } = useQuery<Overview>({ queryKey: ['/overview'], refetchInterval: 30_000 });
  const [period, setPeriod] = useState<Period>('30');
  const periods = (
    <Pills
      label="How far to look back"
      value={period}
      onChange={setPeriod}
      items={[
        { value: '7', label: '7 days' },
        { value: '30', label: '30 days' },
        { value: 'term', label: data && !data.term ? 'All' : 'Term' }
      ]}
    />
  );
  return (
    <Page
      title="Overview"
      plain
      note={<span className="max-md:hidden">{data?.term?.name}</span>}
      actions={
        <>
          <div className="max-md:hidden">{periods}</div>
          <AccountButton />
        </>
      }
    >
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading shape="overview" className="p-0" />
      ) : (
        <Fit>
          <div className="lg:flex lg:max-h-[372px] lg:min-h-[252px] lg:flex-[1_2_372px] lg:flex-col">
            <div className="px-3 pb-1 md:hidden">{periods}</div>
            <Figures school={data.school} period={period} />
          </div>
          {/* On a phone the work comes before the figures. */}
          <div
            className={cn(
              FIT_ROW,
              'gap-x-4 px-4 max-md:order-first max-md:pt-1.5 md:px-7 lg:min-h-[160px] lg:grid-cols-[1.35fr_1fr]'
            )}
          >
            <NeedsYou data={data} />
            <RightNow data={data} />
          </div>
          <div className={cn(FIT_ROW, 'gap-x-10 px-5 md:px-7 lg:min-h-[140px] lg:grid-cols-[1.9fr_1fr]')}>
            <Courses school={data.school} />
            <Lately imports={data.imports} />
          </div>
        </Fit>
      )}
    </Page>
  );
}
