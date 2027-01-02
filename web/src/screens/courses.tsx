'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronDown, Library, Plus, Star } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from '@/lib/router';
import { CourseArt, CourseCard, CourseTile } from '@/components/app/course-card';
import { Pills } from '@/components/app/field';
import { Avatar, CourseIcon, Ring } from '@/components/app/glyphs';
import { Page } from '@/components/app/page';
import { AccountButton, weekState } from '@/components/app/shell';
import { Prose } from '@/components/app/prose';
import { Timeline, type Step } from '@/components/app/timeline';
import { Empty, Failed, Loading } from '@/components/app/state';
import { KIND, points, RING, STATE } from '@/components/app/work-row';
import { Button } from '@/components/ui/button';
import { api, client, refresh } from '@/lib/api';
import { whenOf, type When } from '@/lib/terms';
import { due, fullDay, readDay, shortDay, span, writeDay } from '@/lib/time';
import type { Course, CourseList, SharedWithMe, WorkItem } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useUser } from '@/lib/session';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { CourseMessages } from './inbox';
import {
  AttendanceTab,
  CourseSettings,
  GradebookTab,
  NewCourse,
  NewWeek,
  TeachPeople,
  TeachWork
} from './course-teach';

/** A school with hundreds of courses reads them faster as rows. */
const MANY = 24;

export function Courses() {
  const { data, error, refetch } = useQuery<CourseList>({ queryKey: ['/courses'] });
  const user = useUser();
  const [making, setMaking] = useState(false);
  const { data: shared = [] } = useQuery<SharedWithMe>({ queryKey: ['/my/shares'], enabled: user.role === 'teacher' });
  const [params, setParams] = useSearchParams();
  const today = writeDay(new Date());
  const of = (when: When) => data?.filter(course => whenOf(course, today) === when) ?? [];
  const asked = params.get('view');
  const view: When = asked === 'earlier' || asked === 'next' ? asked : 'now';
  const shown = of(view);
  const terms = [...new Map(shown.map(course => [course.termId, course])).values()];
  return (
    <Page
      title="Courses"
      actions={
        <>
          {user.role === 'teacher' && shared.length > 0 && (
            <Button variant="ghost" asChild>
              <Link to="/shared">
                Shared with you<span className="text-muted-foreground">{shared.length}</span>
              </Link>
            </Button>
          )}
          {user.role !== 'student' && (
            <Button variant="secondary" onClick={() => setMaking(true)}>
              <Plus />
              Course
            </Button>
          )}
          <AccountButton />
        </>
      }
      toolbar={
        <Pills
          label="Which courses"
          value={view}
          onChange={next => setParams(next === 'now' ? {} : { view: next }, { replace: true })}
          items={[
            { value: 'now', label: 'This term', count: data && of('now').length },
            { value: 'earlier', label: 'Earlier terms', count: data && of('earlier').length },
            ...(of('next').length ? [{ value: 'next' as const, label: 'Next term', count: of('next').length }] : [])
          ]}
        />
      }
    >
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading shape="cards" />
      ) : !data.length ? (
        <Empty
          title="No courses yet"
          action={user.role !== 'student' && <Button onClick={() => setMaking(true)}>Make the first one</Button>}
        >
          {user.role === 'student'
            ? 'Your teacher or the school adds you.'
            : 'A course holds weeks, quizzes, worksheets, students and grades.'}
        </Empty>
      ) : !shown.length ? (
        <Empty title={view === 'earlier' ? 'No earlier courses yet' : 'No courses in this term'}>
          {view === 'earlier'
            ? 'When a term is over, its courses move here. Weeks, results and grades stay readable.'
            : 'Courses of other terms are one click away.'}
        </Empty>
      ) : (
        terms.map(({ termId, term, startsOn, endsOn }) => (
          <section key={termId} className="px-5 pb-4">
            <h2 className="border-t border-input pt-3 pb-1 font-medium">
              {term}
              <span className="ml-2 font-normal text-muted-foreground">
                {fullDay(readDay(startsOn))} to {fullDay(readDay(endsOn))}
              </span>
            </h2>
            {shown.filter(course => course.termId === termId).length <= MANY ? (
              <div className="grid gap-3.5 pt-2 pb-3 sm:grid-cols-2 xl:grid-cols-3">
                {shown
                  .filter(course => course.termId === termId)
                  .map(course => (
                    <CourseCard key={course.id} course={course} over={view === 'earlier'} />
                  ))}
              </div>
            ) : (
              shown
                .filter(course => course.termId === termId)
                .map(course => (
                  <Link
                    key={course.id}
                    to={`/courses/${course.id}`}
                    className="-mx-3 flex h-[62px] items-center gap-3.5 rounded-md px-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:h-12"
                  >
                    <CourseIcon course={course} className="size-5" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{course.title}</span>
                      <span className="text-[13px] text-muted-foreground md:text-xs">{course.code}</span>
                    </span>
                    <span className="ml-auto text-right text-muted-foreground">
                      {course.published ? user.role !== 'student' && `${course.students} students` : 'Draft'}
                    </span>
                  </Link>
                ))
            )}
          </section>
        ))
      )}
      <NewCourse open={making} onClose={() => setMaking(false)} />
    </Page>
  );
}

type Tab = 'weeks' | 'work' | 'grades' | 'people' | 'attendance' | 'messages' | 'settings';
const DAY_NAMES = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const lectureTimes = (course: Course) =>
  [...new Set(course.meetings.map(meeting => `${DAY_NAMES[meeting.weekday]} ${meeting.startsAt.slice(0, 5)}`))].join(
    ', '
  ) || 'Not set';

interface Grades {
  percent: number | null;
  changedNote: string | null;
  letter: string | null;
  groups: { id: number; name: string; weight: number }[];
  items: WorkItem[];
}

function Weeks({ course }: { course: Course }) {
  const [all, setAll] = useState(false);
  const { data: work } = useQuery<{ items: WorkItem[] }>({ queryKey: [`/courses/${course.id}/work`] });
  // Teachers plan forward, so their last week stands below. Students look for the current one.
  const weeks = [...course.weeks].reverse();
  // Weeks long past fold away, and the current one stays near the top.
  const old = weeks.filter((week, index) => index > 7 && weekState(week) === 'ok');
  const shown = all ? weeks : weeks.filter(week => !old.includes(week));
  if (!weeks.length) return <Empty title="No weeks yet">The plan of the course shows up here.</Empty>;
  return (
    <>
      {shown.map(week => {
        const state = weekState(week);
        const items = work?.items.filter(item => item.weekId === week.id) ?? [];
        const open = items.find(item => item.canStart);
        const grades = items.filter(item => item.given != null).map(item => points(item.given!));
        const content = (
          <>
            <Ring state={state} />
            <span className="hidden w-5 font-mono text-xs text-muted-foreground md:block">{week.number}</span>
            <span className="min-w-0 md:w-[230px] md:shrink-0">
              <span
                className={cn(
                  'block truncate font-medium',
                  state === 'soon' && 'text-soft',
                  state === 'half' && 'font-semibold'
                )}
              >
                {week.title}
              </span>
              <span className="text-[13px] text-muted-foreground md:hidden">
                Week {week.number}, {span(week.startsOn, week.endsOn)}
              </span>
            </span>
            <span className="hidden flex-1 truncate text-muted-foreground md:block">
              {items.length ? items.map(item => item.title).join(', ') : week.summary}
            </span>
            <span
              className={cn('ml-auto shrink-0 text-right text-[14px] md:text-ui', open ? 'text-soft' : 'font-medium')}
            >
              {open ? `${open.title} open` : grades.join(' and ')}
            </span>
            <span className="hidden w-[110px] shrink-0 text-right text-muted-foreground md:block">
              {span(week.startsOn, week.endsOn)}
            </span>
          </>
        );
        const look = cn('-mx-3 flex h-[62px] items-center gap-3.5 rounded-md px-3 md:h-[43px] md:gap-3');
        return week.open || course.teaches ? (
          <Link
            key={week.id}
            to={`/weeks/${week.id}`}
            className={cn(
              look,
              'transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
              'hover:bg-muted'
            )}
          >
            {content}
          </Link>
        ) : (
          <div key={week.id} className={look}>
            {content}
          </div>
        );
      })}
      {old.length > 0 && (
        <Button variant="ghost" className="-ml-4 md:-ml-3.5" onClick={() => setAll(!all)}>
          <ChevronDown className={cn('transition-transform', all && 'rotate-180')} />
          {all ? 'Hide the first weeks' : `${old.length} earlier ${old.length === 1 ? 'week' : 'weeks'}`}
        </Button>
      )}
    </>
  );
}

const WorkList = ({ items, empty }: { items: WorkItem[] | undefined; empty: string }) =>
  !items ? (
    <Loading className="px-0" />
  ) : !items.length ? (
    <Empty title={empty} />
  ) : (
    <div>
      {items.map(item => (
        <Link
          key={item.id}
          to={`/work/${item.id}`}
          className="-mx-3 flex h-[58px] items-center gap-3.5 rounded-md px-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:h-[41px] md:gap-3"
        >
          <Ring state={RING[item.state]} label={STATE[item.state]} />
          <span className="min-w-0">
            <span className="block truncate font-medium">{item.title}</span>
            <span className="block text-[13px] text-muted-foreground md:hidden">
              {[KIND[item.kind].label, due(item.closesAt)].filter(Boolean).join(', ')}
            </span>
          </span>
          <span className="hidden text-muted-foreground md:block">{KIND[item.kind].label}</span>
          <span className="ml-auto shrink-0 font-medium">
            {item.given !== null ? (
              `${points(item.given)} of ${points(item.points)}`
            ) : item.state === 'missed' ? (
              <span className="text-destructive">Missed</span>
            ) : (
              ''
            )}
          </span>
          <span className="w-[108px] shrink-0 text-right whitespace-nowrap text-muted-foreground max-md:hidden">
            {due(item.closesAt)}
          </span>
        </Link>
      ))}
    </div>
  );

const Box = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <section className={cn('overflow-hidden rounded-xl bg-card shadow-[0_0_0_1px_var(--border)]', className)}>
    {children}
  </section>
);
const BoxHead = ({ title, aside }: { title: string; aside?: React.ReactNode }) => (
  <h2 className="flex min-h-11 items-center gap-3 border-b px-4 font-medium">
    {title}
    <span className="ml-auto font-normal text-muted-foreground">{aside}</span>
  </h2>
);
/** What the graded work of a group comes to so far, in percent. */
const soFar = (items: WorkItem[]) => {
  const graded = items.filter(item => item.given !== null && item.points > 0);
  const most = graded.reduce((sum, item) => sum + item.points, 0);
  return most ? (100 * graded.reduce((sum, item) => sum + item.given!, 0)) / most : null;
};
/** The one number that a page is about. */
const Headline = ({
  label,
  value,
  aside,
  children
}: {
  label: string;
  value: number | null;
  aside?: React.ReactNode;
  children?: React.ReactNode;
}) => (
  <div className="flex flex-wrap items-end gap-x-10 gap-y-3 pt-4 pb-5">
    <div>
      <p className="text-muted-foreground">{label}</p>
      {value === null ? (
        <p className="mt-1 text-[22px] leading-8 font-medium tracking-[-0.02em]">Nothing yet</p>
      ) : (
        <p className="mt-1 flex items-baseline">
          <span className="text-[40px] leading-[44px] font-medium tracking-[-0.04em]">{points(value)}</span>
          <span className="ml-0.5 text-[20px] text-muted-foreground">%</span>
          {aside && <span className="ml-3.5 text-[20px] font-medium">{aside}</span>}
        </p>
      )}
    </div>
    <div className="pb-1.5 md:ml-auto md:text-right">{children}</div>
  </div>
);

/** The top of one of the boxes below it, with a number of its own. */
const GroupHead = ({ title, text, children }: { title: string; text: string; children: React.ReactNode }) => (
  <header className="flex items-end gap-3 border-b px-5 pt-4 pb-3.5 md:px-6">
    <div className="min-w-0">
      <h2 className="truncate font-medium">{title}</h2>
      <p className="text-[13px] text-muted-foreground md:text-xs">{text}</p>
    </div>
    <p className="ml-auto shrink-0 text-[22px] leading-7 font-medium tracking-[-0.03em]">{children}</p>
  </header>
);

/** Says in words what a time stands for. */
const small = (text: string) => text.replace(/^(Today|Tomorrow|Yesterday)/, word => word.toLowerCase());
const when = (item: WorkItem) => {
  if (item.state === 'missed') return <span className="text-destructive">Missed</span>;
  if (item.state === 'handed_in') return 'Waits for points';
  if (item.state === 'soon') return item.opensAt ? `Opens ${small(due(item.opensAt))}` : 'Not open yet';
  if (item.state === 'graded' || item.state === 'done') return item.closesAt ? due(item.closesAt) : STATE[item.state];
  return item.closesAt ? `Until ${small(due(item.closesAt))}` : 'Any time';
};
const STEP: Record<WorkItem['state'], Step> = {
  graded: 'past',
  done: 'past',
  handed_in: 'past',
  missed: 'bad',
  todo: 'now',
  started: 'now',
  returned: 'now',
  soon: 'next'
};
const GradeRow = ({ item }: { item: WorkItem }) => (
  <Link
    to={`/work/${item.id}`}
    className="flex min-h-[62px] items-start gap-3 py-3 pr-5 pl-12 outline-none hover:bg-muted focus-visible:bg-muted md:pr-6 md:pl-[52px]"
  >
    <span className="min-w-0 flex-1">
      <span className={cn('block truncate font-medium', item.state === 'soon' && 'text-soft')}>{item.title}</span>
      <span className="block text-[13px] text-muted-foreground md:text-xs">
        <span className="sr-only">{STATE[item.state]}. </span>
        {when(item)}
      </span>
    </span>
    <span className="shrink-0 text-right">
      {item.given === null ? (
        <span className="text-muted-foreground">{item.points > 0 && `${points(item.points)} points`}</span>
      ) : (
        <>
          <b className="font-medium">{points(item.given)}</b>
          <span className="text-muted-foreground"> / {points(item.points)}</span>
        </>
      )}
    </span>
  </Link>
);

function GradesTab({ grades }: { grades?: Grades }) {
  if (!grades) return <Loading shape="grades" className="p-0" />;
  const weighed = grades.groups.map(group => ({
    ...group,
    items: grades.items.filter(item => item.gradeGroupId === group.id)
  }));
  const rest = grades.items.filter(item => !weighed.some(group => group.id === item.gradeGroupId));
  const boxes = [
    ...weighed.filter(group => group.weight > 0 || group.items.length),
    ...(rest.length ? [{ id: 0, name: weighed.length ? 'Not counted' : 'Work', weight: 0, items: rest }] : [])
  ];
  const graded = grades.items.filter(item => item.given !== null).length;
  const byHand = grades.changedNote !== null;
  return (
    <>
      <Headline label={byHand ? 'Your grade' : 'Your grade so far'} value={grades.percent} aside={grades.letter}>
        {byHand ? (
          <>
            <p className="text-muted-foreground">Your teacher set this grade by hand.</p>
            {grades.changedNote && <p className="mt-0.5 max-w-[60ch]">{grades.changedNote}</p>}
          </>
        ) : (
          <p className="text-muted-foreground">
            {graded
              ? `${graded} of ${grades.items.length} ${grades.items.length === 1 ? 'piece' : 'pieces'} of work have points`
              : 'It shows up here after your first result.'}
          </p>
        )}
      </Headline>
      {!grades.items.length ? (
        <Box className="px-5 py-10 text-center">
          <p className="font-medium">No work in this course</p>
          <p className="mx-auto mt-1 max-w-[42ch] text-muted-foreground">
            Quizzes and worksheets stand here with their points, as soon as your teacher gives some out.
          </p>
        </Box>
      ) : (
        // Boxes in a row are as tall as the tallest of them.
        <div className={cn('grid gap-4', boxes.length > 1 && 'lg:grid-cols-2')}>
          {boxes.map(group => {
            const percent = soFar(group.items);
            return (
              <Box key={group.id}>
                <GroupHead
                  title={group.name}
                  text={group.weight > 0 ? `${group.weight}% of the grade` : 'Does not change the grade'}
                >
                  {percent === null ? (
                    <span className="text-[15px] font-normal tracking-normal text-muted-foreground md:text-ui">
                      No points yet
                    </span>
                  ) : (
                    <>
                      {points(Math.round(percent * 10) / 10)}
                      <span className="ml-0.5 text-[14px] text-muted-foreground">%</span>
                    </>
                  )}
                </GroupHead>
                {group.items.length ? (
                  <Timeline
                    className="py-2"
                    items={group.items}
                    keyOf={item => item.id}
                    stepOf={item => STEP[item.state]}
                  >
                    {item => <GradeRow item={item} />}
                  </Timeline>
                ) : (
                  <p className="px-5 py-5 text-muted-foreground md:px-6">Nothing here yet.</p>
                )}
              </Box>
            );
          })}
        </div>
      )}
    </>
  );
}

function People({ course }: { course: Course }) {
  const { data } = useQuery<
    { id: number; name: string; picture: string | null; role: string; number: string | null; email: string | null }[]
  >({ queryKey: [`/courses/${course.id}/people`] });
  if (!data) return <Loading className="px-0" />;
  return (
    <ul className="grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
      {data.map(person => (
        <li key={person.id} className="flex h-14 items-center gap-3 md:h-11">
          <Avatar name={person.name} picture={person.picture} className="md:size-6 md:text-[9.5px]" />
          <span className="min-w-0">
            <span className="block truncate font-medium">{person.name}</span>
            {(person.role === 'teacher' || person.number) && (
              <span className="block truncate text-[13px] text-muted-foreground md:text-xs">
                {person.role === 'teacher' ? (person.email ?? 'Teacher') : person.number}
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function CoursePage() {
  const id = Number(useParams().id);
  const [search, setSearch] = useSearchParams();
  const tab = (search.get('tab') ?? 'weeks') as Tab;
  const { data: course, error, refetch } = useQuery<Course>({ queryKey: [`/courses/${id}`] });
  const { data: grades } = useQuery<Grades>({
    queryKey: [`/courses/${id}/grades`],
    enabled: Boolean(course && !course.teaches)
  });
  const star = useMutation({
    mutationFn: (starred: boolean) => api.put(`/courses/${id}/star`, { starred }),
    onMutate: starred => {
      client.setQueryData<Course>([`/courses/${id}`], old => old && { ...old, starred });
    },
    onSettled: () => refresh('/courses')
  });
  if (error)
    return (
      <Page title="Course" back="/courses">
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (!course)
    return (
      <Page title="Course" back="/courses" place={{ courseId: id }}>
        <Loading shape="course" />
      </Page>
    );
  const current = course.weeks.find(week => weekState(week) === 'half');
  const starButton = (
    <Button
      variant="ghost"
      size="icon"
      aria-label={course.starred ? 'Remove the star' : 'Add a star'}
      aria-pressed={course.starred}
      onClick={() => star.mutate(!course.starred)}
    >
      <Star className={cn(course.starred && 'animate-pop fill-warn text-warn')} />
    </Button>
  );
  return (
    <Page
      title={course.title}
      crumbs={[{ label: 'Courses', to: '/courses' }, { label: course.code }]}
      actions={starButton}
      back="/courses"
      place={{ courseId: id }}
    >
      <div
        className={cn(
          'relative overflow-hidden border-b bg-muted transition-[height] duration-300 ease-panel motion-reduce:transition-none',
          tab === 'weeks' ? 'h-[150px] md:h-[212px]' : 'h-[104px] md:h-[116px]'
        )}
      >
        <CourseArt
          course={course}
          rest={30}
          className="inset-y-0 right-[-28%] h-full w-full [mask-image:linear-gradient(90deg,transparent_34%,#000_62%)] md:right-0 md:w-[74%] md:[mask-image:linear-gradient(90deg,transparent_6%,#000_52%)]"
        />
        <div className="absolute bottom-4 left-5 flex items-center gap-3.5 md:bottom-6 md:left-8 md:gap-4">
          <CourseTile course={course} className="md:size-[52px]" />
          <div>
            <p className="text-[14px] text-soft md:text-ui">
              {[course.term.name, ...course.teachers.map(teacher => teacher.name)].slice(0, 3).join(', ')}
            </p>
            <h2
              className={cn(
                'font-medium tracking-[-0.03em] transition-[font-size] duration-300 ease-panel',
                tab === 'weeks' ? 'text-[26px] leading-8 md:text-[32px] md:leading-9' : 'text-[22px] leading-7'
              )}
            >
              {course.title}
            </h2>
          </div>
        </div>
      </div>
      <div className="px-5 md:px-8">
        <div className="flex h-[52px] items-center md:h-12">
          <Pills
            label="Parts of the course"
            value={tab}
            onChange={value => setSearch(value === 'weeks' ? {} : { tab: value }, { replace: true })}
            className="-ml-3 md:-ml-2.5"
            items={[
              { value: 'weeks', label: 'Weeks' },
              { value: 'work', label: 'Work' },
              { value: 'grades', label: 'Grades' },
              { value: 'people', label: 'People' },
              { value: 'attendance', label: 'Attendance' },
              { value: 'messages', label: 'Messages' },
              ...(course.teaches ? [{ value: 'settings' as const, label: 'Settings' }] : [])
            ]}
          />
          {course.teaches && (
            <Button variant="ghost" asChild className="ml-1 max-md:hidden">
              <Link to={`/courses/${id}/questions`}>
                <Library />
                Questions
              </Link>
            </Button>
          )}
          {current && (
            <span className="ml-auto hidden text-muted-foreground md:block">
              Week {current.number} of {course.weeks.length}
            </span>
          )}
        </div>
        {!course.teaches && <CheckIn id={id} />}
        {tab === 'weeks' && (
          <dl className="mb-3 grid grid-cols-2 border-y border-input md:grid-cols-4">
            {(
              [
                [
                  'Teacher',
                  course.teachers.length ? (
                    <>
                      <Avatar
                        name={course.teachers[0]!.name}
                        picture={course.teachers[0]!.picture}
                        className="size-5 text-[8px]"
                      />
                      <span className="truncate">{course.teachers.map(teacher => teacher.name).join(', ')}</span>
                    </>
                  ) : (
                    'Not set'
                  )
                ],
                ['Lectures', lectureTimes(course)],
                ['Office hours', course.officeHours || 'Ask your teacher'],
                course.teaches
                  ? ['Students', course.students]
                  : [
                      'Your grade',
                      grades?.percent === null || !grades
                        ? 'Nothing graded yet'
                        : `${points(grades.percent)}, ${grades.letter} so far`
                    ]
              ] as [string, React.ReactNode][]
            ).map(([name, value], index) => (
              <div
                key={name}
                className={cn(
                  'min-w-0 py-3 pr-3',
                  index % 2 && 'border-l pl-4',
                  index > 1 && 'max-md:border-t',
                  index > 0 && 'md:border-l md:pl-5'
                )}
              >
                <dt className="text-muted-foreground">{name}</dt>
                <dd className="mt-0.5 flex min-w-0 items-center gap-2 font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {tab === 'weeks' && course.description && (
          <Prose className="mb-4 max-w-[740px] text-soft">{course.description}</Prose>
        )}
        <div className="pb-8">
          {course.teaches && tab === 'weeks' && (
            <div className="flex">
              <NewWeek course={course} />
              <Button variant="ghost" asChild className="ml-auto md:hidden">
                <Link to={`/courses/${id}/questions`}>
                  <Library />
                  Questions
                </Link>
              </Button>
            </div>
          )}
          {tab === 'weeks' && <Weeks course={course} />}
          {tab === 'work' && (course.teaches ? <TeachWork course={course} /> : <WorkTab id={id} />)}
          {tab === 'grades' && (course.teaches ? <GradebookTab course={course} /> : <GradesTab grades={grades} />)}
          {tab === 'people' && (course.teaches ? <TeachPeople course={course} /> : <People course={course} />)}
          {tab === 'attendance' &&
            (course.teaches ? <AttendanceTab course={course} /> : <MyAttendance course={course} />)}
          {tab === 'messages' && <CourseMessages courseId={id} teaches={course.teaches} />}
          {tab === 'settings' && course.teaches && <CourseSettings key={course.id} course={course} />}
        </div>
      </div>
    </Page>
  );
}
interface Mine {
  percent: number | null;
  open: boolean;
  sessions: {
    id: number;
    heldOn: string;
    topic: string;
    status: 'present' | 'late' | 'excused' | 'absent' | null;
    note: string | null;
  }[];
}
const MARKS = {
  present: ['past', 'There'],
  late: ['late', 'Late'],
  excused: ['next', 'Excused'],
  absent: ['bad', 'Absent']
} as const;
const MARK_DOT = {
  past: 'bg-brand',
  late: 'bg-warn',
  next: 'shadow-[inset_0_0_0_1.5px_var(--thumb)]',
  bad: 'bg-now'
};

/** Typing the code that the teacher shows in class. Stands on top of the course while a code is open. */
function CheckIn({ id }: { id: number }) {
  const [code, setCode] = useState('');
  const { data } = useQuery<Mine>({ queryKey: [`/courses/${id}/my-attendance`], refetchInterval: 30_000 });
  const send = useMutation({
    mutationFn: () => api.post(`/courses/${id}/check-in`, { code }),
    onSuccess: () => {
      void refresh(`/courses/${id}/my-attendance`);
      setCode('');
      toast.success('You are marked as here.');
    },
    onError: error => toast.error(error.message)
  });
  if (!data?.open) return null;
  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        send.mutate();
      }}
      className="mb-3 flex items-center gap-2 rounded-lg bg-muted p-3"
    >
      <label htmlFor="check-in" className="min-w-0 flex-1 font-medium">
        In class? Type the code on the screen.
      </label>
      <Input
        id="check-in"
        value={code}
        onChange={event => setCode(event.target.value)}
        maxLength={4}
        autoComplete="off"
        autoCapitalize="characters"
        className="w-24 text-center font-mono tracking-[0.2em] uppercase"
      />
      <Button type="submit" className="md:h-9" disabled={code.length < 4 || send.isPending}>
        I am here
      </Button>
    </form>
  );
}

/** The lectures of each month, the newest first. */
function byMonth(sessions: Mine['sessions']) {
  const months = new Map<string, Mine['sessions']>();
  for (const row of sessions) {
    const key = row.heldOn.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), row]);
  }
  return [...months];
}
const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'long' });

function MyAttendance({ course }: { course: Course }) {
  const { data } = useQuery<Mine>({ queryKey: [`/courses/${course.id}/my-attendance`] });
  if (!data) return <Loading shape="grades" className="p-0" />;
  if (!data.sessions.length) return <Empty title="No lists yet">Your teacher starts a list in class.</Empty>;
  const months = byMonth(data.sessions);
  const counts = Object.entries(MARKS)
    .map(([status, mark]) => ({ status, mark, count: data.sessions.filter(row => row.status === status).length }))
    .filter(({ count }) => count > 0);
  return (
    <>
      <Headline label="You were there in" value={data.percent} aside="of the lectures">
        <dl className="flex flex-wrap gap-x-6 gap-y-1.5">
          {counts.map(({ status, mark: [step, label], count }) => (
            <div key={status} className="flex items-center gap-2">
              <dt className="flex items-center gap-2 text-soft">
                <i aria-hidden className={cn('size-[7px] rounded-full', MARK_DOT[step])} />
                {label}
              </dt>
              <dd className="font-medium">{count}</dd>
            </div>
          ))}
        </dl>
      </Headline>
      <div className={cn('grid gap-4', months.length > 1 && 'lg:grid-cols-2')}>
        {months.map(([month, rows]) => {
          const there = rows.filter(row => row.status === 'present' || row.status === 'late').length;
          return (
            <Box key={month}>
              <GroupHead
                title={MONTH.format(readDay(rows[0]!.heldOn))}
                text={`${rows.length} ${rows.length === 1 ? 'lecture' : 'lectures'}`}
              >
                {there}
                <span className="text-muted-foreground"> / {rows.length}</span>
              </GroupHead>
              <Timeline
                className="py-2"
                items={rows}
                keyOf={row => row.id}
                stepOf={row => (row.status ? MARKS[row.status][0] : 'next')}
              >
                {row => (
                  <div className="min-h-[62px] py-3 pr-5 pl-12 md:pr-6 md:pl-[52px]">
                    <p className="truncate font-medium">{row.topic || 'Lecture'}</p>
                    {/* The word stands next to the day, so that nobody has to look across the whole page. */}
                    <p className="truncate text-[13px] text-muted-foreground md:text-xs">
                      <span className={cn(row.status !== 'present' && 'font-medium text-foreground')}>
                        {row.status ? MARKS[row.status][1] : 'Not marked'}
                      </span>
                      {`, ${shortDay(readDay(row.heldOn))}`}
                      {row.note && `. ${row.note}`}
                    </p>
                  </div>
                )}
              </Timeline>
            </Box>
          );
        })}
      </div>
    </>
  );
}

function WorkTab({ id }: { id: number }) {
  const { data } = useQuery<{ items: WorkItem[] }>({ queryKey: [`/courses/${id}/work`] });
  if (!data) return <Loading className="px-0" />;
  const open = data.items.filter(item => ['todo', 'started', 'returned', 'soon'].includes(item.state));
  const done = data.items.filter(item => !open.includes(item));
  if (!data.items.length) return <Empty title="No work yet">Quizzes, worksheets and readings show up here.</Empty>;
  return (
    <div className="grid gap-4 pt-3">
      {(
        [
          ['To do', open, 'You are done with everything.'],
          ['Done', done, 'Nothing is done yet.']
        ] as const
      ).map(([title, items, empty]) => (
        <Box key={title}>
          <BoxHead title={title} aside={items.length} />
          <div className="px-4 py-1.5">
            {items.length ? <WorkList items={items} empty="" /> : <p className="py-3 text-muted-foreground">{empty}</p>}
          </div>
        </Box>
      ))}
    </div>
  );
}
