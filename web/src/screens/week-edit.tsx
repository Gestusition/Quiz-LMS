'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Clock, GripVertical, Link2, Paperclip, Plus, Trash2, X } from 'lucide-react';
import { Reorder, useDragControls } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from '@/lib/router';
import { toast } from 'sonner';
import { Choice, DraftState, Quiet, WhenInput } from '@/components/app/controls';
import { Field } from '@/components/app/field';
import { CourseIcon, Ring } from '@/components/app/glyphs';
import { NewWork } from '@/components/app/new-work';
import { Page } from '@/components/app/page';
import { Prose } from '@/components/app/prose';
import { KIND } from '@/components/app/work-row';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PictureTextarea } from '@/components/app/picture';
import { useDraft } from '@/hooks/use-draft';
import { api, client, messageOf, refresh } from '@/lib/api';
import { due, moment } from '@/lib/time';
import type { Course, TeacherWork, Week } from '@/lib/types';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { iconFor, size } from './week';
import { workState } from './work-edit';

type Material = Week['materials'][number];
const fail = (error: unknown) => {
  toast.error(messageOf(error));
};

/** When students see a material, in a few words. Nothing when it is always there. */
const timesOf = ({ opensAt, closesAt }: Material) =>
  [opensAt && `from ${due(opensAt)}`, closesAt && `until ${due(closesAt)}`].filter(Boolean).join(' ');

function MaterialRow({
  material,
  onRemove,
  onRename,
  onTimes
}: {
  material: Material;
  onRemove: () => void;
  onRename: (title: string) => void;
  onTimes: () => void;
}) {
  const drag = useDragControls();
  const [title, setTitle] = useState(material.title);
  const Icon = iconFor(material);
  return (
    <Reorder.Item
      as="li"
      value={material}
      dragListener={false}
      dragControls={drag}
      className="group flex h-12 items-center gap-2 bg-card select-none max-md:border-b md:-mx-2 md:h-9 md:rounded-md md:px-2 md:hover:bg-muted"
    >
      <span
        onPointerDown={event => drag.start(event)}
        className="-ml-1 cursor-grab touch-none p-1 text-faint active:cursor-grabbing"
      >
        <GripVertical className="size-4 md:size-3.5" />
      </span>
      <a
        href={material.kind === 'link' ? material.url! : `/api/files/${material.fileId}`}
        target="_blank"
        rel="noreferrer"
        aria-label={`Open ${material.title}`}
        className="text-muted-foreground hover:text-foreground"
      >
        <Icon className="size-[19px] md:size-4" />
      </a>
      <input
        aria-label="Title of the material"
        value={title}
        onChange={event => setTitle(event.target.value)}
        onBlur={() => {
          if (title.trim() && title !== material.title) onRename(title);
          else setTitle(material.title);
        }}
        onKeyDown={event => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        className="h-full min-w-0 flex-1 bg-transparent font-medium outline-none"
      />
      <span className="shrink-0 text-muted-foreground">
        {material.detail || (material.bytes ? size(material.bytes) : '')}
      </span>
      {timesOf(material) && <span className="shrink-0 text-muted-foreground max-md:hidden">{timesOf(material)}</span>}
      <Button
        variant="ghost"
        size="icon"
        className={cn(!timesOf(material) && 'md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100')}
        aria-label={`When students see ${material.title}`}
        title={timesOf(material) ? `Students see it ${timesOf(material)}` : 'Choose when students see it'}
        onClick={onTimes}
      >
        <Clock />
      </Button>
      <Button variant="ghost" size="icon" aria-label={`Remove ${material.title}`} onClick={onRemove}>
        <X />
      </Button>
    </Reorder.Item>
  );
}

export function WeekEdit({ week }: { week: Week }) {
  const navigate = useNavigate();
  const picker = useRef<HTMLInputElement>(null);
  const { data: course } = useQuery<Course>({ queryKey: [`/courses/${week.courseId}`] });
  const { data: work } = useQuery<TeacherWork>({ queryKey: [`/courses/${week.courseId}/work`] });
  const [items, setItems] = useState(week.materials);
  useEffect(() => {
    setItems(week.materials);
  }, [week.materials]);
  const [link, setLink] = useState<{ title: string; url: string } | null>(null);
  const [making, setMaking] = useState(false);
  const [asking, setAsking] = useState(false);
  const [writing, setWriting] = useState(false);
  const [over, setOver] = useState(false);

  const keep = (next: Week) => {
    client.setQueryData([`/weeks/${week.id}`], next);
    void client.invalidateQueries({ queryKey: [`/courses/${week.courseId}`] });
  };
  const { title, summary, body, startsOn, endsOn, opensAt } = week;
  const form = useDraft({ title, summary, body, startsOn, endsOn, opensAt }, async next =>
    keep(await api.patch<Week>(`/weeks/${week.id}`, next))
  );
  const { draft, change } = form;
  const upload = useMutation({
    mutationFn: (files: File[]) => {
      const data = new FormData();
      files.forEach(file => data.append('files', file));
      return api.post<Week>(`/weeks/${week.id}/files`, data);
    },
    onSuccess: keep,
    onError: fail
  });
  const addLink = useMutation({
    mutationFn: (value: { title: string; url: string }) => api.post<Week>(`/weeks/${week.id}/links`, value),
    onSuccess: next => {
      keep(next);
      setLink(null);
    },
    onError: fail
  });
  const rename = useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) => api.patch<Week>(`/materials/${id}`, { title: name }),
    onSuccess: keep,
    onError: fail
  });
  const drop = useMutation({
    mutationFn: (id: number) => api.delete(`/materials/${id}`),
    onMutate: id => setItems(old => old.filter(item => item.id !== id)),
    onSettled: () => refresh(`/weeks/${week.id}`, `/courses/${week.courseId}`),
    onError: fail
  });
  const [times, setTimes] = useState<{
    id: number;
    title: string;
    opensAt: string | null;
    closesAt: string | null;
  } | null>(null);
  const time = useMutation({
    mutationFn: ({ id, opensAt: from, closesAt: until }: NonNullable<typeof times>) =>
      api.patch<Week>(`/materials/${id}`, { opensAt: from, closesAt: until }),
    onSuccess: next => {
      keep(next);
      setTimes(null);
    },
    onError: fail
  });
  const order = useMutation({
    mutationFn: (ids: number[]) => api.put(`/weeks/${week.id}/materials/order`, { ids }),
    onError: fail
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/weeks/${week.id}`),
    onSuccess: () => {
      void refresh('/courses', '/weeks/');
      void navigate(`/courses/${week.courseId}`, { replace: true });
    },
    onError: fail
  });

  const index = course?.weeks.findIndex(other => other.id === week.id) ?? -1;
  const jump = (to: number, label: string, icon: React.ReactNode) => {
    const target = course?.weeks[to];
    return target ? (
      <Button variant="ghost" size="icon" asChild>
        <Link to={`/weeks/${target.id}`} aria-label={label}>
          {icon}
        </Link>
      </Button>
    ) : (
      <Button variant="ghost" size="icon" disabled aria-label={label}>
        {icon}
      </Button>
    );
  };
  const open = draft.opensAt !== null && Date.parse(draft.opensAt) <= Date.now();
  const mine = work?.items.filter(item => item.weekId === week.id) ?? [];
  const shown = draft.opensAt === null ? 'never' : open ? 'now' : 'later';
  return (
    <Page
      title={`Week ${week.number}`}
      note={<span className="md:hidden">{course?.title}</span>}
      back={`/courses/${week.courseId}`}
      place={{ courseId: week.courseId, weekId: week.id }}
      crumbs={[
        { label: course?.title ?? '', to: `/courses/${week.courseId}`, icon: course && <CourseIcon course={course} /> },
        { label: `Week ${week.number}` }
      ]}
      actions={
        <>
          <span className="hidden text-muted-foreground lg:block">
            {open
              ? 'Students see it'
              : draft.opensAt
                ? `Students see it from ${moment(draft.opensAt)}`
                : 'Only teachers see it'}
          </span>
          {!open && <Button onClick={() => change({ opensAt: new Date().toISOString() })}>Show now</Button>}
          <span className="flex max-md:hidden">
            {jump(index - 1, 'Week before', <ChevronUp />)}
            {jump(index + 1, 'Week after', <ChevronDown />)}
          </span>
        </>
      }
      panel={{
        title: 'Week',
        content: (
          <div className="space-y-3.5">
            <Field label="Students see it">
              {props => (
                <Choice
                  id={props.id}
                  value={shown}
                  onChange={next =>
                    change({
                      opensAt:
                        next === 'never'
                          ? null
                          : next === 'now'
                            ? new Date().toISOString()
                            : new Date(
                                Math.max(Date.now() + 86_400_000, Date.parse(`${draft.startsOn}T08:00:00`))
                              ).toISOString()
                    })
                  }
                  items={[
                    { value: 'now', label: 'Now' },
                    { value: 'later', label: 'From a date on' },
                    { value: 'never', label: 'Not yet' }
                  ]}
                />
              )}
            </Field>
            {shown === 'later' && (
              <Field label="From">
                {props => <WhenInput {...props} value={draft.opensAt} onChange={next => change({ opensAt: next })} />}
              </Field>
            )}
            <Field label="First day">
              {props => (
                <Input
                  {...props}
                  type="date"
                  value={draft.startsOn}
                  onChange={event => {
                    if (event.target.value) change({ startsOn: event.target.value });
                  }}
                  className="dark:[color-scheme:dark]"
                />
              )}
            </Field>
            <Field label="Last day">
              {props => (
                <Input
                  {...props}
                  type="date"
                  value={draft.endsOn}
                  onChange={event => {
                    if (event.target.value) change({ endsOn: event.target.value });
                  }}
                  className="dark:[color-scheme:dark]"
                />
              )}
            </Field>
            <Button
              variant="ghost"
              className="-ml-4 md:-ml-3.5 text-destructive hover:text-destructive"
              onClick={() => setAsking(true)}
            >
              <Trash2 />
              Delete this week
            </Button>
          </div>
        )
      }}
    >
      <article
        onDragOver={event => {
          if (event.dataTransfer.types.includes('Files')) {
            event.preventDefault();
            setOver(true);
          }
        }}
        onDragLeave={event => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) setOver(false);
        }}
        onDrop={event => {
          event.preventDefault();
          setOver(false);
          if (event.dataTransfer.files.length) upload.mutate([...event.dataTransfer.files]);
        }}
        className={`mx-auto min-h-full max-w-[738px] rounded-lg px-5 pt-5 pb-14 transition-colors md:px-6 md:pt-8 ${over ? 'bg-accent' : ''}`}
      >
        <DraftState status={form.status} />
        <Quiet
          aria-label="Title"
          value={draft.title}
          onChange={event => change({ title: event.target.value })}
          placeholder="Title of the week"
          className="mt-3 text-[25px] leading-8 font-semibold tracking-[-0.02em]"
        />
        <Quiet
          aria-label="In one sentence"
          value={draft.summary}
          onChange={event => change({ summary: event.target.value })}
          placeholder="What it is about, in one sentence"
          className="mt-1.5 text-[16px] leading-6 text-soft md:text-[14.5px] md:leading-[22px]"
        />
        <section className="mt-6">
          <h2 className="text-xs text-muted-foreground">Resources</h2>
          <Reorder.Group
            as="ul"
            axis="y"
            values={items}
            onReorder={setItems}
            onPointerUp={() => {
              if (
                items.some((item, other) => item.id !== week.materials[other]?.id) &&
                items.length === week.materials.length
              )
                order.mutate(items.map(item => item.id));
            }}
            className="mt-1"
          >
            {items.map(item => (
              <MaterialRow
                key={item.id}
                material={item}
                onRemove={() => drop.mutate(item.id)}
                onRename={name => rename.mutate({ id: item.id, name })}
                onTimes={() =>
                  setTimes({ id: item.id, title: item.title, opensAt: item.opensAt, closesAt: item.closesAt })
                }
              />
            ))}
          </Reorder.Group>
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            onChange={event => {
              if (event.target.files?.length) upload.mutate([...event.target.files]);
              event.target.value = '';
            }}
          />
          {link ? (
            <form
              className="mt-2 flex flex-col gap-2 md:flex-row"
              onSubmit={event => {
                event.preventDefault();
                addLink.mutate(link);
              }}
            >
              <Input
                autoFocus
                aria-label="Title"
                value={link.title}
                onChange={event => setLink({ ...link, title: event.target.value })}
                placeholder="Title"
                required
                className="md:w-52"
              />
              <Input
                aria-label="Link"
                type="url"
                value={link.url}
                onChange={event => setLink({ ...link, url: event.target.value })}
                placeholder="https://"
                required
              />
              <div className="flex gap-1.5">
                <Button type="submit" className="max-md:flex-1 md:h-9" disabled={addLink.isPending}>
                  Add
                </Button>
                <Button type="button" variant="ghost" className="md:h-9" onClick={() => setLink(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="mt-1 -ml-2.5 flex">
              <Button variant="ghost" disabled={upload.isPending} onClick={() => picker.current?.click()}>
                <Paperclip />
                {upload.isPending ? 'Uploading' : 'File'}
              </Button>
              <Button variant="ghost" onClick={() => setLink({ title: '', url: '' })}>
                <Link2 />
                Link
              </Button>
            </div>
          )}
        </section>
        <section className="mt-6">
          {writing || !draft.body ? (
            <PictureTextarea
              aria-label="Text"
              autoFocus={writing}
              value={draft.body}
              onFocus={() => setWriting(true)}
              onChange={event => change({ body: event.target.value })}
              onBlur={() => setWriting(false)}
              placeholder={'Write what students should read. ## makes a heading, and formulas go between dollar signs.'}
              className="min-h-40 md:text-[14.5px] md:leading-6"
            />
          ) : (
            <div
              role="button"
              tabIndex={0}
              aria-label="Edit the text"
              onClick={event => {
                const target = event.target as HTMLElement;
                if (event.currentTarget.contains(target) && !target.closest('a, button')) setWriting(true);
              }}
              onKeyDown={event => {
                if (event.key === 'Enter' && event.target === event.currentTarget) setWriting(true);
              }}
              className="-mx-3 rounded-lg px-3 py-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Prose className="text-[16px] md:text-[14.5px]">{draft.body}</Prose>
            </div>
          )}
        </section>
        <section className="mt-8">
          <h2 className="text-[17px] font-semibold tracking-tight">To do</h2>
          <ul className="mt-1.5">
            {mine.map(item => {
              const state = workState(item);
              return (
                <li key={item.id} className="relative flex h-12 items-center gap-3 border-b md:h-[42px]">
                  <Ring state={state.ring} label={state.label} />
                  <Link
                    to={`/work/${item.id}`}
                    className="truncate font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring"
                  >
                    {item.title}
                  </Link>
                  <span className="hidden text-muted-foreground md:block">
                    {KIND[item.kind].label}
                    {item.publishedAt ? '' : ', draft'}
                  </span>
                  <span className="ml-auto shrink-0 text-muted-foreground">{due(item.closesAt)}</span>
                </li>
              );
            })}
          </ul>
          <Button variant="ghost" className="mt-1.5 -ml-4 md:-ml-3.5" onClick={() => setMaking(true)}>
            <Plus />
            Quiz, worksheet or reading
          </Button>
        </section>
      </article>
      <NewWork courseId={week.courseId} weekId={week.id} open={making} onClose={() => setMaking(false)} />
      <Dialog
        open={Boolean(times)}
        onOpenChange={next => {
          if (!next) setTimes(null);
        }}
      >
        <DialogContent className="gap-4">
          <DialogTitle className="text-[17px] font-semibold">When students see it</DialogTitle>
          <DialogDescription>{times?.title}. Empty fields mean as long as the week is open.</DialogDescription>
          {times && (
            <form
              className="space-y-4"
              onSubmit={event => {
                event.preventDefault();
                time.mutate(times);
              }}
            >
              <Field label="From">
                {props => (
                  <WhenInput {...props} value={times.opensAt} onChange={opensAt => setTimes({ ...times, opensAt })} />
                )}
              </Field>
              <Field label="Until">
                {props => (
                  <WhenInput
                    {...props}
                    value={times.closesAt}
                    onChange={closesAt => setTimes({ ...times, closesAt })}
                  />
                )}
              </Field>
              <Button type="submit" size="lg" className="ml-auto flex w-fit" disabled={time.isPending}>
                Save
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete week {week.number}?</AlertDialogTitle>
            <AlertDialogDescription>
              Its text, files and links are gone then. Quizzes and worksheets stay in the course, and the later weeks
              move up.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="secondary">Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => remove.mutate()}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Page>
  );
}
