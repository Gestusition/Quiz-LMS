'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import {
  BookOpenText,
  Calendar,
  ChevronDown,
  ChevronUp,
  FileText,
  Film,
  Globe,
  Image,
  Presentation,
  type LucideIcon
} from 'lucide-react';
import { Link, useParams } from '@/lib/router';
import { CourseIcon, Ring } from '@/components/app/glyphs';
import { Page } from '@/components/app/page';
import { Prose } from '@/components/app/prose';
import { weekState } from '@/components/app/shell';
import { Failed, Loading } from '@/components/app/state';
import { KIND, RING, STATE } from '@/components/app/work-row';
import { Button } from '@/components/ui/button';
import { api, client, refresh } from '@/lib/api';
import { due, span } from '@/lib/time';
import type { Course, Week, WorkItem } from '@/lib/types';
import { cn } from '@/lib/utils';
import { WeekEdit } from './week-edit';

export const size = (bytes: number) =>
  bytes < 1e6
    ? `${Math.max(1, Math.round(bytes / 1e3))} KB`
    : bytes < 1e9
      ? `${(bytes / 1e6).toFixed(1)} MB`
      : `${(bytes / 1e9).toFixed(bytes < 1e10 ? 1 : 0)} GB`;
export const iconFor = (material: Week['materials'][number]): LucideIcon => {
  if (material.kind === 'link') return /youtu|vimeo/.test(material.url ?? '') ? Film : Globe;
  return material.mime?.startsWith('image/')
    ? Image
    : /presentation|powerpoint/.test(material.mime ?? '')
      ? Presentation
      : material.mime === 'application/pdf'
        ? FileText
        : BookOpenText;
};

export function WeekPage() {
  const id = Number(useParams().id);
  const { data: week, error, refetch } = useQuery<Week>({ queryKey: [`/weeks/${id}`] });
  const { data: course } = useQuery<Course>({ queryKey: [`/courses/${week?.courseId}`], enabled: Boolean(week) });
  const { data: work } = useQuery<{ items: WorkItem[] }>({
    queryKey: [`/courses/${week?.courseId}/work`],
    enabled: Boolean(week)
  });
  const read = useMutation({
    mutationFn: ({ materialId, done }: { materialId: number; done: boolean }) =>
      api.put(`/materials/${materialId}/done`, { done }),
    onMutate: ({ materialId, done }) => {
      client.setQueryData<Week>(
        [`/weeks/${id}`],
        old =>
          old && {
            ...old,
            materials: old.materials.map(item =>
              item.id === materialId ? { ...item, doneAt: done ? new Date().toISOString() : null } : item
            )
          }
      );
    },
    onSettled: () => refresh(`/weeks/${id}`, `/courses/${week?.courseId}`)
  });
  if (error)
    return (
      <Page title="Week" back="/courses">
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (!week)
    return (
      <Page title="Week" back="/courses">
        <Loading shape="text" />
      </Page>
    );

  if (week.teaches) return <WeekEdit key={id} week={week} />;

  const items = work?.items.filter(item => item.weekId === id) ?? [];
  const index = course?.weeks.findIndex(other => other.id === id) ?? -1;
  const [before, after] = [course?.weeks[index - 1], course?.weeks[index + 1]];
  const jump = (target: typeof before, label: string, icon: React.ReactNode) =>
    target && (target.open || week.teaches) ? (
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
  return (
    <Page
      title={`Week ${week.number}`}
      note={<span className="md:hidden">{course?.title}</span>}
      back={`/courses/${week.courseId}`}
      place={{ courseId: week.courseId, weekId: id }}
      crumbs={[
        { label: course?.title ?? '', to: `/courses/${week.courseId}`, icon: course && <CourseIcon course={course} /> },
        { label: `Week ${week.number}` }
      ]}
      actions={
        <>
          {jump(before, 'Week before', <ChevronUp />)}
          {jump(after, 'Week after', <ChevronDown />)}
        </>
      }
    >
      <article className="mx-auto max-w-[690px] px-5 pt-5 pb-14 md:px-6 md:pt-10">
        {course && (
          <span className="hidden size-9 place-items-center rounded-lg bg-muted shadow-[inset_0_0_0_1px_var(--border)] md:grid">
            <CourseIcon course={course} className="size-5" />
          </span>
        )}
        <h1 className="text-[25px] leading-[31px] font-semibold tracking-[-0.02em] md:mt-3.5 md:leading-8">
          {week.title}
        </h1>
        {week.summary && (
          <p className="mt-1 text-[16px] leading-6 text-soft md:text-[14.5px] md:leading-[22px]">{week.summary}</p>
        )}
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5">
          <span className="flex items-center gap-1.5">
            <Ring state={weekState({ ...week })} />
            {{ ok: 'Over', half: 'This week', soon: 'Later', todo: '', sent: '', bad: '' }[weekState({ ...week })]}
          </span>
          <span className="flex items-center gap-1.5">
            <Calendar aria-hidden className="size-4 text-faint" />
            {span(week.startsOn, week.endsOn)}
          </span>
        </p>
        {week.materials.length > 0 && (
          <section className="mt-6">
            <h2 className="text-xs text-muted-foreground">Resources</h2>
            <ul className="mt-1 max-md:divide-y">
              {week.materials.map(material => {
                const Icon = iconFor(material);
                return (
                  <li
                    key={material.id}
                    className="group relative flex h-12 items-center gap-3 md:-mx-2.5 md:h-9 md:rounded-md md:px-2.5 md:hover:bg-muted"
                  >
                    <Icon aria-hidden className="size-[19px] shrink-0 text-faint md:size-4" />
                    <a
                      href={material.kind === 'link' ? material.url! : `/api/files/${material.fileId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="truncate font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
                    >
                      {material.title}
                    </a>
                    <span className="shrink-0 text-muted-foreground">
                      {material.detail || (material.bytes ? size(material.bytes) : '')}
                    </span>
                    {!week.teaches && (
                      <button
                        aria-pressed={material.doneAt !== null}
                        aria-label={
                          material.doneAt ? `Mark ${material.title} as not read` : `Mark ${material.title} as read`
                        }
                        onClick={() => read.mutate({ materialId: material.id, done: !material.doneAt })}
                        className={cn(
                          'relative z-10 ml-auto grid size-11 shrink-0 place-items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:-mr-3 md:size-7'
                        )}
                      >
                        <Ring
                          state={material.doneAt ? 'ok' : 'todo'}
                          className={cn(material.doneAt && 'animate-pop')}
                        />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {week.body && <Prose className="mt-7 text-[16px] md:text-[14.5px]">{week.body}</Prose>}
        {items.length > 0 && (
          <section className="mt-8">
            <h2 className="text-[17px] font-semibold tracking-tight">To do</h2>
            <ul className="mt-1.5">
              {items.map(item => (
                <li key={item.id} className="relative flex h-12 items-center gap-3 border-b md:h-[42px]">
                  <Ring state={RING[item.state]} label={STATE[item.state]} />
                  <Link
                    to={`/work/${item.id}`}
                    className={cn(
                      'truncate font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring',
                      (item.state === 'graded' || item.state === 'done') && 'text-muted-foreground'
                    )}
                  >
                    {item.title}
                  </Link>
                  <span className="hidden text-muted-foreground md:block">
                    {KIND[item.kind].label}
                    {item.minutes ? `, ${item.minutes} minutes` : ''}
                  </span>
                  <span className={cn('ml-auto shrink-0', !item.canStart && 'text-muted-foreground')}>
                    {item.state === 'graded'
                      ? STATE.graded
                      : item.canStart && item.closesAt
                        ? `Open until ${due(item.closesAt)}`
                        : due(item.closesAt)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!week.body && !week.materials.length && !items.length && (
          <p className="mt-8 text-muted-foreground">This week has no content yet.</p>
        )}
      </article>
    </Page>
  );
}
