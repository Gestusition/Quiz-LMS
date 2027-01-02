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
import { CourseIcon, Ring } from '@/components/app/glyphs';
import { ClassDots, CrowdDots, PASS, StandingDots } from '@/components/app/home-dots';
import { SWAP } from '@/components/app/motion';
import { GroupHead, Page } from '@/components/app/page';
import { Inline } from '@/components/app/prose';
import { AccountButton } from '@/components/app/shell';
import { Empty, Failed, Loading } from '@/components/app/state';
import { KIND, points } from '@/components/app/work-row';
import { Button } from '@/components/ui/button';
import { ahead, at, nextMoment, startOf } from '@/lib/coming';
import { ago, left, longDay } from '@/lib/time';
import type { TeacherToday, Teaching, Waiting } from '@/lib/types';
import { cn } from '@/lib/utils';

const row =
  'relative mx-2 flex h-[60px] items-center gap-3.5 rounded-md px-3 transition-colors hover:bg-muted md:h-[41px] md:gap-3';
const cover =
  'min-w-0 truncate font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring';

const Course = ({ course }: { course: { course: string; icon: string; color: string } }) => (
  <span className="hidden w-[170px] shrink-0 items-center gap-1.5 text-muted-foreground md:flex">
    <CourseIcon course={course} className="size-3.5" />
    <span className="truncate">{course.course}</span>
  </span>
);

export const gradeLink = (item: Waiting[number]) =>
  item.kind === 'check'
    ? `/attempts/${item.attemptId}`
    : item.kind === 'question'
      ? `/grade/${item.workId}?question=${item.questionId}`
      : `/grade/${item.workId}`;
export const WaitingRow = ({ item }: { item: Waiting[number] }) => (
  <div className={row}>
    <Ring state="sent" label="Waits for points" />
    <div className="min-w-0 flex-1 md:flex md:items-center md:gap-3">
      <Link to={gradeLink(item)} className={`block shrink-0 ${cover}`}>
        {item.title}
      </Link>
      <span className="block truncate text-[13px] text-muted-foreground md:text-ui">
        {item.person ? `${item.person}, check by hand` : item.prompt ? <Inline>{item.prompt}</Inline> : 'Hand-ins'}
      </span>
    </div>
    <Course course={item} />
    <span className="w-16 shrink-0 text-right font-medium">{item.waiting}</span>
  </div>
);

const PARTS = {
  check: () => 'To check by hand',
  question: (count: number) => `${count} ${count === 1 ? 'answer' : 'answers'}`,
  worksheet: (count: number) => `${count} ${count === 1 ? 'hand-in' : 'hand-ins'}`
};

/** The quiz that runs right now, as large as it matters. */
function Live({ data }: { data: TeacherToday }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const quiz = data.running.find(row => row.id === chosen) ?? data.running[0]!;
  const number = (state: string) => quiz.people.filter(person => person.state === state).length;
  const lost = quiz.people.filter(person => person.state === 'lost').map(person => person.name);
  const [writing, done, missing] = [number('writing') + lost.length, number('handed_in'), number('not_started')];
  return (
    <section className="shrink-0 px-5 pt-3 md:px-7 md:pt-7 short:pt-4">
      {data.running.length > 1 && (
        <Pills
          label="Quizzes that run"
          value={String(quiz.id)}
          onChange={id => setChosen(Number(id))}
          items={data.running.map(row => ({ value: String(row.id), label: row.title }))}
          className="-mx-3 mb-3"
        />
      )}
      <div key={quiz.id} className={cn('grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]', SWAP)}>
        <div className="min-w-0">
          <p className="flex items-center gap-2">
            <i className="size-[7px] shrink-0 animate-pulse rounded-full bg-now motion-reduce:animate-none" />
            <span className="truncate">Live, {quiz.course}</span>
          </p>
          <h2 className="mt-1.5 text-[40px] leading-[44px] font-medium tracking-[-0.045em] wrap-break-word md:text-[46px] md:leading-[50px] short:text-[42px] short:leading-[46px]">
            {quiz.title}
          </h2>
          <p className="mt-2.5 text-[15px] leading-[22px] text-soft">
            {writing} {writing === 1 ? 'is' : 'are'} writing, {done} {done === 1 ? 'is' : 'are'} done
            {missing > 0 && `, ${missing} ${missing === 1 ? 'has' : 'have'} not started`}
          </p>
          {lost.length > 0 && (
            <p className="mt-2 text-destructive">
              {lost.slice(0, 3).join(', ')}
              {lost.length > 3 && ` and ${lost.length - 3} more`} lost the connection
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
            <Button size="lg" asChild>
              <Link to={`/work/${quiz.id}/live`}>Watch</Link>
            </Button>
            {quiz.closesAt && (
              <span className="text-muted-foreground">
                <span className="font-medium text-foreground">{left(quiz.closesAt)}</span> left, closes{' '}
                {at(quiz.closesAt)}
              </span>
            )}
          </div>
        </div>
        {quiz.people.length > 60 ? (
          <div className="self-center">
            <CrowdDots handedIn={done} writing={number('writing')} lost={lost.length} notStarted={missing} />
            <p className="mt-3 text-[13px] text-muted-foreground md:text-xs">
              Grey is done, black writes, red lost the connection
            </p>
          </div>
        ) : (
          <ClassDots people={quiz.people} questions={quiz.questions} />
        )}
      </div>
    </section>
  );
}

/** What stands at the top when no quiz runs. */
function firstOf(data: TeacherToday) {
  const [lecture, item] = [ahead(data.lectures)[0], data.next[0]];
  return lecture && (!item || Date.parse(startOf(lecture)) < Date.parse(nextMoment(item)!)) ? { lecture } : { item };
}

const keyOf = (data: TeacherToday) => {
  const { lecture, item } = firstOf(data);
  return lecture ? `lecture-${lecture.id}` : item ? `work-${item.id}` : undefined;
};

/** Without a quiz, the next lecture or the next work takes its place, in front of the drawing of its course. */
function Next({ data, courses }: { data: TeacherToday; courses: Teaching }) {
  const { lecture: first, item } = firstOf(data);
  const course = courses.find(row => row.id === (first?.course.id ?? item?.courseId)) ?? courses[0];
  const moment = first ? startOf(first) : item && nextMoment(item);
  const today = first?.date === data.today;
  return (
    <First
      course={course}
      above={first ? 'Your next lecture' : item ? item.course : undefined}
      title={first ? first.course.title : (item?.title ?? 'A quiet day')}
      text={
        first
          ? [`${first.kind === 'lab' ? 'Lab' : 'Lecture'}, ${at(moment!)}`, first.room, first.week?.title]
              .filter(Boolean)
              .join(', ')
          : item
            ? `${KIND[item.kind].label}, ${nextMoment(item) === item.opensAt ? 'opens' : 'ends'} ${at(moment!)}`
            : 'No lectures, and nothing opens or ends in the next two weeks.'
      }
      action={
        <Button size="lg" asChild>
          <Link
            to={
              first
                ? today
                  ? `/courses/${first.course.id}?tab=attendance`
                  : first.week
                    ? `/weeks/${first.week.id}`
                    : `/courses/${first.course.id}`
                : item
                  ? `/work/${item.id}`
                  : '/courses'
            }
          >
            {first ? (today ? 'Attendance' : 'Open') : item ? 'Open' : 'Your courses'}
          </Link>
        </Button>
      }
    />
  );
}

function NeedsYou({ data, waiting }: { data: TeacherToday; waiting: Waiting }) {
  const total = waiting.reduce((sum, item) => sum + item.waiting, 0) + data.questions.count;
  const asked = data.questions.items;
  return (
    <Part
      framed
      title="Needs you"
      count={total || undefined}
      aside={
        <Link to="/to-grade" className={PART_LINK}>
          To grade
        </Link>
      }
    >
      <PartList label="What needs you">
        {waiting.map(item => (
          <div key={`${item.workId}-${item.questionId}-${item.attemptId}`} className={PART_ROW}>
            <Mark tone="new" />
            <div className="min-w-0 flex-1">
              <Link to={gradeLink(item)} className={PART_TITLE}>
                {item.kind === 'check'
                  ? `${item.person} in ${item.title}`
                  : `${PARTS[item.kind](item.waiting)} in ${item.title}`}
              </Link>
              <span className={cn(PART_TEXT, 'truncate')}>
                {item.kind === 'check' ? PARTS.check() : item.prompt ? <Inline>{item.prompt}</Inline> : item.course}
              </span>
            </div>
            <Button variant="secondary" asChild>
              <Link to={gradeLink(item)} aria-label={`Grade ${item.title}`}>
                {item.kind === 'check' ? 'Check' : 'Grade'}
              </Link>
            </Button>
          </div>
        ))}
        {asked.map(thread => (
          <div key={thread.id} className={PART_ROW}>
            <Mark tone="new" />
            <div className="min-w-0 flex-1">
              <Link to={`/inbox/${thread.id}`} className={PART_TITLE}>
                {thread.title}
              </Link>
              <span className={PART_TEXT}>
                {[thread.person ? `${thread.person} asks` : 'A question', thread.course, ago(thread.lastAt)].join(', ')}
              </span>
            </div>
            <Button variant="secondary" asChild>
              <Link to={`/inbox/${thread.id}`} aria-label={`Answer ${thread.title}`}>
                Answer
              </Link>
            </Button>
          </div>
        ))}
        {data.questions.count > asked.length && (
          <Link to="/inbox" className={cn(PART_ROW, 'font-medium text-soft hover:text-foreground')}>
            {data.questions.count - asked.length} more{' '}
            {data.questions.count - asked.length === 1 ? 'question' : 'questions'}
          </Link>
        )}
        {!total && <Done>Everything is graded and answered.</Done>}
      </PartList>
    </Part>
  );
}

function ComingUp({ data, without }: { data: TeacherToday; /** Stands at the top already. */ without?: string }) {
  const runs = new Set(data.running.map(quiz => quiz.id));
  const entries = [
    ...ahead(data.lectures).map(lecture => ({
      key: `lecture-${lecture.id}`,
      time: Date.parse(startOf(lecture)),
      to: lecture.week ? `/weeks/${lecture.week.id}` : `/courses/${lecture.course.id}`,
      title: lecture.course.title,
      text: [`${lecture.kind === 'lab' ? 'Lab' : 'Lecture'}, ${at(startOf(lecture))}`, lecture.room]
        .filter(Boolean)
        .join(', '),
      aside:
        lecture.date === data.today ? (
          <Button variant="secondary" asChild>
            <Link to={`/courses/${lecture.course.id}?tab=attendance`}>Attendance</Link>
          </Button>
        ) : null
    })),
    ...data.next
      .filter(item => !runs.has(item.id))
      .map(item => {
        const opens = nextMoment(item) === item.opensAt;
        return {
          key: `work-${item.id}`,
          time: Date.parse(nextMoment(item)!),
          to: `/work/${item.id}`,
          title: item.title,
          text: `${item.course}, ${opens ? 'opens' : item.kind === 'quiz' ? 'closes' : 'due'} ${at(nextMoment(item)!)}`,
          aside: !item.publishedAt ? (
            <span className="text-warn">Still a draft</span>
          ) : opens || item.kind === 'reading' ? null : (
            <span className="text-muted-foreground">
              {item.handedIn} of {item.students}
              <span className="max-md:hidden"> handed in</span>
            </span>
          )
        };
      })
  ]
    .filter(entry => entry.key !== without)
    .sort((a, b) => a.time - b.time);
  return (
    <Part
      title="Coming up"
      aside={
        <Link to="/calendar" className={PART_LINK}>
          Calendar
        </Link>
      }
    >
      <PartList open label="Coming up">
        {entries.map((entry, index) => (
          <div key={entry.key} className={PART_ROW}>
            <Mark tone={index ? 'later' : 'now'} />
            <div className="min-w-0 flex-1">
              <Link to={entry.to} className={PART_TITLE}>
                {entry.title}
              </Link>
              <span className={PART_TEXT}>{entry.text}</span>
            </div>
            {entry.aside && <div className="shrink-0">{entry.aside}</div>}
          </div>
        ))}
        {!entries.length && <Done>Nothing in the next two weeks.</Done>}
      </PartList>
    </Part>
  );
}

const Figure = ({ value, text, bad }: { value: string; text: string; bad?: boolean }) => (
  <span className="w-[86px] shrink-0">
    <span className={cn('block text-[22px] leading-[26px] font-medium tracking-[-0.03em]', bad && 'text-destructive')}>
      {value}
    </span>
    <span className="block text-[13px] text-muted-foreground md:text-xs">{text}</span>
  </span>
);

const Courses = ({ courses }: { courses: Teaching }) => (
  <Part title="Your courses" count={<span className="max-md:hidden">Each dot is a student, by average</span>}>
    <PartList open tall label="Your courses">
      {courses.map(course => {
        const grades = course.students.flatMap(student => (student.percent === null ? [] : [student.percent]));
        const low = grades.filter(percent => percent < PASS).length;
        return (
          <div
            key={course.id}
            className="grid gap-x-8 gap-y-3 border-t py-4 short:py-2 md:grid-cols-[210px_minmax(0,1fr)_auto] md:items-center"
          >
            <div className="relative flex min-w-0 items-center gap-3.5">
              <CourseIcon course={course} className="size-[19px] md:size-[17px]" />
              <div className="min-w-0">
                <Link to={`/courses/${course.id}?tab=grades`} className={PART_TITLE}>
                  {course.title}
                </Link>
                <span className={PART_TEXT}>
                  {course.students.length} {course.students.length === 1 ? 'student' : 'students'}
                  {course.weeks > 0 && `, week ${course.week} of ${course.weeks}`}
                </span>
              </div>
            </div>
            {grades.length ? (
              <StandingDots students={course.students} />
            ) : (
              <p className="text-muted-foreground">The first grades show up here.</p>
            )}
            <div className="flex gap-4">
              <Figure
                value={
                  grades.length
                    ? points(Math.round((10 * grades.reduce((a, b) => a + b, 0)) / grades.length) / 10)
                    : '0'
                }
                text="average"
              />
              <Figure
                value={course.held ? `${Math.round((100 * course.there) / course.held)}%` : 'None'}
                text="there"
              />
              <Figure value={String(low)} text={`below ${PASS}`} bad={low > 0} />
            </div>
          </div>
        );
      })}
    </PartList>
  </Part>
);

export function Today() {
  const { data, error, refetch } = useQuery<TeacherToday>({
    queryKey: ['/my/today'],
    refetchInterval: query => (query.state.data?.running.length ? 15_000 : 60_000)
  });
  const { data: waiting } = useQuery<Waiting>({ queryKey: ['/to-grade'] });
  const { data: courses } = useQuery<Teaching>({ queryKey: ['/my/teaching'], staleTime: 60_000 });
  return (
    <Page
      title="Today"
      plain
      note={<span className="hidden md:inline">{longDay(new Date())}</span>}
      actions={<AccountButton />}
    >
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data || !waiting || !courses ? (
        <Loading shape="today" className="p-0" />
      ) : !courses.length && !data.running.length && !data.next.length && !waiting.length ? (
        <Empty
          title="No course yet"
          action={
            <Button asChild>
              <Link to="/courses">Courses</Link>
            </Button>
          }
        >
          Make a course of this term, or ask an admin to add you to one.
        </Empty>
      ) : (
        <Fit>
          {data.running.length ? <Live data={data} /> : <Next data={data} courses={courses} />}
          <div className={cn(FIT_ROW, 'gap-x-10 px-4 md:px-7 lg:min-h-[150px] lg:grid-cols-2')}>
            <NeedsYou data={data} waiting={waiting} />
            <div className="max-md:px-1 lg:flex lg:min-h-0 lg:flex-col">
              <ComingUp data={data} without={data.running.length ? undefined : keyOf(data)} />
            </div>
          </div>
          {courses.length > 0 && (
            <div className={cn(FIT_ROW, 'px-5 md:px-7', courses.length > 1 ? 'lg:min-h-[196px]' : 'lg:min-h-[122px]')}>
              <Courses courses={courses} />
            </div>
          )}
        </Fit>
      )}
    </Page>
  );
}

export function ToGrade() {
  const { data, error, refetch } = useQuery<Waiting>({ queryKey: ['/to-grade'] });
  return (
    <Page title="To grade" actions={<AccountButton />}>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading />
      ) : !data.length ? (
        <Empty title="Everything is graded">Essays and hand-ins show up here as soon as students hand them in.</Empty>
      ) : (
        <div className="pt-1 pb-8">
          {[...new Set(data.map(item => item.courseId))].map(id => {
            const items = data.filter(item => item.courseId === id);
            return (
              <section key={id}>
                <GroupHead title={items[0]!.course} count={items.reduce((sum, item) => sum + item.waiting, 0)} />
                {items.map(item => (
                  <WaitingRow key={`${item.workId}-${item.questionId}-${item.attemptId}`} item={item} />
                ))}
              </section>
            );
          })}
        </div>
      )}
    </Page>
  );
}
