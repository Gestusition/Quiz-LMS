import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronDown, Star } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { DotArt } from '@/components/app/dot-art';
import { Pills } from '@/components/app/field';
import { Avatar, CourseIcon, Ring } from '@/components/app/glyphs';
import { Page } from '@/components/app/page';
import { AccountButton, weekState } from '@/components/app/shell';
import { Empty, Failed, Loading } from '@/components/app/state';
import { KIND, points, RING, STATE } from '@/components/app/work-row';
import { Button } from '@/components/ui/button';
import { api, client, refresh } from '@/lib/api';
import { due, span } from '@/lib/time';
import type { Course, CourseList, WorkItem } from '@/lib/types';
import { cn } from '@/lib/utils';

export function Courses() {
  const { data, error, refetch } = useQuery<CourseList>({ queryKey: ['/courses'] });
  const terms = [...new Map(data?.map(course => [course.termId, course.term])).entries()];
  return (
    <Page title="Courses" actions={<AccountButton />}>
      {error ? <Failed error={error} retry={refetch} /> : !data ? <Loading /> : !data.length ? <Empty title="No courses yet">Your teacher or the school adds you.</Empty> : terms.map(([id, name]) => (
        <section key={id} className="px-5 pb-4">
          <h2 className="border-t border-input pt-3 pb-1 font-medium">{name}</h2>
          {data.filter(course => course.termId === id).map(course => (
            <Link key={course.id} to={`/courses/${course.id}`} className="-mx-3 flex h-[62px] items-center gap-3.5 rounded-md px-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:h-12">
              <CourseIcon course={course} className="size-5" />
              <span className="min-w-0"><span className="block truncate font-medium">{course.title}</span><span className="text-[13px] text-muted-foreground md:text-xs">{course.code}</span></span>
              {!course.published && <span className="ml-auto text-muted-foreground">Draft</span>}
            </Link>
          ))}
        </section>
      ))}
    </Page>
  );
}

type Tab = 'weeks' | 'work' | 'grades' | 'people';
const DAY_NAMES = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const lectureTimes = (course: Course) => [...new Set(course.meetings.map(meeting => `${DAY_NAMES[meeting.weekday]} ${meeting.startsAt.slice(0, 5)}`))].join(', ') || 'Not set';

interface Grades { percent: number | null; letter: string | null; groups: { id: number; name: string; weight: number }[]; items: WorkItem[] }

function Weeks({ course }: { course: Course }) {
  const [all, setAll] = useState(false);
  const { data: work } = useQuery<{ items: WorkItem[] }>({ queryKey: [`/courses/${course.id}/work`] });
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
        const grades = items.filter(item => item.given !== null).map(item => points(item.given!));
        const content = (
          <>
            <Ring state={state} />
            <span className="hidden w-5 font-mono text-xs text-muted-foreground md:block">{week.number}</span>
            <span className="min-w-0 md:w-[230px] md:shrink-0"><span className={cn('block truncate font-medium', state === 'soon' && 'text-soft')}>{week.title}</span><span className="text-[13px] text-muted-foreground md:hidden">Week {week.number}, {span(week.startsOn, week.endsOn)}</span></span>
            <span className="hidden flex-1 truncate text-muted-foreground md:block">{items.length ? items.map(item => item.title).join(', ') : week.summary}</span>
            <span className={cn('ml-auto shrink-0 text-right text-[14px] font-medium md:text-ui', open && 'text-brand')}>{open ? `${open.title} open` : grades.join(' and ')}</span>
            <span className="hidden w-[110px] shrink-0 text-right text-muted-foreground md:block">{span(week.startsOn, week.endsOn)}</span>
          </>
        );
        const look = cn('-mx-3 flex h-[62px] items-center gap-3.5 rounded-md px-3 md:h-[43px] md:gap-3', state === 'half' && 'bg-brand-soft');
        return week.open || course.teaches
          ? <Link key={week.id} to={`/weeks/${week.id}`} className={cn(look, 'transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring', state !== 'half' && 'hover:bg-muted')}>{content}</Link>
          : <div key={week.id} className={look}>{content}</div>;
      })}
      {old.length > 0 && <Button variant="ghost" className="-ml-2.5" onClick={() => setAll(!all)}><ChevronDown className={cn('transition-transform', all && 'rotate-180')} />{all ? 'Hide the first weeks' : `${old.length} earlier ${old.length === 1 ? 'week' : 'weeks'}`}</Button>}
    </>
  );
}

const WorkList = ({ items, empty }: { items: WorkItem[] | undefined; empty: string }) => !items ? <Loading className="px-0" /> : !items.length ? <Empty title={empty} /> : (
  <div>
    {items.map(item => (
      <Link key={item.id} to={`/work/${item.id}`} className="-mx-3 flex h-[58px] items-center gap-3.5 rounded-md px-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:h-[41px] md:gap-3">
        <Ring state={RING[item.state]} label={STATE[item.state]} /><span className="truncate font-medium">{item.title}</span><span className="hidden text-muted-foreground md:block">{KIND[item.kind].label}</span>
        <span className="ml-auto shrink-0 font-medium">{item.given !== null ? `${points(item.given)} of ${points(item.points)}` : item.state === 'missed' ? <span className="text-destructive">Missed</span> : ''}</span>
        <span className="w-[108px] shrink-0 text-right whitespace-nowrap text-muted-foreground">{due(item.closesAt)}</span>
      </Link>
    ))}
  </div>
);

function GradesTab({ grades }: { grades?: Grades }) {
  if (!grades) return <Loading className="px-0" />;
  const groups = grades.groups.length ? [...grades.groups.map(group => ({ ...group, items: grades.items.filter(item => item.gradeGroupId === group.id) })), { id: 0, name: 'Not counted', weight: 0, items: grades.items.filter(item => item.gradeGroupId === null) }] : [{ id: 0, name: 'All work', weight: 100, items: grades.items }];
  return groups.filter(group => group.items.length).map(group => (
    <section key={group.id} className="mb-5"><h2 className="flex border-t border-input pt-3 pb-1 font-medium">{group.name}{group.weight > 0 && <span className="ml-auto font-normal text-muted-foreground">{group.weight}% of the grade</span>}</h2><WorkList items={group.items} empty="Nothing here yet" /></section>
  ));
}

function People({ course }: { course: Course }) {
  const { data } = useQuery<{ id: number; name: string; role: string; number: string | null; email: string | null }[]>({ queryKey: [`/courses/${course.id}/people`] });
  if (!data) return <Loading className="px-0" />;
  return (
    <ul className="grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
      {data.map(person => (
        <li key={person.id} className="flex h-14 items-center gap-3 md:h-11"><Avatar name={person.name} className="md:size-6 md:text-[9.5px]" /><span className="min-w-0"><span className="block truncate font-medium">{person.name}</span>{(person.role === 'teacher' || person.number) && <span className="block truncate text-[13px] text-muted-foreground md:text-xs">{person.role === 'teacher' ? person.email ?? 'Teacher' : person.number}</span>}</span></li>
      ))}
    </ul>
  );
}

export function CoursePage() {
  const id = Number(useParams().id);
  const [search, setSearch] = useSearchParams();
  const tab = (search.get('tab') ?? 'weeks') as Tab;
  const { data: course, error, refetch } = useQuery<Course>({ queryKey: [`/courses/${id}`] });
  const { data: grades } = useQuery<Grades>({ queryKey: [`/courses/${id}/grades`], enabled: Boolean(course && !course.teaches) });
  const star = useMutation({
    mutationFn: (starred: boolean) => api.put(`/courses/${id}/star`, { starred }),
    onMutate: starred => { client.setQueryData<Course>([`/courses/${id}`], old => old && { ...old, starred }); },
    onSettled: () => refresh('/courses')
  });
  if (error) return <Page title="Course" back="/courses"><Failed error={error} retry={refetch} /></Page>;
  if (!course) return <Page title="Course" back="/courses" place={{ courseId: id }}><Loading /></Page>;
  const current = course.weeks.find(week => weekState(week) === 'half');
  const starButton = <Button variant="ghost" size="icon" aria-label={course.starred ? 'Remove the star' : 'Add a star'} aria-pressed={course.starred} onClick={() => star.mutate(!course.starred)}><Star className={cn(course.starred && 'animate-pop fill-warn text-warn')} /></Button>;
  return (
    <Page title={course.title} crumbs={[{ label: course.title, icon: <CourseIcon course={course} /> }]} actions={starButton} back="/courses" place={{ courseId: id }}>
      <div className="relative h-[150px] overflow-hidden border-b bg-muted md:h-[212px]">
        <DotArt art={course.art} className="absolute top-[-6%] right-[-30%] h-[165%] w-[100%] [mask-image:linear-gradient(90deg,transparent_6%,#000_46%)] md:top-[2%] md:right-[-9%] md:h-[185%] md:w-[62%]" />
        <div className="absolute bottom-4 left-5 md:bottom-7 md:left-8"><p className="text-[14px] text-soft md:mb-1 md:text-ui">{course.code}, {course.term.name}</p><h2 className="text-[28px] leading-9 font-medium tracking-[-0.03em] md:text-[32px] md:leading-10">{course.title}</h2></div>
      </div>
      <div className="px-5 md:px-8">
        <div className="flex h-[52px] items-center md:h-12">
          <Pills label="Parts of the course" value={tab} onChange={value => setSearch(value === 'weeks' ? {} : { tab: value }, { replace: true })} className="-ml-3 md:-ml-2.5" items={[{ value: 'weeks', label: 'Weeks' }, { value: 'work', label: 'Work' }, ...(course.teaches ? [] : [{ value: 'grades' as const, label: 'Grades' }]), { value: 'people', label: 'People' }]} />
          {current && <span className="ml-auto hidden text-muted-foreground md:block">Week {current.number} of {course.weeks.length}</span>}
        </div>
        <dl className="mb-3 grid grid-cols-2 border-y border-input md:grid-cols-4">
          {([['Teacher', course.teachers.length ? <><Avatar name={course.teachers[0]!.name} className="size-5 text-[8px]" /><span className="truncate">{course.teachers.map(teacher => teacher.name).join(', ')}</span></> : 'Not set'], ['Lectures', lectureTimes(course)], ['Office hours', course.officeHours || 'Ask your teacher'],
            course.teaches ? ['Students', course.students] : ['Your grade', grades?.percent === null || !grades ? 'Nothing graded yet' : `${points(grades.percent)}, ${grades.letter} so far`]] as [string, React.ReactNode][]).map(([name, value], index) => (
            <div key={name} className={cn('min-w-0 py-3 pr-3', index % 2 && 'border-l pl-4', index > 1 && 'max-md:border-t', index > 0 && 'md:border-l md:pl-5')}><dt className="text-muted-foreground">{name}</dt><dd className="mt-0.5 flex min-w-0 items-center gap-2 font-medium">{value}</dd></div>
          ))}
        </dl>
        <div className="pb-8">
          {tab === 'weeks' && <Weeks course={course} />}
          {tab === 'work' && <WorkTab id={id} />}
          {tab === 'grades' && <GradesTab grades={grades} />}
          {tab === 'people' && <People course={course} />}
        </div>
      </div>
    </Page>
  );
}
function WorkTab({ id }: { id: number }) {
  const { data } = useQuery<{ items: WorkItem[] }>({ queryKey: [`/courses/${id}/work`] });
  return <WorkList items={data?.items} empty="No work yet" />;
}
