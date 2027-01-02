'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from '@/lib/router';
import { toast } from 'sonner';
import { NumberInput } from '@/components/app/controls';
import { Field } from '@/components/app/field';
import { Page } from '@/components/app/page';
import { AccountButton } from '@/components/app/shell';
import { Empty, Failed, Loading } from '@/components/app/state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, ApiError, messageOf, refresh } from '@/lib/api';
import { daysFromNow, readDay, shortDay } from '@/lib/time';
import type { School } from '@/lib/types';
import { cn } from '@/lib/utils';

type Edit =
  | { what: 'faculties'; id?: number; name: string }
  | { what: 'departments'; id?: number; facultyId: number; name: string }
  | { what: 'classes'; id?: number; departmentId: number; year: number | null; section: string; used?: number }
  | { what: 'terms'; id?: number; name: string; startsOn: string; endsOn: string };
const WORD = { faculties: 'faculty', departments: 'department', classes: 'class', terms: 'term' } as const;

/** One small form for all four, because each of them is a name and little more. */
function EditDialog({ start, onClose }: { start: Edit; onClose: () => void }) {
  const [form, setForm] = useState(start);
  const reload = () => {
    void refresh('/school', '/courses', '/people', '/overview');
    onClose();
  };
  const save = useMutation({
    mutationFn: () => {
      const { what, id, ...body } = form;
      return id ? api.patch(`/${what}/${id}`, body) : api.post(`/${what}`, body);
    },
    onSuccess: reload
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/${form.what}/${form.id}`),
    onSuccess: reload,
    onError: error => toast.error(messageOf(error))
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
          {form.id ? 'Change the' : 'New'} {WORD[form.what]}
        </DialogTitle>
        <DialogDescription className="sr-only">Fill in the form.</DialogDescription>
        <form
          className="space-y-4"
          onSubmit={event => {
            event.preventDefault();
            save.mutate();
          }}
        >
          {form.what === 'classes' ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Year" error={errors.year}>
                {props => (
                  <NumberInput
                    {...props}
                    required
                    autoFocus
                    min={1}
                    max={10}
                    value={form.year}
                    onChange={year => setForm({ ...form, year })}
                  />
                )}
              </Field>
              <Field label="Section" error={errors.section}>
                {props => (
                  <Input
                    {...props}
                    required
                    value={form.section}
                    onChange={event => setForm({ ...form, section: event.target.value })}
                    placeholder="A"
                  />
                )}
              </Field>
            </div>
          ) : (
            <Field label="Name" error={errors.name}>
              {props => (
                <Input
                  {...props}
                  required
                  autoFocus
                  value={form.name}
                  onChange={event => setForm({ ...form, name: event.target.value })}
                  placeholder={form.what === 'terms' ? 'Spring term' : undefined}
                />
              )}
            </Field>
          )}
          {form.what === 'terms' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="First day" error={errors.startsOn}>
                {props => (
                  <Input
                    {...props}
                    type="date"
                    required
                    value={form.startsOn}
                    onChange={event => setForm({ ...form, startsOn: event.target.value })}
                    className="dark:[color-scheme:dark]"
                  />
                )}
              </Field>
              <Field label="Last day" error={errors.endsOn}>
                {props => (
                  <Input
                    {...props}
                    type="date"
                    required
                    value={form.endsOn}
                    onChange={event => setForm({ ...form, endsOn: event.target.value })}
                    className="dark:[color-scheme:dark]"
                  />
                )}
              </Field>
            </div>
          )}
          {save.error && !Object.keys(errors).length && (
            <p role="alert" className="text-destructive">
              {messageOf(save.error)}
            </p>
          )}
          <div className="flex gap-2">
            {form.id && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="-ml-2 md:size-8"
                aria-label={`Delete this ${WORD[form.what]}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate()}
              >
                <Trash2 />
              </Button>
            )}
            <Button type="submit" size="lg" className="ml-auto" disabled={save.isPending}>
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function SchoolPage() {
  const { data, error, refetch } = useQuery<School>({ queryKey: ['/school'] });
  const [edit, setEdit] = useState<Edit | null>(null);
  const begin = useMutation({
    mutationFn: (id: number) => api.post(`/terms/${id}/current`),
    onSuccess: () => refresh('/school', '/courses', '/my/', '/overview'),
    onError: failure => toast.error(messageOf(failure))
  });
  if (error)
    return (
      <Page title="School">
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (!data)
    return (
      <Page title="School">
        <Loading rows={10} />
      </Page>
    );
  const head = (title: string, button: React.ReactNode) => (
    <div className="flex h-11 items-center border-t border-input md:h-10">
      <h2 className="font-medium">{title}</h2>
      <span className="ml-auto">{button}</span>
    </div>
  );
  return (
    <Page title="School" actions={<AccountButton />}>
      <div className="mx-auto max-w-[1000px] px-5 pt-3 pb-12 md:px-8 md:pt-6">
        {head(
          'Terms',
          <Button variant="ghost" onClick={() => setEdit({ what: 'terms', name: '', startsOn: '', endsOn: '' })}>
            <Plus />
            Term
          </Button>
        )}
        {!data.terms.length && <Empty title="No term yet">Courses belong to a term, so start here.</Empty>}
        <ul className="mb-8">
          {data.terms.map(term => {
            const all = daysFromNow(readDay(term.endsOn), readDay(term.startsOn)) || 1;
            const share = Math.min(1, Math.max(0, -daysFromNow(readDay(term.startsOn)) / all));
            return (
              <li key={term.id} className="flex min-h-14 items-center gap-x-4 border-b py-2 md:min-h-11">
                <button
                  className="w-28 shrink-0 truncate py-3 text-left md:w-44 md:py-0 font-medium outline-none hover:underline focus-visible:underline"
                  onClick={() =>
                    setEdit({
                      what: 'terms',
                      id: term.id,
                      name: term.name,
                      startsOn: term.startsOn,
                      endsOn: term.endsOn
                    })
                  }
                >
                  {term.name}
                </button>
                <span className="text-muted-foreground">
                  {shortDay(readDay(term.startsOn))} to {shortDay(readDay(term.endsOn))}{' '}
                  {readDay(term.endsOn).getFullYear()}
                </span>
                {term.current && (
                  <span
                    role="img"
                    aria-label={`${Math.round(share * 100)}% of the term is over`}
                    className="hidden h-1.5 w-32 overflow-hidden rounded-full bg-accent md:block"
                  >
                    <i className="block h-full rounded-full bg-brand" style={{ width: `${share * 100}%` }} />
                  </span>
                )}
                <span className="ml-auto text-muted-foreground max-md:hidden">
                  {term.courses} {term.courses === 1 ? 'course' : 'courses'}
                </span>
                {term.current ? (
                  <span className="ml-auto text-right md:ml-0 md:w-24">Running</span>
                ) : (
                  <span className="ml-auto flex justify-end md:ml-0 md:w-24">
                    <Button
                      variant="ghost"
                      className="-mr-4 md:-mr-3.5"
                      disabled={begin.isPending}
                      onClick={() => begin.mutate(term.id)}
                    >
                      Start
                    </Button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {head(
          'Faculties',
          <Button variant="ghost" onClick={() => setEdit({ what: 'faculties', name: '' })}>
            <Plus />
            Faculty
          </Button>
        )}
        {!data.faculties.length && (
          <Empty title="No faculties yet">
            Departments and classes help to find people, and a whole class joins a course in one step.
          </Empty>
        )}
        {data.faculties.map(faculty => (
          <section key={faculty.id} className="mb-5">
            <div className="flex h-12 items-center border-b md:h-10">
              <button
                className="truncate py-3 text-[15px] font-medium outline-none md:py-0 hover:underline focus-visible:underline"
                onClick={() => setEdit({ what: 'faculties', id: faculty.id, name: faculty.name })}
              >
                {faculty.name}
              </button>
              <Button
                variant="ghost"
                className="ml-auto"
                onClick={() => setEdit({ what: 'departments', facultyId: faculty.id, name: '' })}
              >
                <Plus />
                Department
              </Button>
            </div>
            {faculty.departments.map(department => (
              <div key={department.id} className="border-b py-2.5 md:flex md:min-h-12 md:items-center md:gap-4 md:py-2">
                <p className="flex items-center gap-2 md:w-[380px] md:shrink-0">
                  <button
                    className="truncate text-left outline-none hover:underline focus-visible:underline"
                    onClick={() =>
                      setEdit({ what: 'departments', id: department.id, facultyId: faculty.id, name: department.name })
                    }
                  >
                    {department.name}
                  </button>
                  <Link
                    to={`/people?department=${department.id}`}
                    className="ml-auto shrink-0 text-muted-foreground hover:text-foreground hover:underline"
                  >
                    {department.students} {department.students === 1 ? 'student' : 'students'}, {department.teachers}{' '}
                    {department.teachers === 1 ? 'teacher' : 'teachers'}
                  </Link>
                </p>
                <ul className="flex flex-wrap items-center gap-1.5 max-md:mt-2">
                  {department.classes.map(room => (
                    <li key={room.id}>
                      <button
                        className={cn(
                          'flex h-10 items-center gap-2 rounded-md bg-muted px-3 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring md:h-7 md:px-2.5'
                        )}
                        onClick={() =>
                          setEdit({
                            what: 'classes',
                            id: room.id,
                            departmentId: department.id,
                            year: room.year,
                            section: room.section
                          })
                        }
                      >
                        <b className="font-medium">
                          {room.year}
                          {room.section}
                        </b>
                        <span className="text-muted-foreground">{room.students}</span>
                      </button>
                    </li>
                  ))}
                  <li>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Add a class to ${department.name}`}
                      onClick={() => setEdit({ what: 'classes', departmentId: department.id, year: 1, section: '' })}
                    >
                      <Plus />
                    </Button>
                  </li>
                </ul>
                <span className="shrink-0 text-muted-foreground max-md:mt-2 max-md:block md:ml-auto">
                  {department.courses} {department.courses === 1 ? 'course' : 'courses'} this term
                </span>
              </div>
            ))}
          </section>
        ))}
      </div>
      {edit && <EditDialog start={edit} onClose={() => setEdit(null)} />}
    </Page>
  );
}
