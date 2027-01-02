'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from '@/lib/router';
import {
  Done,
  Fit,
  FIT_ROW,
  Mark,
  Part,
  PartList,
  PART_LINK,
  PART_ROW,
  PART_TEXT,
  PART_TITLE
} from '@/components/app/box';
import { Pills } from '@/components/app/field';
import { First } from '@/components/app/first';
import { CourseIcon } from '@/components/app/glyphs';
import { WeekDots } from '@/components/app/home-dots';
import { Page } from '@/components/app/page';
import { AccountButton } from '@/components/app/shell';
import { Failed, Loading } from '@/components/app/state';
import { KIND, points, useStart } from '@/components/app/work-row';
import { Button } from '@/components/ui/button';
import { useShort } from '@/hooks/use-media';
import { ahead, at, nextMoment, startOf } from '@/lib/coming';
import { addDays, ago, bucket, clock, longDay, readDay, shortDay, weekday, writeDay } from '@/lib/time';
import type { StudentHome as Data, WorkItem } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Every quiz of today that somebody can still write, in the order in which they end or open. */
const quizzesToday = (open: WorkItem[]) =>
  open
    .filter(
      item =>
        item.kind === 'quiz' &&
        (item.state === 'started' ||
          (item.canStart && bucket(item.closesAt) === 'today') ||
          (item.state === 'soon' && bucket(item.opensAt) === 'today'))
    )
    .sort((a, b) => Date.parse(nextMoment(a) ?? '') - Date.parse(nextMoment(b) ?? '') || a.id - b.id);

/** What a student should open first: a quiz that runs or ends today, or else what is due next. */
function firstOf(open: WorkItem[]) {
  const ready = open.filter(item => item.state !== 'soon');
  return (
    ready.find(item => item.kind === 'quiz' && item.state === 'started') ??
    ready.find(item => item.canStart && bucket(item.closesAt) === 'today') ??
    ready.find(item => item.closesAt && Date.parse(item.closesAt) > Date.now()) ??
    // Late work, and work without an end, still has to be done.
    ready[0]
  );
}

function Top({
  data,
  item,
  today,
  onChoose
}: {
  data: Data;
  item?: WorkItem;
  today: WorkItem[];
  onChoose: (id: number) => void;
}) {
  const start = useStart();
  const course = data.courses.find(course => course.id === item?.courseId) ?? data.courses[0];
  if (!item)
    return (
      <First
        course={course}
        above={data.courses.length ? 'Nothing waits for you' : undefined}
        title={data.courses.length ? 'You are done' : 'Welcome'}
        text={
          data.courses.length
            ? 'New work shows up here as soon as a teacher gives some out.'
            : 'You are in no course of this term yet. Your teacher or the school adds you.'
        }
        action={
          <Button size="lg" asChild>
            <Link to="/courses">Your courses</Link>
          </Button>
        }
      />
    );
  // The last moment at which there is still time for all of it.
  const full =
    item.canStart && item.state === 'todo' && item.minutes && item.closesAt
      ? new Date(Date.parse(item.closesAt) - item.minutes * 60_000)
      : null;
  const several = today.length > 1;
  return (
    <First
      course={course}
      tabs={
        several && (
          <Pills
            label="Quizzes of today"
            value={String(item.id)}
            onChange={id => onChoose(Number(id))}
            items={today.map(quiz => ({
              value: String(quiz.id),
              label: (
                <>
                  {quiz.title}
                  {quiz.state === 'soon' && (
                    <span className="font-normal text-muted-foreground">{clock(quiz.opensAt!)}</span>
                  )}
                </>
              )
            }))}
            className="-mx-3"
          />
        )
      }
      title={item.title}
      text={[
        several && course?.title,
        !several && KIND[item.kind].label,
        item.kind === 'quiz' && item.minutes && `${item.minutes} minutes`,
        item.state === 'started' && item.answered !== null && `${item.answered} answered`,
        item.state === 'soon'
          ? `opens ${at(item.opensAt!)}`
          : item.closesAt
            ? `${Date.parse(item.closesAt) < Date.now() ? 'was due' : item.kind === 'quiz' ? 'open until' : 'due'} ${at(item.closesAt)}`
            : 'any time'
      ]
        .filter(Boolean)
        .join(', ')}
      action={
        item.canStart ? (
          <Button size="lg" disabled={start.isPending} onClick={() => start.mutate(item.id)}>
            {item.state === 'started' ? 'Go on' : 'Start'}
          </Button>
        ) : (
          <Button size="lg" asChild>
            <Link to={`/work/${item.id}`}>Open</Link>
          </Button>
        )
      }
      aside={full && full.getTime() > Date.now() && `Start before ${at(full.toISOString())} to have the full time`}
    />
  );
}

interface Entry {
  key: string;
  to: string;
  title: string;
  text: string;
  time: number;
  late?: boolean;
}
/** Seven days from today, with the lectures and the work of each. What is late stands under today. */
function daysOf({ open, lectures, today }: Data, first?: WorkItem) {
  const now = Date.now();
  const entries = new Map<string, Entry[]>();
  const put = (day: string, entry: Entry) => entries.set(day, [...(entries.get(day) ?? []), entry]);
  for (const lecture of ahead(lectures))
    put(lecture.date, {
      key: `lecture-${lecture.id}`,
      to: lecture.week ? `/weeks/${lecture.week.id}` : `/courses/${lecture.course.id}`,
      title: lecture.course.title,
      text: [`${lecture.kind === 'lab' ? 'Lab' : 'Lecture'} ${lecture.startsAt}`, lecture.room]
        .filter(Boolean)
        .join(', '),
      time: Date.parse(startOf(lecture))
    });
  for (const item of open) {
    const moment = nextMoment(item);
    if (!moment || item.id === first?.id) continue;
    const late = Date.parse(moment) < now;
    put(late ? today : writeDay(new Date(moment)), {
      key: `work-${item.id}`,
      to: `/work/${item.id}`,
      title: item.title,
      text: late
        ? `Was due ${at(moment)}`
        : `${moment === item.opensAt ? 'Opens' : item.kind === 'quiz' ? 'Closes' : 'Due'} ${clock(moment)}`,
      time: Date.parse(moment),
      late
    });
  }
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(readDay(today), index);
    return {
      date,
      name: index === 0 ? 'Today' : index === 1 ? 'Tomorrow' : weekday(date),
      entries: (entries.get(writeDay(date)) ?? []).sort((a, b) => a.time - b.time)
    };
  });
}

/** On a phone the week goes down the page, and only its next days are there. */
const PHONE_DAYS = 3;
/** The week lies on the line on which the drawing stands. */
function Week({ data, first }: { data: Data; first?: WorkItem }) {
  const days = daysOf(data, first);
  const most = useShort() ? 2 : 3;
  const near = new Set(
    [0, ...days.flatMap((day, index) => (day.entries.length ? [index] : []))].slice(0, PHONE_DAYS + 1)
  );
  const last = Math.max(...near);
  return (
    <section aria-label="The next seven days" className="px-5 md:px-7">
      <ol className="max-md:mt-2 md:grid md:grid-cols-7 md:gap-5 md:border-t md:border-input">
        {days.map(({ date, name, entries }, index) => (
          <li
            key={name}
            className={cn(
              'relative min-w-0 max-md:border-l max-md:border-input max-md:pb-5 max-md:pl-6 md:pt-5',
              !near.has(index) && 'max-md:hidden',
              index === last && 'max-md:border-transparent max-md:pb-0'
            )}
          >
            <i
              aria-hidden
              className={cn(
                'absolute size-[9px] rounded-full max-md:top-[5px] max-md:-left-[5px] md:-top-[5px] md:left-0',
                index === 0
                  ? 'bg-now shadow-[0_0_0_3px_var(--background),0_0_0_4.5px_var(--now)] md:shadow-[0_0_0_3px_var(--card),0_0_0_4.5px_var(--now)]'
                  : entries.length
                    ? 'bg-brand'
                    : 'bg-card shadow-[inset_0_0_0_1.5px_var(--thumb)]'
              )}
            />
            <h3 className="font-medium whitespace-nowrap">
              {name} {index > 1 && <span className="font-normal text-muted-foreground">{shortDay(date)}</span>}
            </h3>
            {entries.slice(0, most).map(entry => (
              <div key={entry.key} className="relative mt-2.5">
                <Link to={entry.to} className={cn(PART_TITLE, 'line-clamp-2 whitespace-normal short:line-clamp-1')}>
                  {entry.title}
                </Link>
                <span className={cn(PART_TEXT, entry.late && 'text-destructive')}>{entry.text}</span>
              </div>
            ))}
            {entries.length > most && (
              <Link to="/calendar" className={cn(PART_LINK, 'mt-2.5 inline-block')}>
                {entries.length - most} more
              </Link>
            )}
            {!entries.length && index === 0 && <p className="mt-2.5 text-muted-foreground">Nothing else</p>}
          </li>
        ))}
      </ol>
      <Link to="/calendar" className={cn(PART_LINK, 'mt-4 ml-6 inline-block md:hidden')}>
        The whole week
      </Link>
    </section>
  );
}

const Courses = ({ courses }: { courses: Data['courses'] }) => (
  <Part
    title="Your courses"
    aside={
      <Link to="/grades" className={PART_LINK}>
        Grades
      </Link>
    }
  >
    <PartList open tall label="Your courses">
      {courses.map(course => {
        return (
          <Link
            key={course.id}
            to={`/courses/${course.id}`}
            className={cn(PART_ROW, 'group outline-none focus-visible:ring-2 focus-visible:ring-ring')}
          >
            <CourseIcon course={course} className="size-[19px] md:size-[17px]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium underline-offset-4 group-hover:underline">
                {course.title}
              </span>
              <span className={PART_TEXT}>
                {course.weeks ? `Week ${course.week} of ${course.weeks}` : 'No weeks yet'}
                {course.held > 0 && `, there in ${course.there} of ${course.held}`}
              </span>
            </span>
            <WeekDots now={course.week} all={course.weeks} className="max-w-[45%] shrink-0 max-md:hidden" />
            <span className="shrink-0 text-right text-muted-foreground md:w-[78px]">
              {course.percent === null ? (
                'No grade'
              ) : (
                <>
                  <b className="text-[17px] font-medium text-foreground md:text-[15px]">{points(course.percent)}</b>{' '}
                  {course.letter}
                </>
              )}
            </span>
          </Link>
        );
      })}
    </PartList>
  </Part>
);

const Results = ({ data }: { data: Data }) => (
  <Part
    title="New results"
    aside={
      <Link to="/work" className={PART_LINK}>
        All work
      </Link>
    }
  >
    <PartList open label="New results">
      {data.results.map(item => (
        <Link
          key={item.id}
          to={`/work/${item.id}`}
          className={cn(PART_ROW, 'group outline-none focus-visible:ring-2 focus-visible:ring-ring')}
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium underline-offset-4 group-hover:underline">{item.title}</span>
            <span className={PART_TEXT}>
              {[data.courses.find(course => course.id === item.courseId)?.title, ago(item.resultAt!)]
                .filter(Boolean)
                .join(', ')}
            </span>
          </span>
          <span className="shrink-0 text-muted-foreground">
            <b className="font-medium text-foreground">{points(item.given!)}</b> / {points(item.points)}
          </span>
        </Link>
      ))}
      {!data.results.length && <Done>Your first result shows up here.</Done>}
    </PartList>
  </Part>
);

const Messages = ({ messages }: { messages: Data['messages'] }) => (
  <Part
    title="Messages"
    count={messages.unread ? `${messages.unread} new` : undefined}
    aside={
      <Link to="/inbox" className={PART_LINK}>
        Inbox
      </Link>
    }
  >
    <PartList open label="Messages">
      {messages.items.map(thread => (
        <Link
          key={thread.id}
          to={`/inbox/${thread.id}`}
          className={cn(PART_ROW, 'group outline-none focus-visible:ring-2 focus-visible:ring-ring')}
        >
          <Mark tone={thread.unread ? 'new' : 'later'} />
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                'block truncate underline-offset-4 group-hover:underline',
                thread.unread ? 'font-medium' : 'text-soft'
              )}
            >
              {thread.unread && <span className="sr-only">New: </span>}
              {thread.title}
            </span>
            <span className={PART_TEXT}>{[thread.lastAuthor, thread.course].filter(Boolean).join(', ')}</span>
          </span>
          <span className="shrink-0 text-muted-foreground">{ago(thread.lastAt)}</span>
        </Link>
      ))}
      {!messages.items.length && <Done>News and answers from your teachers show up here.</Done>}
    </PartList>
  </Part>
);

export function StudentHome() {
  const { data, error, refetch } = useQuery<Data>({
    queryKey: ['/my/home'],
    refetchOnMount: 'always',
    refetchInterval: 60_000
  });
  const [chosen, setChosen] = useState<number | null>(null);
  const today = data ? quizzesToday(data.open) : [];
  const first = today.find(item => item.id === chosen) ?? (data && firstOf(data.open));
  return (
    <Page
      title="Home"
      plain
      note={<span className="hidden md:inline">{longDay(new Date())}</span>}
      actions={<AccountButton />}
    >
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading shape="home" className="p-0" />
      ) : (
        <Fit>
          <div className="shrink-0">
            <Top data={data} item={first} today={today} onChoose={setChosen} />
            {data.courses.length > 0 && <Week data={data} first={first} />}
          </div>
          <div
            className={cn(
              FIT_ROW,
              'gap-x-10 px-5 md:px-7 lg:min-h-[170px]',
              data.courses.length ? 'lg:grid-cols-[1.35fr_1fr_1fr]' : 'lg:grid-cols-2'
            )}
          >
            {data.courses.length > 0 && <Courses courses={data.courses} />}
            <Results data={data} />
            <Messages messages={data.messages} />
          </div>
        </Fit>
      )}
    </Page>
  );
}
