'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Link } from '@/lib/router';
import { CourseIcon, Ring } from '@/components/app/glyphs';
import { GroupHead, Page } from '@/components/app/page';
import { Inline } from '@/components/app/prose';
import { AccountButton } from '@/components/app/shell';
import { Empty, Failed, Loading } from '@/components/app/state';
import { KIND } from '@/components/app/work-row';
import { Button } from '@/components/ui/button';
import { due, longDay } from '@/lib/time';
import type { TeacherToday, Waiting } from '@/lib/types';
import { workState } from './work-edit';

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

export function Today() {
  const { data, error, refetch } = useQuery<TeacherToday>({
    queryKey: ['/my/today'],
    refetchInterval: query => (query.state.data?.running.length ? 15_000 : 60_000)
  });
  const { data: waiting } = useQuery<Waiting>({ queryKey: ['/to-grade'] });
  const total = waiting?.reduce((sum, item) => sum + item.waiting, 0) ?? 0;
  const empty = data && !data.running.length && !data.lectures.length && !data.next.length && !total;
  return (
    <Page
      title="Today"
      note={<span className="hidden md:inline">{longDay(new Date())}</span>}
      actions={<AccountButton />}
    >
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading rows={9} />
      ) : empty ? (
        <Empty
          title="A quiet day"
          action={
            <Button asChild>
              <Link to="/courses">Your courses</Link>
            </Button>
          }
        >
          No lectures, no running quiz, and nothing waits for grades.
        </Empty>
      ) : (
        <div className="pb-8">
          {data.running.map(quiz => {
            const all = quiz.writing + quiz.lost.length + quiz.handedIn + quiz.notStarted || 1;
            return (
              <section
                key={quiz.id}
                className="relative mx-5 mt-4 overflow-hidden rounded-xl bg-card p-4 shadow-panel transition-shadow hover:shadow-[0_0_0_1px_var(--input)] md:p-5"
              >
                <i aria-hidden className="absolute top-0 left-0 h-[2px] w-9 bg-now" />
                <div className="flex items-center gap-3">
                  <Link
                    to={`/work/${quiz.id}/live`}
                    className={`text-[19px] leading-6 tracking-tight ${cover} after:rounded-xl`}
                  >
                    {quiz.title}
                  </Link>
                  <span className="flex h-6 items-center gap-1.5 text-soft">
                    <i className="size-1.5 animate-pulse rounded-full bg-now motion-reduce:animate-none" />
                    Live
                  </span>
                  <span className="ml-auto hidden text-muted-foreground md:block">
                    {quiz.course}
                    {quiz.closesAt && `, closes ${due(quiz.closesAt)}`}
                  </span>
                  <ArrowRight aria-hidden className="size-4 text-faint max-md:ml-auto" />
                </div>
                <p className="mt-1 text-muted-foreground">
                  {quiz.writing} writing, {quiz.handedIn} handed in, {quiz.notStarted} not started
                </p>
                <div aria-hidden className="mt-3.5 flex h-2 gap-[3px]">
                  {[
                    [quiz.handedIn, 'bg-thumb'],
                    [quiz.writing, 'bg-foreground'],
                    [quiz.lost.length, 'bg-now'],
                    [quiz.notStarted, 'bg-accent']
                  ].map(
                    ([count, color]) =>
                      Number(count) > 0 && (
                        <i
                          key={String(color)}
                          className={`rounded-[2px] transition-[flex-grow] duration-500 ease-panel ${color}`}
                          style={{ flexGrow: Number(count) / all }}
                        />
                      )
                  )}
                </div>
                {quiz.lost.length > 0 && (
                  <p className="mt-3 flex items-center gap-2 text-destructive">
                    <Ring state="bad" label="" />
                    {quiz.lost.slice(0, 3).join(', ')}
                    {quiz.lost.length > 3 && ` and ${quiz.lost.length - 3} more`} lost the connection
                  </p>
                )}
              </section>
            );
          })}
          {total > 0 && (
            <>
              <GroupHead title="To grade" count={total} />
              {waiting!.map(item => (
                <WaitingRow key={`${item.workId}-${item.questionId}-${item.attemptId}`} item={item} />
              ))}
            </>
          )}
          {data.lectures.length > 0 && (
            <>
              <GroupHead title="Lectures" count={data.lectures.length} />
              {data.lectures.map(lecture => (
                <div key={lecture.id} className={row}>
                  <CourseIcon course={lecture.course} className="size-[19px] md:size-4" />
                  <div className="min-w-0 flex-1 md:flex md:gap-3">
                    <Link
                      to={lecture.week ? `/weeks/${lecture.week.id}` : `/courses/${lecture.course.id}`}
                      className={`block ${cover}`}
                    >
                      {lecture.course.title}
                    </Link>
                    <span className="block truncate text-[13px] text-muted-foreground md:text-ui">
                      {[lecture.room, lecture.week?.title].filter(Boolean).join(', ')}
                    </span>
                  </div>
                  <span className="relative z-10 flex items-center gap-4 text-muted-foreground">
                    <Link
                      to={`/courses/${lecture.course.id}?tab=attendance`}
                      className="hover:text-foreground hover:underline max-md:hidden"
                    >
                      Attendance
                    </Link>
                    {lecture.startsAt}
                  </span>
                </div>
              ))}
            </>
          )}
          {data.next.length > 0 && (
            <>
              <GroupHead title="Next two weeks" count={data.next.length} />
              {data.next.map(item => {
                const state = workState(item);
                return (
                  <div key={item.id} className={row}>
                    <Ring state={state.ring} label={state.label} />
                    <div className="min-w-0 flex-1 md:flex md:gap-3">
                      <Link to={`/work/${item.id}`} className={`block ${cover}`}>
                        {item.title}
                      </Link>
                      <span className="block truncate text-[13px] text-muted-foreground md:text-ui">
                        {KIND[item.kind].label}
                        {item.publishedAt ? '' : ', still a draft'}
                      </span>
                    </div>
                    <Course course={item} />
                    <span className="shrink-0 text-right whitespace-nowrap text-muted-foreground md:w-[124px]">
                      {item.opensAt && Date.parse(item.opensAt) > Date.now()
                        ? `opens ${due(item.opensAt)}`
                        : due(item.closesAt)}
                    </span>
                  </div>
                );
              })}
            </>
          )}
        </div>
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
