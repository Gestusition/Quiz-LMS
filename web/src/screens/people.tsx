'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, Download, FileInput, KeyRound, LogOut, Plus, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from '@/lib/router';
import { toast } from 'sonner';
import { CodesDialog } from '@/components/app/codes';
import { Choice, NumberInput, Toggle, WhenInput } from '@/components/app/controls';
import { Field } from '@/components/app/field';
import { FilterButton, FilterChips, FilterFooter, FilterPanel, SearchBox, useChoices } from '@/components/app/filters';
import { Avatar, CourseIcon } from '@/components/app/glyphs';
import { Facts, Page, PanelSection, usePanelOpen } from '@/components/app/page';
import { AccountButton } from '@/components/app/shell';
import { Empty, Failed, Loading } from '@/components/app/state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { usePhone } from '@/hooks/use-media';
import { api, ApiError, client, messageOf, refresh } from '@/lib/api';
import { ago, moment } from '@/lib/time';
import type { ActivityPage, CourseList, PeoplePage, Person, School, SignInCodes, TeacherWork } from '@/lib/types';
import { cn } from '@/lib/utils';
import { deviceName } from './account';
import { Change } from './activity';
import { sentence } from '@/lib/changes';

const fail = (error: unknown) => {
  toast.error(messageOf(error));
};
type Row = PeoplePage['items'][number];
type Role = Row['role'];
export const ROLES: { value: Role; label: string }[] = [
  { value: 'student', label: 'Student' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'admin', label: 'Admin' }
];
const roleName = (role: Role) => ROLES.find(item => item.value === role)!.label;
const placeOf = (row: Pick<Row, 'department' | 'year' | 'section'>) =>
  [row.department, row.year && `${row.year}${row.section}`].filter(Boolean).join(' ');
const stateOf = (row: Row) =>
  !row.active ? 'Closed' : row.blocked ? 'Blocked' : row.lastSeenAt ? ago(row.lastSeenAt) : 'Never';
const BLOCKS = {
  account: 'Everything',
  course: 'One course',
  quizzes: 'Quizzes',
  worksheets: 'Worksheets',
  messages: 'Messages',
  review: 'Nothing, but a teacher checks the quizzes'
} as const;
const blockText = (block: Person['blocks'][number]) =>
  `${block.kind === 'review' ? 'Quizzes are checked by hand' : `Blocked: ${BLOCKS[block.kind].toLowerCase()}`}${block.work ? `, ${block.work}` : ''}${block.course ? `, ${block.course}` : ''}`;
const changed = (person: Person) => {
  client.setQueryData([`/people/${person.id}`], person);
  void refresh('/people?', '/school', '/activity', '/overview');
};

function useSchoolPlaces() {
  const { data } = useQuery<School>({ queryKey: ['/school'], staleTime: 60_000 });
  return useMemo(() => {
    const departments = data?.faculties.flatMap(faculty => faculty.departments) ?? [];
    return {
      departments: departments.map(row => ({ value: row.id as number | null, label: row.name })),
      classes: departments.flatMap(row =>
        row.classes.map(room => ({ value: room.id as number | null, label: `${row.name} ${room.year}${room.section}` }))
      )
    };
  }, [data]);
}

function useCodes() {
  const [codes, setCodes] = useState<SignInCodes | null>(null);
  const make = useMutation({
    mutationFn: (body: { ids: number[]; days: number }) => api.post<SignInCodes>('/people/codes', body),
    onSuccess: made => {
      setCodes(made);
      void refresh('/people', '/inbox', '/overview');
    },
    onError: fail
  });
  return { make, dialog: codes && <CodesDialog made={codes} onClose={() => setCodes(null)} /> };
}

function BlockDialog({ person, onClose }: { person: Person; onClose: () => void }) {
  const [form, setForm] = useState<{
    kind: keyof typeof BLOCKS;
    courseId: number | null;
    workId: number | null;
    reason: string;
    endsAt: string | null;
  }>({ kind: 'account', courseId: null, workId: null, reason: '', endsAt: null });
  const { data: courses = [] } = useQuery<CourseList>({ queryKey: ['/courses'] });
  const review = form.kind === 'review';
  const single = form.kind === 'quizzes' || form.kind === 'worksheets' || review;
  const { data: work } = useQuery<TeacherWork>({
    queryKey: [`/courses/${form.courseId}/work`],
    enabled: single && form.courseId !== null
  });
  const pieces = work?.items.filter(item => item.kind === (form.kind === 'worksheets' ? 'worksheet' : 'quiz')) ?? [];
  const own = person.courses.map(course => ({ value: course.id as number | null, label: course.title }));
  const items = own.length ? own : courses.map(course => ({ value: course.id as number | null, label: course.title }));
  const save = useMutation({
    mutationFn: () =>
      api.post<Person>(
        `/people/${person.id}/blocks`,
        form.kind === 'account'
          ? { kind: form.kind, reason: form.reason, endsAt: form.endsAt }
          : single
            ? form
            : { kind: form.kind, courseId: form.courseId, reason: form.reason, endsAt: form.endsAt }
      ),
    onSuccess: next => {
      changed(next);
      onClose();
    }
  });
  const errors = save.error instanceof ApiError ? save.error.fields : {};
  return (
    <Dialog
      open
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="gap-4">
        <DialogTitle className="text-[17px] font-semibold">
          {review ? `Check the quizzes of ${person.name}` : `Block ${person.name}`}
        </DialogTitle>
        <DialogDescription>
          {review
            ? 'They take quizzes as always. Each result waits until a teacher has looked at it. Only teachers read the reason.'
            : 'They read the reason when they try. Their work and grades stay.'}
        </DialogDescription>
        <Field label="What">
          {props => (
            <Choice
              id={props.id}
              value={form.kind}
              onChange={kind =>
                setForm({ ...form, kind, workId: null, courseId: kind === 'course' ? (items[0]?.value ?? null) : null })
              }
              items={Object.entries(BLOCKS)
                .filter(([value]) => value !== 'review' || person.role === 'student')
                .map(([value, label]) => ({ value: value as keyof typeof BLOCKS, label }))}
            />
          )}
        </Field>
        {form.kind !== 'account' && (
          <Field label="Where">
            {props => (
              <Choice
                id={props.id}
                value={form.courseId}
                onChange={courseId => setForm({ ...form, courseId, workId: null })}
                items={form.kind === 'course' ? items : [{ value: null, label: 'In every course' }, ...items]}
              />
            )}
          </Field>
        )}
        {single && form.courseId !== null && pieces.length > 0 && (
          <Field label="Which">
            {props => (
              <Choice
                id={props.id}
                value={form.workId}
                onChange={workId => setForm({ ...form, workId })}
                items={[
                  { value: null, label: form.kind === 'worksheets' ? 'Every worksheet' : 'Every quiz' },
                  ...pieces.map(item => ({ value: item.id as number | null, label: item.title }))
                ]}
              />
            )}
          </Field>
        )}
        <Field label="Reason" error={errors.reason}>
          {props => (
            <Input
              {...props}
              value={form.reason}
              maxLength={300}
              onChange={event => setForm({ ...form, reason: event.target.value })}
            />
          )}
        </Field>
        <Field label="Until" hint="Empty means until somebody lifts it." error={errors.endsAt}>
          {props => <WhenInput {...props} value={form.endsAt} onChange={endsAt => setForm({ ...form, endsAt })} />}
        </Field>
        {save.error && !Object.keys(errors).length && (
          <p role="alert" className="text-destructive">
            {messageOf(save.error)}
          </p>
        )}
        <Button
          size="lg"
          className="ml-auto flex w-fit"
          disabled={!form.reason.trim() || save.isPending || (form.kind === 'course' && !form.courseId)}
          onClick={() => save.mutate()}
        >
          {review ? 'Check them' : 'Block'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

interface Form {
  role: Role;
  name: string;
  title: string;
  number: string;
  email: string;
  departmentId: number | null;
  classId: number | null;
  extraMinutes: number;
}
function PersonForm({
  start,
  onSave,
  busy,
  error,
  submit,
  locked
}: {
  start: Form;
  onSave: (form: Form) => void;
  busy: boolean;
  error: unknown;
  submit: string;
  locked?: boolean;
}) {
  const [form, setForm] = useState(start);
  const places = useSchoolPlaces();
  const errors = error instanceof ApiError ? error.fields : {};
  const same = locked && JSON.stringify(form) === JSON.stringify(start);
  return (
    <form
      className="grid gap-4 md:grid-cols-2"
      onSubmit={event => {
        event.preventDefault();
        onSave(form);
      }}
    >
      <Field label="Name" error={errors.name}>
        {props => (
          <Input
            {...props}
            required
            autoFocus={!locked}
            value={form.name}
            onChange={event => setForm({ ...form, name: event.target.value })}
          />
        )}
      </Field>
      <Field label={form.role === 'student' ? 'Student number' : 'User name'} error={errors.number}>
        {props => (
          <Input
            {...props}
            required
            autoCapitalize="none"
            value={form.number}
            onChange={event => setForm({ ...form, number: event.target.value })}
          />
        )}
      </Field>
      <Field label="Role" error={errors.role}>
        {props => (
          <Choice id={props.id} value={form.role} onChange={role => setForm({ ...form, role })} items={ROLES} />
        )}
      </Field>
      <Field label="Email" error={errors.email}>
        {props => (
          <Input
            {...props}
            type="email"
            value={form.email}
            onChange={event => setForm({ ...form, email: event.target.value })}
            placeholder="None"
          />
        )}
      </Field>
      {form.role === 'student' ? (
        <Field label="Class">
          {props => (
            <Choice
              id={props.id}
              value={form.classId}
              onChange={classId => setForm({ ...form, classId })}
              items={[{ value: null, label: 'None' }, ...places.classes]}
            />
          )}
        </Field>
      ) : (
        <>
          <Field label="Department">
            {props => (
              <Choice
                id={props.id}
                value={form.departmentId}
                onChange={departmentId => setForm({ ...form, departmentId })}
                items={[{ value: null, label: 'None' }, ...places.departments]}
              />
            )}
          </Field>
          <Field label="Title">
            {props => (
              <Input
                {...props}
                value={form.title}
                onChange={event => setForm({ ...form, title: event.target.value })}
                placeholder="Prof."
              />
            )}
          </Field>
        </>
      )}
      {form.role === 'student' && (
        <Field label="Extra minutes in every quiz">
          {props => (
            <NumberInput
              {...props}
              min={0}
              max={600}
              value={form.extraMinutes}
              onChange={next => setForm({ ...form, extraMinutes: next ?? 0 })}
            />
          )}
        </Field>
      )}
      {Boolean(error) && !Object.keys(errors).length && (
        <p role="alert" className="text-destructive md:col-span-2">
          {messageOf(error)}
        </p>
      )}
      <div className="md:col-span-2">
        <Button type="submit" size="lg" disabled={busy || same} className={cn(!locked && 'ml-auto flex w-fit')}>
          {submit}
        </Button>
      </div>
    </form>
  );
}
const formOf = (person: Row | Person): Form => ({
  role: person.role,
  name: person.name,
  title: person.title,
  number: person.number,
  email: person.email ?? '',
  departmentId: person.classId ? null : person.departmentId,
  classId: person.classId,
  extraMinutes: person.extraMinutes
});

function NewPerson({ open, onClose }: { open: boolean; onClose: () => void }) {
  const codes = useCodes();
  const save = useMutation({
    mutationFn: (form: Form) =>
      api.post<Person>('/people', { ...form, title: form.role === 'student' ? '' : form.title }),
    onSuccess: person => {
      changed(person);
      onClose();
      codes.make.mutate({ ids: [person.id], days: 7 });
    }
  });
  return (
    <>
      <Dialog
        open={open}
        onOpenChange={next => {
          if (!next) onClose();
        }}
      >
        <DialogContent className="gap-4 sm:max-w-xl">
          <DialogTitle className="text-[17px] font-semibold">New person</DialogTitle>
          <DialogDescription>You get a code to hand over. They choose the password themselves.</DialogDescription>
          {open && (
            <PersonForm
              start={{
                role: 'student',
                name: '',
                title: '',
                number: '',
                email: '',
                departmentId: null,
                classId: null,
                extraMinutes: 0
              }}
              busy={save.isPending}
              error={save.error}
              onSave={form => save.mutate(form)}
              submit="Add and make a code"
            />
          )}
        </DialogContent>
      </Dialog>
      {codes.dialog}
    </>
  );
}

/** Everything about a person that stands in the panel next to the list. */
function Details({ id }: { id: number }) {
  const { data: person } = useQuery<Person>({ queryKey: [`/people/${id}`] });
  if (!person) return <Loading rows={6} className="p-0" />;
  return (
    <>
      <div className="mb-3 flex items-center gap-3">
        <Avatar name={person.name} picture={person.picture} className="size-10 text-[14px] md:size-10 md:text-[14px]" />
        <p className="min-w-0 text-[15px] leading-5 font-medium">
          {[person.title, person.name].filter(Boolean).join(' ')}
        </p>
      </div>
      <Facts
        items={[
          [
            'Number',
            <span key="n" className="truncate">
              {person.number}
            </span>
          ],
          ['Role', roleName(person.role)],
          [
            'Email',
            <span key="e" className="truncate" title={person.email ?? undefined}>
              {person.email ?? 'None'}
            </span>
          ],
          ['Belongs to', placeOf(person) || 'Nothing yet'],
          person.extraMinutes > 0 && ['Extra time', `${person.extraMinutes} minutes`],
          ['Seen', person.lastSeenAt ? moment(person.lastSeenAt) : 'Never']
        ]}
      />
      {person.blocks.map(block => (
        <p key={block.id} className="mt-3 rounded-md bg-muted px-3 py-2">
          <span className={cn('font-medium', block.kind !== 'review' && 'text-destructive')}>{blockText(block)}</span>
          <br />
          {block.reason}
        </p>
      ))}
      {person.courses.length > 0 && (
        <PanelSection title="Courses" count={person.courses.length}>
          {person.courses.map(course => (
            <Link
              key={course.id}
              to={`/courses/${course.id}`}
              className="flex h-11 items-center gap-2 text-soft hover:text-foreground md:h-7"
            >
              <CourseIcon course={course} />
              <span className="truncate">{course.title}</span>
            </Link>
          ))}
        </PanelSection>
      )}
    </>
  );
}

const STATES = [
  { value: 'active', label: 'Signed in before' },
  { value: 'unused', label: 'Never signed in' },
  { value: 'noway', label: 'No password or code' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'closed', label: 'Closed' }
];

export function People() {
  const phone = usePhone();
  const beside = usePanelOpen();
  const places = useSchoolPlaces();
  const [params, setParams] = useSearchParams();
  const groups = useMemo(
    () => [
      {
        key: 'role',
        label: 'Role',
        items: ROLES.map(role => ({ value: role.value as string, label: `${role.label}s` }))
      },
      { key: 'state', label: 'Account', items: STATES },
      {
        key: 'department',
        label: 'Department',
        items: places.departments.map(row => ({ value: String(row.value), label: row.label }))
      },
      {
        key: 'class',
        label: 'Class',
        items: places.classes.map(row => ({ value: String(row.value), label: row.label }))
      }
    ],
    [places]
  );
  const choices = useChoices(groups);
  const page = Number(params.get('page')) || 1;
  const search = new URLSearchParams({
    q: choices.query,
    page: String(page),
    ...Object.fromEntries(
      Object.entries(choices.chosen)
        .filter(([, list]) => list.length)
        .map(([key, list]) => [key, list.join('~')])
    )
  });
  const { data, error, refetch, isPlaceholderData } = useQuery<PeoplePage>({
    queryKey: [`/people?${search}`],
    placeholderData: old => old
  });
  const filters = { ...choices, counts: data?.counts ?? {}, total: data?.total ?? 0 };
  const [chosen, setChosen] = useState<number | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [adding, setAdding] = useState(false);
  const [moving, setMoving] = useState<number | null>(null);
  const codes = useCodes();
  const bulk = useMutation({
    mutationFn: (patch: object) => api.patch('/people', { ids: [...picked], patch }),
    onSuccess: () => {
      toast.success(`${picked.size} ${picked.size === 1 ? 'person' : 'people'} changed.`);
      setPicked(new Set());
      void refresh('/people', '/school', '/overview');
    },
    onError: fail
  });
  const selected = data?.items.find(row => row.id === chosen) ?? data?.items[0];
  const turn = (to: number) =>
    setParams(old => {
      const next = new URLSearchParams(old);
      if (to > 1) next.set('page', String(to));
      else next.delete('page');
      return next;
    });
  const pick = (id: number) =>
    setPicked(old => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const all = Boolean(data?.items.length) && data!.items.every(row => picked.has(row.id));

  return (
    <Page
      title="People"
      note={<span className="max-md:hidden">{data?.total}</span>}
      actions={
        <>
          <Button variant="secondary" asChild className="max-md:hidden">
            <Link to="/import?kind=people">
              <FileInput />
              Read in
            </Link>
          </Button>
          <Button onClick={() => setAdding(true)}>
            <Plus />
            Person
          </Button>
          <AccountButton />
        </>
      }
      toolbar={
        <>
          <SearchBox filters={filters} label="Name, number or email" />
          <FilterButton filters={filters} />
          <FilterChips filters={filters} className="hidden md:flex" />
        </>
      }
      panel={
        choices.open
          ? {
              title: 'Filter',
              content: <FilterPanel filters={filters} />,
              footer: <FilterFooter filters={filters} what={filters.total === 1 ? 'person' : 'people'} />,
              close: () => choices.setOpen(false)
            }
          : selected && beside
            ? {
                title: 'Person',
                content: <Details key={selected.id} id={selected.id} />,
                footer: (
                  <div className="flex gap-1.5">
                    <Button asChild>
                      <Link to={`/people/${selected.id}`}>Open</Link>
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={codes.make.isPending || !selected.active}
                      onClick={() => codes.make.mutate({ ids: [selected.id], days: 1 })}
                    >
                      <KeyRound />
                      Code
                    </Button>
                  </div>
                )
              }
            : undefined
      }
    >
      <FilterChips filters={filters} className="px-5 pb-2 md:hidden" />
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading rows={12} />
      ) : !data.items.length ? (
        <Empty
          title="Nobody fits"
          action={
            <Button variant="secondary" onClick={choices.clear}>
              Clear the filters
            </Button>
          }
        />
      ) : (
        <div className={cn('pb-24 transition-opacity', isPlaceholderData && 'opacity-60')}>
          <div className="mx-5 hidden h-8 items-center gap-3 border-t border-input text-xs text-muted-foreground md:flex">
            <Tick
              on={all}
              label="Choose everybody on this page"
              onClick={() =>
                setPicked(old => {
                  const next = new Set(old);
                  for (const row of data.items)
                    if (all) next.delete(row.id);
                    else next.add(row.id);
                  return next;
                })
              }
            />
            <span className="flex-1 pl-8">Name</span>
            <span className="w-32">Number</span>
            <span className="w-20">Role</span>
            <span className="hidden w-40 lg:block">Belongs to</span>
            <span className="w-20 text-right">Seen</span>
          </div>
          {data.items.map(row => {
            const on = beside && !choices.open && row.id === selected?.id;
            return (
              <div
                key={row.id}
                className={cn(
                  'group relative mx-2 flex h-[62px] items-center gap-3 rounded-md px-3 md:h-[41px]',
                  picked.has(row.id) ? 'bg-accent' : on ? 'bg-accent/70' : 'hover:bg-muted',
                  !row.active && 'text-muted-foreground'
                )}
              >
                {!phone && <Tick on={picked.has(row.id)} label={`Choose ${row.name}`} onClick={() => pick(row.id)} />}
                <Avatar name={row.name} picture={row.picture} className="md:size-5 md:text-[8.5px]" />
                <span className="min-w-0 flex-1">
                  <Link
                    to={`/people/${row.id}`}
                    onClick={event => {
                      if (beside && !on && !event.metaKey && !event.ctrlKey) {
                        event.preventDefault();
                        setChosen(row.id);
                      }
                    }}
                    className="block truncate font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
                  >
                    {row.name}
                  </Link>
                  <span className="block truncate text-[13px] text-muted-foreground md:hidden">
                    {[roleName(row.role), placeOf(row)].filter(Boolean).join(', ')}
                  </span>
                </span>
                <span className="hidden w-32 truncate font-mono text-xs text-muted-foreground md:block">
                  {row.number}
                </span>
                <span className="hidden w-20 text-muted-foreground md:block">{roleName(row.role)}</span>
                <span className="hidden w-40 truncate text-muted-foreground lg:block">{placeOf(row)}</span>
                <span
                  className={cn(
                    'shrink-0 text-right md:w-20',
                    row.blocked && row.active ? 'font-medium text-destructive' : 'text-muted-foreground'
                  )}
                >
                  {stateOf(row)}
                </span>
              </div>
            );
          })}
          {data.pages > 1 && (
            <nav aria-label="Pages" className="mx-5 mt-2 flex items-center gap-1 border-t pt-2">
              <span className="text-muted-foreground">
                {(page - 1) * 50 + 1} to {Math.min(page * 50, data.total)} of {data.total}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto"
                aria-label="Page before"
                disabled={page < 2}
                onClick={() => turn(page - 1)}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next page"
                disabled={page >= data.pages}
                onClick={() => turn(page + 1)}
              >
                <ChevronRight />
              </Button>
            </nav>
          )}
        </div>
      )}
      <AnimatePresence>
        {picked.size > 0 && (
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
            className="pointer-events-none sticky bottom-4 flex justify-center"
          >
            <div
              role="toolbar"
              aria-label="Chosen people"
              className="pointer-events-auto flex items-center gap-1 rounded-xl bg-popover p-1.5 pl-4 shadow-pop"
            >
              <span className="mr-2 font-medium">{picked.size} chosen</span>
              <Button
                variant="ghost"
                disabled={codes.make.isPending}
                onClick={() => codes.make.mutate({ ids: [...picked], days: 7 })}
              >
                <KeyRound />
                {codes.make.isPending ? 'Making codes' : 'Codes'}
              </Button>
              <Choice
                label="Move to a class"
                value={moving}
                onChange={classId => {
                  setMoving(null);
                  if (classId !== null) bulk.mutate({ classId });
                }}
                items={[{ value: null, label: 'Move to a class' }, ...places.classes]}
                className="w-44 bg-transparent shadow-none data-[size=default]:h-7"
              />
              <Button variant="ghost" onClick={() => bulk.mutate({ active: false })}>
                Close
              </Button>
              <Button variant="ghost" onClick={() => bulk.mutate({ active: true })}>
                Open
              </Button>
              <Button variant="ghost" size="icon" aria-label="Choose nobody" onClick={() => setPicked(new Set())}>
                <X />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <NewPerson open={adding} onClose={() => setAdding(false)} />
      {codes.dialog}
    </Page>
  );
}

const Tick = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={on}
    aria-label={label}
    onClick={onClick}
    className={cn(
      'relative z-10 grid size-4 shrink-0 place-items-center rounded-sm outline-none before:absolute before:-inset-2.5 focus-visible:ring-2 focus-visible:ring-ring',
      on ? 'bg-primary text-primary-foreground' : 'bg-card shadow-[inset_0_0_0_1.5px_var(--faint)]'
    )}
  >
    <Check strokeWidth={3} className={cn('size-3 transition-transform duration-200 ease-spring', !on && 'scale-0')} />
  </button>
);

/** Takes somebody out for good. The number has to be typed in, because nothing brings this back except a backup. */
function EraseDialog({ person, onClose }: { person: Person; onClose: () => void }) {
  const navigate = useNavigate();
  const [form, setForm] = useState<{ number: string; keep: 'points' | 'nothing' }>({ number: '', keep: 'points' });
  const erase = useMutation({
    mutationFn: () => api.post<{ days: number }>(`/people/${person.id}/erase`, form),
    onSuccess: ({ days }) => {
      void navigate('/people');
      void refresh('/');
      toast.success(days ? `Erased. Backups still hold the data for ${days} days.` : 'Erased.', { duration: 10_000 });
    }
  });
  const errors = erase.error instanceof ApiError ? erase.error.fields : {};
  return (
    <Dialog
      open
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="gap-4">
        <DialogTitle className="text-[17px] font-semibold">Erase {person.name}</DialogTitle>
        <DialogDescription>
          Name, number, email, answers, texts, files and messages go for good. Download the data first if the school has
          to keep something.
        </DialogDescription>
        <form
          className="space-y-4"
          onSubmit={event => {
            event.preventDefault();
            erase.mutate();
          }}
        >
          <Field
            label="What stays"
            hint={
              form.keep === 'points'
                ? 'Averages of the courses do not change.'
                : 'Also the points go, and averages of the courses change.'
            }
          >
            {props => (
              <Choice
                id={props.id}
                value={form.keep}
                onChange={keep => setForm({ ...form, keep })}
                items={[
                  { value: 'points', label: 'Points, without the name' },
                  { value: 'nothing', label: 'Nothing at all' }
                ]}
              />
            )}
          </Field>
          <Field label={`Type ${person.number} to go on`} error={errors.number}>
            {props => (
              <Input
                {...props}
                autoComplete="off"
                autoCapitalize="none"
                value={form.number}
                onChange={event => setForm({ ...form, number: event.target.value })}
              />
            )}
          </Field>
          {erase.error && !Object.keys(errors).length && (
            <p role="alert" className="text-destructive">
              {messageOf(erase.error)}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            variant="destructive"
            className="ml-auto flex w-fit"
            disabled={form.number.trim().toLowerCase() !== person.number.toLowerCase() || erase.isPending}
          >
            Erase for good
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PersonPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { data: person, error, refetch } = useQuery<Person>({ queryKey: [`/people/${id}`] });
  const { data: log } = useQuery<ActivityPage>({ queryKey: [`/activity?target=person&targetId=${id}`] });
  const [blocking, setBlocking] = useState(false);
  const [erasing, setErasing] = useState(false);
  const codes = useCodes();
  const done = (next: Person) => {
    changed(next);
    void refresh('/activity');
  };
  const save = useMutation({
    mutationFn: (form: Form | { active: boolean } | { picture: null }) => api.patch<Person>(`/people/${id}`, form),
    onSuccess: next => {
      done(next);
      toast.success('Saved.');
    }
  });
  const lift = useMutation({
    mutationFn: (block: number) => api.delete<Person>(`/people/${id}/blocks/${block}`),
    onSuccess: done,
    onError: fail
  });
  const out = useMutation({
    mutationFn: () => api.delete(`/people/${id}/devices`),
    onSuccess: () => {
      void refresh(`/people/${id}`);
      toast('Signed out everywhere.');
    },
    onError: fail
  });
  const erase = useMutation({
    mutationFn: () => api.delete(`/people/${id}`),
    onSuccess: () => {
      void refresh('/people?', '/school');
      void navigate('/people');
    },
    onError: fail
  });
  if (error)
    return (
      <Page title="Person" back="/people">
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (!person)
    return (
      <Page title="Person" back="/people">
        <Loading shape="form" />
      </Page>
    );
  return (
    <Page
      title={person.name}
      back="/people"
      crumbs={[{ label: 'People', to: '/people' }, { label: person.name }]}
      note={!person.active ? 'Closed' : undefined}
      actions={
        <Button
          variant="secondary"
          disabled={!person.active || codes.make.isPending}
          onClick={() => codes.make.mutate({ ids: [id], days: 1 })}
        >
          <KeyRound />
          Sign-in code
        </Button>
      }
      panel={{ title: 'Person', content: <Details id={id} /> }}
    >
      <div className="mx-auto max-w-[760px] px-5 pt-6 pb-10 md:px-8">
        <h2 className="mb-5 text-[24px] leading-8 font-medium tracking-[-0.025em] max-md:hidden">{person.name}</h2>
        <PersonForm
          key={JSON.stringify(formOf(person))}
          start={formOf(person)}
          locked
          busy={save.isPending}
          error={save.error}
          onSave={form => save.mutate(form)}
          submit="Save"
        />
        <section className="mt-8 border-t border-input pt-3">
          <h3 className="font-medium">Access</h3>
          <Toggle
            label="The account is open"
            hint="A closed account cannot sign in. Everything in it stays."
            checked={person.active}
            onChange={active => save.mutate({ active })}
          />
          {person.blocks.map(block => (
            <div key={block.id} className="mt-2 flex items-center gap-3 rounded-lg bg-muted px-3.5 py-2.5">
              <p className="min-w-0 flex-1">
                <span className="font-medium">{blockText(block)}</span>
                <span className="block text-soft">
                  {block.reason}
                  {block.endsAt ? `, until ${moment(block.endsAt)}` : ''}
                </span>
              </p>
              <Button variant="secondary" onClick={() => lift.mutate(block.id)}>
                {block.kind === 'review' ? 'Stop' : 'Lift'}
              </Button>
            </div>
          ))}
          {person.picture && (
            <p className="mt-2 flex items-center gap-3">
              <Avatar name={person.name} picture={person.picture} className="size-9 md:size-9" />
              <span className="text-soft">This picture was added by {person.name}.</span>
              <Button variant="ghost" className="ml-auto" onClick={() => save.mutate({ picture: null })}>
                Take it away
              </Button>
            </p>
          )}
          {person.role !== 'admin' && (
            <Button variant="ghost" className="mt-1.5 -ml-4 md:-ml-3.5" onClick={() => setBlocking(true)}>
              <Plus />
              Block something{person.role === 'student' && ', or check quizzes'}
            </Button>
          )}
        </section>
        <section className="mt-6 border-t border-input pt-3">
          <div className="flex items-center">
            <h3 className="font-medium">Devices</h3>
            {person.devices.length > 0 && (
              <Button variant="ghost" className="ml-auto" onClick={() => out.mutate()}>
                <LogOut />
                Sign out everywhere
              </Button>
            )}
          </div>
          {person.devices.length ? (
            <ul>
              {person.devices.map(device => (
                <li key={device.id} className="flex h-11 items-center border-b md:h-9">
                  {deviceName(device.device)}
                  <span className="ml-auto text-muted-foreground">{ago(device.lastSeenAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted-foreground">Not signed in anywhere.</p>
          )}
        </section>
        <section className="mt-6 border-t border-input pt-3">
          <h3 className="font-medium">Personal data</h3>
          <p className="mt-1 text-muted-foreground">
            For somebody who asks what is stored about them, or wants it to be gone.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Button variant="secondary" asChild>
              <a href={`/api/people/${id}/export`} download>
                <Download />
                Download everything
              </a>
            </Button>
            <Button variant="destructive" onClick={() => setErasing(true)}>
              Erase
            </Button>
          </div>
        </section>
        <section className="mt-6 border-t border-input pt-3">
          <h3 className="font-medium">What happened</h3>
          {log?.items.length ? (
            <ul>
              {log.items.map(row => (
                <li key={row.id} className="border-b py-2.5">
                  <p className="flex gap-3">
                    <span className="min-w-0 flex-1">
                      <b className="font-medium">{row.actor ?? 'Somebody who left'}</b> {sentence(row)}
                    </span>
                    <span className="text-muted-foreground">{ago(row.at)}</span>
                  </p>
                  <Change row={row} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted-foreground">Nothing yet.</p>
          )}
        </section>
        {!person.lastSeenAt && !person.courses.length && (
          <Button
            variant="destructive"
            className="mt-8"
            disabled={erase.isPending}
            onClick={() => {
              if (confirm(`Delete ${person.name}?`)) erase.mutate();
            }}
          >
            <Trash2 />
            Delete this person
          </Button>
        )}
      </div>
      {erasing && <EraseDialog person={person} onClose={() => setErasing(false)} />}
      {blocking && <BlockDialog person={person} onClose={() => setBlocking(false)} />}
      {codes.dialog}
    </Page>
  );
}
