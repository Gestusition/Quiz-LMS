'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Check,
  Clock,
  Copy,
  Download,
  FileInput,
  Minus,
  PenLine,
  Plus,
  Shuffle,
  StickyNote,
  Trash2,
  X
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from '@/lib/router';
import { toast } from 'sonner';
import { Choice, DraftState, NumberInput, Toggle } from '@/components/app/controls';
import { DotArt } from '@/components/app/dot-art';
import { Field, Pills } from '@/components/app/field';
import { Avatar, COURSE_COLORS, COURSE_ICONS, Ring } from '@/components/app/glyphs';
import { GradeDialog } from '@/components/app/grade-dialog';
import { Letters } from '@/components/app/letters';
import { NewWork } from '@/components/app/new-work';
import { PicturePick, PictureTextarea } from '@/components/app/picture';
import { PeoplePicker } from '@/components/app/people-picker';
import { Empty, Loading } from '@/components/app/state';
import { KIND, points } from '@/components/app/work-row';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { useDraft } from '@/hooks/use-draft';
import { api, ApiError, client, messageOf, refresh } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { due, left, shortDay, readDay, writeDay, addDays, mondayOf } from '@/lib/time';
import type { Attendance, Course, Gradebook, Picked, School, TeacherWork } from '@/lib/types';
import { pictureUrl } from '@/lib/pictures';
import { cn } from '@/lib/utils';
import { ARTS, type Art, type Tone } from '@/lib/art';
import { TONES } from '../../../shared/art';
import { workState } from './work-edit';

const fail = (error: unknown) => {
  toast.error(messageOf(error));
};
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function NewWeek({ course }: { course: Course }) {
  const navigate = useNavigate();
  const add = useMutation({
    mutationFn: () => {
      const last = course.weeks.at(-1);
      const start = last ? addDays(readDay(last.startsOn), 7) : mondayOf(readDay(course.term.startsOn));
      return api.post<{ id: number }>(`/courses/${course.id}/weeks`, {
        title: 'New week',
        startsOn: writeDay(start),
        endsOn: writeDay(addDays(start, 4))
      });
    },
    onSuccess: async ({ id }) => {
      await refresh(`/courses/${course.id}`);
      void navigate(`/weeks/${id}`);
    },
    onError: fail
  });
  return (
    <Button variant="ghost" className="-ml-4 md:-ml-3.5" disabled={add.isPending} onClick={() => add.mutate()}>
      <Plus />
      Add a week
    </Button>
  );
}

export function TeachWork({ course }: { course: Course }) {
  const [making, setMaking] = useState(false);
  const { data } = useQuery<TeacherWork>({ queryKey: [`/courses/${course.id}/work`] });
  const navigate = useNavigate();
  const copy = useMutation({
    mutationFn: (id: number) => api.post<{ id: number }>(`/work/${id}/copy`, {}),
    onSuccess: async ({ id }) => {
      await refresh(`/courses/${course.id}`);
      void navigate(`/work/${id}`);
    },
    onError: fail
  });
  if (!data) return <Loading className="px-0" />;
  return (
    <>
      {data.items.map(item => {
        const state = workState(item);
        return (
          <div
            key={item.id}
            className="group relative -mx-3 flex h-[62px] items-center gap-3.5 rounded-md px-3 hover:bg-muted md:h-[43px] md:gap-3"
          >
            <Ring state={state.ring} label={state.label} />
            <div className="min-w-0 flex-1 md:flex md:gap-3">
              <Link
                to={`/work/${item.id}`}
                className="block truncate font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                {item.title}
              </Link>
              <span className="block truncate text-[13px] text-muted-foreground md:text-ui">
                {KIND[item.kind].label}, {state.label.toLowerCase()}
              </span>
            </div>
            <span className="hidden text-muted-foreground lg:block">
              {item.kind === 'reading' || !item.publishedAt ? (
                ''
              ) : item.running ? (
                <b className="font-medium text-foreground">{item.running} writing</b>
              ) : (
                `${item.handedIn} of ${data.students}`
              )}
            </span>
            {item.waiting > 0 && (
              <Link
                to="/to-grade"
                className="relative z-10 shrink-0 font-medium after:absolute after:-inset-3 hover:underline"
              >
                {item.waiting} to grade
              </Link>
            )}
            <span className="w-[108px] shrink-0 text-right whitespace-nowrap text-muted-foreground max-md:w-auto">
              {due(item.closesAt)}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="relative z-10 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-md:hidden"
              aria-label={`Copy ${item.title}`}
              title="Make a copy"
              disabled={copy.isPending}
              onClick={() => copy.mutate(item.id)}
            >
              <Copy />
            </Button>
          </div>
        );
      })}
      {!data.items.length && (
        <Empty title="No work yet">Quizzes, worksheets and readings of this course show up here.</Empty>
      )}
      <Button variant="ghost" className="mt-1 -ml-4 md:-ml-3.5" onClick={() => setMaking(true)}>
        <Plus />
        Quiz, worksheet or reading
      </Button>
      <NewWork courseId={course.id} weekId={null} open={making} onClose={() => setMaking(false)} />
    </>
  );
}

interface Member {
  id: number;
  name: string;
  picture: string | null;
  role: 'student' | 'teacher';
  number: string | null;
  email: string | null;
  lastSeenAt: string | null;
}
export function TeachPeople({ course }: { course: Course }) {
  const { data } = useQuery<Member[]>({ queryKey: [`/courses/${course.id}/people`] });
  const [adding, setAdding] = useState<'student' | 'teacher' | null>(null);
  const [picked, setPicked] = useState<Picked[]>([]);
  const reload = () => refresh(`/courses/${course.id}`, '/courses');
  const add = useMutation({
    mutationFn: () =>
      api.post<{ added: number }>(`/courses/${course.id}/people`, {
        userIds: picked.map(person => person.id),
        role: adding
      }),
    onSuccess: ({ added }) => {
      void reload();
      setAdding(null);
      setPicked([]);
      toast.success(`${added} ${added === 1 ? 'person' : 'people'} added.`);
    },
    onError: fail
  });
  const back = useMutation({
    mutationFn: (person: Member) =>
      api.post(`/courses/${course.id}/people`, { userIds: [person.id], role: person.role }),
    onSuccess: reload,
    onError: fail
  });
  const remove = useMutation({
    mutationFn: (person: Member) => api.delete(`/courses/${course.id}/people/${person.id}`),
    onSuccess: (_, person) => {
      void reload();
      toast(`${person.name} left the course. Their work stays.`, {
        action: { label: 'Undo', onClick: () => back.mutate(person) }
      });
    },
    onError: fail
  });
  if (!data) return <Loading className="px-0" />;
  return (
    <>
      {(['teacher', 'student'] as const).map(role => {
        const people = data.filter(person => person.role === role);
        return (
          <section key={role} className="mb-5">
            <div className="flex h-11 items-center border-t border-input md:h-10">
              <h2 className="font-medium">{role === 'teacher' ? 'Teachers' : 'Students'}</h2>
              <span className="ml-2 text-muted-foreground">
                {people.length}
                {role === 'student' && course.capacity ? ` of ${course.capacity}` : ''}
              </span>
              <Button variant="ghost" className="ml-auto" onClick={() => setAdding(role)}>
                <Plus />
                Add
              </Button>
              {role === 'student' && (
                <Button variant="ghost" asChild>
                  <Link to={`/import?kind=members&course=${course.id}`}>
                    <FileInput />
                    Read in
                  </Link>
                </Button>
              )}
            </div>
            {people.map(person => (
              <div
                key={person.id}
                className="group -mx-3 flex h-14 items-center gap-3 rounded-md px-3 hover:bg-muted md:h-10"
              >
                <Avatar name={person.name} picture={person.picture} className="md:size-6 md:text-[9.5px]" />
                <span className="min-w-0 md:w-56">
                  <span className="block truncate font-medium">{person.name}</span>
                  <span className="block truncate text-[13px] text-muted-foreground md:hidden">{person.number}</span>
                </span>
                <span className="hidden w-32 font-mono text-xs text-muted-foreground md:block">{person.number}</span>
                <span className="hidden truncate text-muted-foreground lg:block">{person.email}</span>
                <span className="ml-auto hidden text-muted-foreground md:block">
                  {person.lastSeenAt ? `Seen ${due(person.lastSeenAt)}` : 'Never signed in'}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="max-md:ml-auto md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                  aria-label={`Take ${person.name} out`}
                  onClick={() => remove.mutate(person)}
                >
                  <X />
                </Button>
              </div>
            ))}
            {!people.length && <p className="py-4 text-muted-foreground">Nobody yet.</p>}
          </section>
        );
      })}
      <Dialog
        open={adding !== null}
        onOpenChange={next => {
          if (!next) {
            setAdding(null);
            setPicked([]);
          }
        }}
      >
        <DialogContent className="gap-4">
          <DialogTitle className="text-[17px] font-semibold">
            Add {adding === 'teacher' ? 'teachers' : 'students'}
          </DialogTitle>
          <DialogDescription>
            {adding === 'teacher'
              ? 'They can change everything in this course.'
              : 'Pick people one by one, or choose a class.'}
          </DialogDescription>
          {adding && (
            <PeoplePicker role={adding} picked={picked} onChange={setPicked} hide={data.map(person => person.id)} />
          )}
          <Button
            size="lg"
            className="ml-auto flex w-fit"
            disabled={!picked.length || add.isPending}
            onClick={() => add.mutate()}
          >
            Add {picked.length || ''} {picked.length === 1 ? adding : `${adding ?? ''}s`}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

type Group = { id?: number; name: string; weight: number };
function Weights({
  course,
  groups,
  open,
  onClose
}: {
  course: Course;
  groups: Group[];
  open: boolean;
  onClose: () => void;
}) {
  const [list, setList] = useState<Group[]>(
    groups.length
      ? groups
      : [
          { name: 'Exams', weight: 60 },
          { name: 'Worksheets', weight: 40 }
        ]
  );
  const total = Math.round(list.reduce((sum, group) => sum + group.weight, 0) * 100) / 100;
  const save = useMutation({
    mutationFn: () => api.put(`/courses/${course.id}/grade-groups`, { groups: list }),
    onSuccess: () => {
      void refresh(`/courses/${course.id}`, '/my/');
      onClose();
    },
    onError: fail
  });
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="gap-4">
        <DialogTitle className="text-[17px] font-semibold">How grades are counted</DialogTitle>
        <DialogDescription>
          Each quiz and worksheet belongs to a group. You choose the group on its page. Without groups, every point
          counts the same.
        </DialogDescription>
        <div className="space-y-2">
          {list.map((group, index) => (
            <div key={index} className="flex items-center gap-2">
              <Input
                aria-label={`Name of group ${index + 1}`}
                value={group.name}
                onChange={event =>
                  setList(list.map((other, at) => (at === index ? { ...other, name: event.target.value } : other)))
                }
              />
              <NumberInput
                aria-label={`Weight of ${group.name} in percent`}
                min={0}
                max={100}
                value={group.weight}
                onChange={weight =>
                  setList(list.map((other, at) => (at === index ? { ...other, weight: weight ?? 0 } : other)))
                }
                className="w-20 shrink-0"
              />
              <span className="text-muted-foreground">%</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${group.name}`}
                onClick={() => setList(list.filter((_, at) => at !== index))}
              >
                <X />
              </Button>
            </div>
          ))}
        </div>
        <div className="flex items-center">
          <Button
            variant="ghost"
            className="-ml-4 md:-ml-3.5"
            onClick={() => setList([...list, { name: '', weight: Math.max(0, 100 - total) }])}
          >
            <Plus />
            Group
          </Button>
          <span
            className={cn('ml-auto', list.length > 0 && total !== 100 ? 'text-destructive' : 'text-muted-foreground')}
          >
            {list.length ? `${total} of 100%` : 'Every point counts the same'}
          </span>
        </div>
        <Button
          size="lg"
          className="ml-auto flex w-fit"
          disabled={save.isPending || (list.length > 0 && total !== 100)}
          onClick={() => save.mutate()}
        >
          Save
        </Button>
      </DialogContent>
    </Dialog>
  );
}

/** A grade that can be set by hand. The pen shows that somebody did. */
const GradeCell = ({
  label,
  note,
  was,
  onClick,
  className,
  children
}: {
  label: string;
  note: string | null;
  was: number | null;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) => (
  <button
    aria-label={`Set the grade: ${label}`}
    title={
      note === null
        ? undefined
        : `${was === null ? 'Set by hand' : `Set by hand, calculated ${points(was)}`}${note && `: ${note}`}`
    }
    onClick={onClick}
    className={cn(
      'flex h-11 w-full items-center justify-end gap-1.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:h-9',
      className
    )}
  >
    {note !== null && <PenLine aria-hidden className="size-3 shrink-0 text-muted-foreground" />}
    {children}
  </button>
);

export function GradebookTab({ course }: { course: Course }) {
  const { data } = useQuery<Gradebook>({ queryKey: [`/courses/${course.id}/gradebook`] });
  const [weights, setWeights] = useState(false);
  const [target, setTarget] = useState<{ userId: number; workId: number | null } | null>(null);
  if (!data) return <Loading className="px-0" />;
  const average = (index: number) => {
    const list = data.students.flatMap(student => student.cells[index]!.given ?? []);
    return list.length ? list.reduce((sum, value) => sum + value, 0) / list.length : null;
  };
  const save = () =>
    downloadCsv(`${course.code} grades`, [
      ['Number', 'Name', ...data.work.map(item => `${item.title} (${points(item.points)})`), 'Percent', 'Grade'],
      ...data.students.map(student => [
        student.number,
        student.name,
        ...student.cells.map(cell => (cell.missed ? 0 : cell.given)),
        student.percent,
        student.letter
      ])
    ]);
  return (
    <>
      <div className="mb-2 flex items-center gap-1.5 max-md:flex-wrap">
        <p className="text-muted-foreground max-md:w-full">
          {data.groups.length
            ? data.groups.map(group => `${group.name} ${group.weight}%`).join(', ')
            : 'Every point counts the same'}
        </p>
        <Button variant="secondary" className="md:ml-auto" onClick={() => setWeights(true)}>
          Weights
        </Button>
        <Button variant="secondary" disabled={!data.students.length} onClick={save}>
          <Download />
          Export
        </Button>
      </div>
      {!data.work.length ? (
        <Empty title="Nothing to count yet">Published quizzes and worksheets become columns here.</Empty>
      ) : (
        <ScrollArea className="-mx-5 md:-mx-8">
          <table className="w-full border-separate border-spacing-0 pb-3 pl-5 md:pl-8">
            <thead>
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 z-10 min-w-40 bg-background pr-3 text-left align-bottom font-normal text-muted-foreground shadow-[inset_0_-1px_0_var(--input)] md:bg-card"
                >
                  Student
                </th>
                {data.work.map(item => (
                  <th
                    key={item.id}
                    scope="col"
                    className="max-w-32 min-w-24 px-2 pb-2 text-right align-bottom font-medium shadow-[inset_0_-1px_0_var(--input)]"
                  >
                    <Link
                      to={item.kind === 'quiz' ? `/work/${item.id}/results` : `/grade/${item.id}`}
                      className="relative line-clamp-3 after:absolute after:-inset-1 hover:underline"
                    >
                      {item.title}
                    </Link>
                    <span className="font-normal text-muted-foreground">of {points(item.points)}</span>
                  </th>
                ))}
                <th
                  scope="col"
                  className="min-w-24 pr-5 pb-2 text-right align-bottom font-medium shadow-[inset_0_-1px_0_var(--input)] md:pr-8"
                >
                  So far
                </th>
              </tr>
            </thead>
            <tbody>
              {data.students.map(student => (
                <tr key={student.id} className="group">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 h-11 border-b bg-background pr-3 text-left font-medium group-hover:bg-muted md:h-9 md:bg-card"
                  >
                    {student.name}
                  </th>
                  {student.cells.map((cell, index) => (
                    <td key={data.work[index]!.id} className="border-b text-right group-hover:bg-muted">
                      <GradeCell
                        label={`${student.name}, ${data.work[index]!.title}`}
                        note={cell.note}
                        was={cell.was}
                        onClick={() => setTarget({ userId: student.id, workId: data.work[index]!.id })}
                        className={cn('px-2', cell.missed ? 'text-destructive' : cell.given === null && 'text-faint')}
                      >
                        {cell.missed ? 'Missed' : cell.given === null ? '–' : points(cell.given)}
                      </GradeCell>
                    </td>
                  ))}
                  <td className="border-b text-right font-semibold group-hover:bg-muted">
                    <GradeCell
                      label={`${student.name}, grade of the course`}
                      note={student.note}
                      was={student.was}
                      onClick={() => setTarget({ userId: student.id, workId: null })}
                      className="pr-5 pl-2 md:pr-8"
                    >
                      {student.percent === null ? (
                        <span className="font-normal text-faint">–</span>
                      ) : (
                        <>
                          {points(student.percent)}
                          <span className="ml-2 inline-block w-6 font-normal text-soft">{student.letter}</span>
                        </>
                      )}
                    </GradeCell>
                  </td>
                </tr>
              ))}
              <tr className="text-muted-foreground">
                <th scope="row" className="sticky left-0 h-10 bg-background text-left font-normal md:bg-card">
                  Average
                </th>
                {data.work.map((item, index) => {
                  const value = average(index);
                  return (
                    <td key={item.id} className="px-2 text-right">
                      {value === null ? '–' : points(value)}
                    </td>
                  );
                })}
                <td />
              </tr>
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      )}
      {data.work.length > 0 && data.students.length > 0 && (
        <p className="mt-1 text-muted-foreground">
          Click a grade to set it by hand. A pen marks those that somebody set.
        </p>
      )}
      {target && <GradeDialog target={{ courseId: course.id, ...target }} onClose={() => setTarget(null)} />}
      {weights && <Weights course={course} groups={data.groups} open onClose={() => setWeights(false)} />}
    </>
  );
}

type Mark = 'present' | 'late' | 'excused' | 'absent';
const MARK: Record<Mark, { label: string; icon: typeof Check; look: string }> = {
  present: { label: 'Here', icon: Check, look: 'text-ok' },
  late: { label: 'Late', icon: Clock, look: 'text-amber' },
  excused: { label: 'Excused', icon: Minus, look: 'text-muted-foreground' },
  absent: { label: 'Absent', icon: X, look: 'text-destructive' }
};
const NEXT: (Mark | null)[] = ['present', 'late', 'absent', 'excused', null];

export function AttendanceTab({ course }: { course: Course }) {
  const key = [`/courses/${course.id}/attendance`];
  const [watching, setWatching] = useState<number | null>(null);
  const { data } = useQuery<Attendance>({ queryKey: key, refetchInterval: watching ? 4000 : false });
  const reload = () => refresh(`/courses/${course.id}/attendance`);
  const today = writeDay(new Date());
  const add = useMutation({
    mutationFn: () => api.post<{ id: number }>(`/courses/${course.id}/attendance`, { heldOn: today }),
    onSuccess: reload,
    onError: fail
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/attendance/${id}`),
    onSuccess: reload,
    onError: fail
  });
  const code = useMutation({
    mutationFn: ({ id, minutes }: { id: number; minutes: number }) => api.post(`/attendance/${id}/code`, { minutes }),
    onSuccess: (_, { id, minutes }) => {
      setWatching(minutes ? id : null);
      void reload();
    },
    onError: fail
  });
  const mark = useMutation({
    mutationFn: ({ id, marks }: { id: number; marks: { userId: number; status: Mark | null; note?: string }[] }) =>
      api.put(`/attendance/${id}/marks`, { marks }),
    onMutate: ({ id, marks }) => {
      const at = data!.sessions.findIndex(row => row.id === id);
      client.setQueryData<Attendance>(
        key,
        old =>
          old && {
            ...old,
            students: old.students.map(student => {
              const next = marks.find(row => row.userId === student.id);
              return next
                ? {
                    ...student,
                    marks: student.marks.map((own, index) =>
                      index === at
                        ? next.status && { status: next.status, note: next.note ?? own?.note ?? '', bySelf: false }
                        : own
                    )
                  }
                : student;
            })
          }
      );
    },
    onSettled: reload,
    onError: fail
  });
  const [noting, setNoting] = useState<{ id: number; userId: number; name: string; status: Mark; note: string } | null>(
    null
  );
  if (!data) return <Loading className="px-0" />;
  const shown = data.sessions.find(row => row.id === watching && row.code);
  return (
    <>
      <div className="mb-3 flex items-center">
        <p className="text-muted-foreground max-md:hidden">
          Click a field to change it. Late counts as being there, and excused counts neither way.
        </p>
        <Button className="ml-auto" disabled={add.isPending} onClick={() => add.mutate()}>
          <Plus />
          Today's lecture
        </Button>
      </div>
      {!data.sessions.length ? (
        <Empty title="No lists yet">
          Start one for today. Students can mark themselves with a code that you show in class.
        </Empty>
      ) : (
        <ScrollArea className="-mx-5 md:-mx-8">
          <table className="border-separate border-spacing-0 pr-5 pb-3 pl-5 md:pr-8 md:pl-8">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 min-w-40 bg-background text-left align-bottom font-normal text-muted-foreground shadow-[inset_0_-1px_0_var(--input)] md:bg-card">
                  Student
                </th>
                <th className="px-3 pb-2 text-right align-bottom font-medium shadow-[inset_0_-1px_0_var(--input)]">
                  There
                </th>
                {data.sessions.map(row => (
                  <th
                    key={row.id}
                    scope="col"
                    className="min-w-[92px] px-1 pb-2 text-center align-bottom font-medium shadow-[inset_0_-1px_0_var(--input)]"
                  >
                    <span className="block">{shortDay(readDay(row.heldOn))}</span>
                    <span className="mt-1 flex justify-center gap-0.5 font-normal">
                      {row.heldOn === today && (
                        <Button
                          variant={row.code ? 'default' : 'secondary'}
                          className="h-9 px-2 md:h-6"
                          onClick={() => (row.code ? setWatching(row.id) : code.mutate({ id: row.id, minutes: 10 }))}
                        >
                          Code
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        className="h-9 px-1.5 md:h-6"
                        title="Everybody without a mark was there"
                        onClick={() => {
                          const marks = data.students
                            .filter(student => !student.marks[data.sessions.indexOf(row)])
                            .map(student => ({ userId: student.id, status: 'present' as const }));
                          if (marks.length) mark.mutate({ id: row.id, marks });
                        }}
                      >
                        All
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-9 md:size-6"
                        aria-label={`Delete the list of ${row.heldOn}`}
                        onClick={() => {
                          if (
                            data.students.every(student => !student.marks[data.sessions.indexOf(row)]) ||
                            confirm('Delete this list with its marks?')
                          )
                            remove.mutate(row.id);
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.students.map(student => (
                <tr key={student.id}>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 h-12 border-b bg-background pr-3 text-left font-medium md:h-10 md:bg-card"
                  >
                    {student.name}
                  </th>
                  <td
                    className={cn(
                      'border-b px-3 text-right',
                      student.percent !== null && student.percent < 70 ? 'font-medium text-destructive' : 'text-soft'
                    )}
                  >
                    {student.percent === null ? '–' : `${student.percent}%`}
                  </td>
                  {student.marks.map((own, index) => {
                    const row = data.sessions[index]!;
                    const look = own && MARK[own.status];
                    const Icon = look?.icon;
                    return (
                      <td key={row.id} className="group/cell relative border-b px-1 text-center">
                        {own && (
                          <button
                            aria-label={`${own.note ? 'Change the note' : 'Add a note'}: ${student.name}, ${row.heldOn}`}
                            title={own.note || 'Add a note'}
                            onClick={() =>
                              setNoting({
                                id: row.id,
                                userId: student.id,
                                name: student.name,
                                status: own.status,
                                note: own.note
                              })
                            }
                            className={cn(
                              'absolute top-1/2 right-0 z-10 max-md:right-2 grid size-7 -translate-y-1/2 place-items-center rounded outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring md:size-5',
                              own.note ? 'text-foreground' : 'text-faint md:opacity-0 md:group-hover/cell:opacity-100'
                            )}
                          >
                            <StickyNote className="size-3.5 md:size-3" />
                          </button>
                        )}
                        <button
                          aria-label={`${student.name}, ${row.heldOn}: ${look?.label ?? 'no mark'}`}
                          title={own?.bySelf ? 'Marked with the code' : undefined}
                          onClick={() =>
                            mark.mutate({
                              id: row.id,
                              marks: [
                                {
                                  userId: student.id,
                                  status: NEXT[(NEXT.indexOf(own?.status ?? null) + 1) % NEXT.length]!
                                }
                              ]
                            })
                          }
                          className={cn(
                            'inline-flex h-10 w-[84px] items-center justify-center gap-1 max-md:w-[116px] max-md:pr-7 rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-7',
                            'hover:bg-accent',
                            !look && 'text-faint'
                          )}
                        >
                          {Icon ? (
                            <>
                              <Icon className={cn('size-3.5', look.look)} />
                              {look.label}
                            </>
                          ) : (
                            '–'
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      )}
      <Dialog
        open={Boolean(noting)}
        onOpenChange={next => {
          if (!next) setNoting(null);
        }}
      >
        <DialogContent className="gap-4">
          <DialogTitle className="text-[17px] font-semibold">Note on {noting?.name}</DialogTitle>
          <DialogDescription>The student can read it too.</DialogDescription>
          {noting && (
            <form
              className="space-y-3"
              onSubmit={event => {
                event.preventDefault();
                mark.mutate({
                  id: noting.id,
                  marks: [{ userId: noting.userId, status: noting.status, note: noting.note }]
                });
                setNoting(null);
              }}
            >
              <Input
                autoFocus
                aria-label="Note"
                maxLength={200}
                value={noting.note}
                onChange={event => setNoting({ ...noting, note: event.target.value })}
                placeholder="Brought a letter from the doctor"
              />
              <Button type="submit" size="lg" className="ml-auto flex w-fit">
                Save
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(shown)}
        onOpenChange={next => {
          if (!next) setWatching(null);
        }}
      >
        <DialogContent className="justify-items-center gap-2 py-12 text-center sm:max-w-2xl">
          <DialogTitle className="text-[17px] font-semibold">Type this code on the page of {course.title}</DialogTitle>
          <DialogDescription>{shown?.codeUntil && `It works for ${left(shown.codeUntil)} more.`}</DialogDescription>
          <p className="my-6 font-mono text-[72px] leading-none font-medium tracking-[0.18em] md:text-[132px]">
            {shown?.code}
          </p>
          <p className="text-[17px]">
            {shown &&
              data.students.filter(student => student.marks[data.sessions.indexOf(shown)]?.status === 'present')
                .length}{' '}
            of {data.students.length} are here
          </p>
          <Button
            variant="secondary"
            className="mt-4"
            onClick={() => shown && code.mutate({ id: shown.id, minutes: 0 })}
          >
            Close the code
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Look({
  value,
  onChange
}: {
  value: { icon: string; color: string; art: Art; tone: Tone };
  onChange: (patch: Partial<{ icon: string; color: string; art: Art; tone: Tone }>) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1.5 text-soft">Colour</p>
        <div role="radiogroup" aria-label="Colour" className="flex flex-wrap gap-1.5">
          {Object.entries(COURSE_COLORS).map(([color, text]) => (
            <button
              key={color}
              type="button"
              role="radio"
              aria-checked={value.color === color}
              aria-label={color}
              onClick={() => onChange({ color })}
              className={cn(
                'grid size-10 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring md:size-7',
                text,
                value.color === color && 'shadow-[inset_0_0_0_2px_currentColor]'
              )}
            >
              <i className="size-5 rounded-full bg-current md:size-4" />
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-soft">Sign</p>
        <div role="radiogroup" aria-label="Sign" className="flex flex-wrap gap-1">
          {Object.entries(COURSE_ICONS).map(([icon, Icon]) => (
            <button
              key={icon}
              type="button"
              role="radio"
              aria-checked={value.icon === icon}
              aria-label={icon.replaceAll('-', ' ')}
              onClick={() => onChange({ icon })}
              className={cn(
                'grid size-10 place-items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring md:size-8',
                value.icon === icon
                  ? cn('bg-accent', COURSE_COLORS[value.color])
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="size-[18px] md:size-4" strokeWidth={1.8} />
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-1.5 flex flex-wrap items-center gap-x-4">
          <p className="text-soft">Drawing</p>
          <Button
            variant="ghost"
            className="h-9 md:h-[30px]"
            onClick={() => {
              const any = <T,>(all: T[], now: T) => {
                const others = all.filter(one => one !== now);
                return others[Math.floor(Math.random() * others.length)]!;
              };
              onChange({
                art: any(Object.keys(ARTS) as Art[], value.art),
                tone: any(Object.keys(TONES) as Tone[], value.tone)
              });
            }}
          >
            <Shuffle />
            Surprise me
          </Button>
          <Pills
            label="Colours of the drawing"
            value={value.tone}
            onChange={tone => onChange({ tone })}
            items={(Object.entries(TONES) as [Tone, string][]).map(([tone, label]) => ({ value: tone, label }))}
            className="md:ml-auto"
          />
        </div>
        <div role="radiogroup" aria-label="Drawing" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {(Object.entries(ARTS) as [Art, string][]).map(([art, label]) => (
            <button
              key={art}
              type="button"
              role="radio"
              aria-checked={value.art === art}
              onClick={() => onChange({ art })}
              className={cn(
                'overflow-hidden rounded-lg bg-muted pb-1.5 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-xs',
                value.art === art
                  ? 'font-medium shadow-[inset_0_0_0_1.5px_var(--brand)]'
                  : 'text-soft shadow-[inset_0_0_0_1px_var(--border)]'
              )}
            >
              <DotArt
                art={art}
                tone={value.tone}
                color={value.color}
                fit="all"
                rest={2}
                className="mx-1 mt-1 mb-0.5 h-[78px]"
              />
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

type Meeting = { kind: 'lecture' | 'lab'; weekday: number; startsAt: string; endsAt: string; room: string };
function Timetable({ value, onChange }: { value: Meeting[]; onChange: (value: Meeting[]) => void }) {
  const set = (index: number, patch: Partial<Meeting>) =>
    onChange(value.map((row, at) => (at === index ? { ...row, ...patch } : row)));
  return (
    <div>
      <p className="mb-1.5 text-soft">Timetable</p>
      <div className="space-y-2">
        {value.map((row, index) => (
          <div
            key={index}
            className="grid grid-cols-2 items-center gap-2 md:grid-cols-[104px_124px_128px_128px_1fr_auto]"
          >
            <Choice
              label="Kind"
              value={row.kind}
              onChange={kind => set(index, { kind })}
              items={[
                { value: 'lecture', label: 'Lecture' },
                { value: 'lab', label: 'Lab' }
              ]}
            />
            <Choice
              label="Day"
              value={row.weekday}
              onChange={weekday => set(index, { weekday })}
              items={DAYS.map((label, day) => ({ value: day + 1, label }))}
            />
            <Input
              aria-label="From"
              type="time"
              value={row.startsAt.slice(0, 5)}
              onChange={event => set(index, { startsAt: event.target.value })}
              className="dark:[color-scheme:dark]"
            />
            <Input
              aria-label="To"
              type="time"
              value={row.endsAt.slice(0, 5)}
              onChange={event => set(index, { endsAt: event.target.value })}
              className="dark:[color-scheme:dark]"
            />
            <Input
              aria-label="Room"
              value={row.room}
              onChange={event => set(index, { room: event.target.value })}
              placeholder="Room"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remove"
              onClick={() => onChange(value.filter((_, at) => at !== index))}
            >
              <X />
            </Button>
          </div>
        ))}
      </div>
      <Button
        type="button"
        variant="ghost"
        className="-ml-4 md:-ml-3.5"
        disabled={value.length >= 14}
        onClick={() =>
          onChange([
            ...value,
            { kind: 'lecture', weekday: 1, startsAt: '09:00', endsAt: '10:45', room: value.at(-1)?.room ?? '' }
          ])
        }
      >
        <Plus />
        Lecture or lab
      </Button>
    </div>
  );
}

export function CourseSettings({ course }: { course: Course }) {
  const navigate = useNavigate();
  const { data: school } = useQuery<School>({ queryKey: ['/school'] });
  const {
    code,
    title,
    description,
    officeHours,
    cover,
    credits,
    capacity,
    published,
    icon,
    color,
    art,
    tone,
    departmentId,
    letters
  } = course;
  const form = useDraft(
    {
      code,
      title,
      description,
      officeHours,
      cover,
      credits,
      capacity,
      published,
      icon,
      color,
      art,
      tone,
      departmentId,
      letters,
      meetings: course.meetings.map(({ kind, weekday, startsAt, endsAt, room }) => ({
        kind,
        weekday,
        startsAt,
        endsAt,
        room
      })) as Meeting[]
    },
    async next => {
      client.setQueryData([`/courses/${course.id}`], await api.patch<Course>(`/courses/${course.id}`, next));
      void refresh('/courses', '/my/');
    }
  );
  const { draft, change } = form;
  const [termId, setTermId] = useState<number | null>(null);
  const copy = useMutation({
    mutationFn: () => api.post<{ id: number }>(`/courses/${course.id}/copy`, { termId }),
    onSuccess: async ({ id }) => {
      await refresh('/courses');
      toast.success('Copied. Its weeks are hidden until you show them.');
      void navigate(`/courses/${id}`);
    },
    onError: fail
  });
  const erase = useMutation({
    mutationFn: () => api.delete(`/courses/${course.id}`),
    onSuccess: async () => {
      void navigate('/courses');
      await refresh('/courses');
    },
    onError: fail
  });
  const terms = school?.terms.filter(term => term.id !== course.termId) ?? [];
  const departments = school?.faculties.flatMap(faculty => faculty.departments) ?? [];
  const steps = draft.letters;
  return (
    <div className="max-w-[740px] space-y-7">
      <DraftState status={form.status} />
      <Toggle
        label="Students can see this course"
        hint={draft.published ? 'Hide it, and only teachers find it.' : 'Only teachers find it now.'}
        checked={draft.published}
        onChange={next => change({ published: next })}
      />
      <div className="grid gap-4 md:grid-cols-[140px_1fr]">
        <Field label="Code">
          {props => <Input {...props} value={draft.code} onChange={event => change({ code: event.target.value })} />}
        </Field>
        <Field label="Title">
          {props => <Input {...props} value={draft.title} onChange={event => change({ title: event.target.value })} />}
        </Field>
      </div>
      <Field label="About this course">
        {props => (
          <PictureTextarea
            {...props}
            value={draft.description}
            onChange={event => change({ description: event.target.value })}
            maxLength={5000}
            placeholder="What it covers, which book you use, how the grade is made. Students read it on top of the weeks."
            className="min-h-24"
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-[1fr_1fr_100px_100px]">
        <Field label="Department" className="max-md:col-span-2">
          {props => (
            <Choice
              id={props.id}
              value={draft.departmentId}
              onChange={next => change({ departmentId: next })}
              items={[
                { value: null, label: 'None' },
                ...departments.map(row => ({ value: row.id as number | null, label: row.name }))
              ]}
            />
          )}
        </Field>
        <Field label="Office hours" className="max-md:col-span-2">
          {props => (
            <Input
              {...props}
              value={draft.officeHours}
              onChange={event => change({ officeHours: event.target.value })}
              placeholder="Tue 14:00, A-317"
            />
          )}
        </Field>
        <Field label="Credits">
          {props => (
            <NumberInput
              {...props}
              min={0}
              max={60}
              value={draft.credits}
              onChange={next => change({ credits: next ?? 0 })}
            />
          )}
        </Field>
        <Field label="Places">
          {props => (
            <NumberInput
              {...props}
              min={1}
              value={draft.capacity}
              onChange={next => change({ capacity: next })}
              placeholder="No limit"
            />
          )}
        </Field>
      </div>
      <Timetable value={draft.meetings} onChange={meetings => change({ meetings })} />
      <Look value={draft} onChange={change} />
      <div>
        <p className="mb-1.5 text-soft">Picture in place of the drawing</p>
        {draft.cover && (
          <img src={pictureUrl(draft.cover)} alt="" className="mb-2 h-28 w-full max-w-md rounded-lg object-cover" />
        )}
        <div className="flex gap-1.5">
          <PicturePick onPick={key => change({ cover: key })}>
            {draft.cover ? 'Another picture' : 'Choose a picture'}
          </PicturePick>
          {draft.cover && (
            <Button variant="ghost" onClick={() => change({ cover: null })}>
              Take it away
            </Button>
          )}
        </div>
      </div>
      <section className="border-t border-input pt-4">
        <h2 className="font-medium">Letter grades</h2>
        <Toggle
          label="This course has letters of its own"
          hint="Otherwise those of the school count"
          checked={steps !== null}
          onChange={on =>
            change({
              letters: on
                ? [
                    ['AA', 90],
                    ['BA', 85],
                    ['BB', 80],
                    ['CB', 75],
                    ['CC', 70],
                    ['DC', 65],
                    ['DD', 60],
                    ['FD', 50],
                    ['FF', 0]
                  ].map(([letter, from]) => ({ letter: String(letter), from: Number(from) }))
                : null
            })
          }
        />
        {steps && (
          <div className="mt-2">
            <Letters steps={steps} onChange={next => change({ letters: next })} />
          </div>
        )}
      </section>
      <section className="border-t border-input pt-4">
        <h2 className="font-medium">Use it again</h2>
        <p className="mt-1 text-muted-foreground">
          Copies the weeks, files and links into another term and moves the dates. Students, answers and grades stay
          here.
        </p>
        <div className="mt-3 flex max-w-sm gap-2">
          <Choice
            label="Term"
            value={termId}
            onChange={setTermId}
            items={[
              { value: null, label: terms.length ? 'Choose a term' : 'There is no other term' },
              ...terms.map(term => ({ value: term.id as number | null, label: term.name }))
            ]}
          />
          <Button className="md:h-9" disabled={!termId || copy.isPending} onClick={() => copy.mutate()}>
            Copy
          </Button>
        </div>
      </section>
      <section className="border-t border-input pt-4 pb-8">
        <h2 className="font-medium">Delete</h2>
        <p className="mt-1 mb-3 text-muted-foreground">
          Works only as long as no student has taken a quiz or handed something in.
        </p>
        <Button
          variant="destructive"
          disabled={erase.isPending}
          onClick={() => {
            if (confirm(`Delete ${course.title} with its weeks, questions and files?`)) erase.mutate();
          }}
        >
          Delete this course
        </Button>
      </section>
    </div>
  );
}

export function NewCourse({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { data: school } = useQuery<School>({ queryKey: ['/school'], enabled: open });
  const current = useMemo(() => school?.terms.find(term => term.current)?.id ?? school?.terms[0]?.id ?? null, [school]);
  const [form, setForm] = useState<{ code: string; title: string; termId: number | null }>({
    code: '',
    title: '',
    termId: null
  });
  const make = useMutation({
    mutationFn: () => api.post<{ id: number }>('/courses', { ...form, termId: form.termId ?? current }),
    onSuccess: async ({ id }) => {
      await refresh('/courses');
      onClose();
      void navigate(`/courses/${id}?tab=settings`);
    }
  });
  const errors = make.error instanceof ApiError ? make.error.fields : {};
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="gap-4">
        <DialogTitle className="text-[17px] font-semibold">New course</DialogTitle>
        <DialogDescription className="sr-only">Give it a code and a title.</DialogDescription>
        {school && !school.terms.length ? (
          <p className="text-muted-foreground">There is no term yet. An administrator adds one under School.</p>
        ) : (
          <form
            className="space-y-4"
            onSubmit={event => {
              event.preventDefault();
              make.mutate();
            }}
          >
            <div className="grid grid-cols-[120px_1fr] gap-2.5">
              <Field label="Code" error={errors.code}>
                {props => (
                  <Input
                    {...props}
                    autoFocus
                    value={form.code}
                    onChange={event => setForm({ ...form, code: event.target.value })}
                    placeholder="MATH240"
                    required
                  />
                )}
              </Field>
              <Field label="Title" error={errors.title}>
                {props => (
                  <Input
                    {...props}
                    value={form.title}
                    onChange={event => setForm({ ...form, title: event.target.value })}
                    placeholder="Numerical Methods"
                    required
                  />
                )}
              </Field>
            </div>
            <Field label="Term">
              {props => (
                <Choice
                  id={props.id}
                  value={form.termId ?? current}
                  onChange={termId => setForm({ ...form, termId })}
                  items={school?.terms.map(term => ({ value: term.id as number | null, label: term.name })) ?? []}
                />
              )}
            </Field>
            {make.error && !Object.keys(errors).length && (
              <p role="alert" className="text-destructive">
                {messageOf(make.error)}
              </p>
            )}
            <Button type="submit" size="lg" className="ml-auto flex w-fit" disabled={make.isPending || !current}>
              Make the course
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
