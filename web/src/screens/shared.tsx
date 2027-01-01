'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, Copy, Library, ListChecks, PenLine, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from '@/lib/router';
import { toast } from 'sonner';
import type { QuestionKind } from '../../../shared/questions';
import { CopyItems } from '@/components/app/copy-menu';
import { CourseIcon } from '@/components/app/glyphs';
import { Page } from '@/components/app/page';
import { Inline } from '@/components/app/prose';
import { Empty, Failed, Loading } from '@/components/app/state';
import { points } from '@/components/app/work-row';
import { QUESTION_KIND } from '@/components/exam/question-form';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { api, messageOf, refresh } from '@/lib/api';
import type { QuestionList, SharedWithMe, Work } from '@/lib/types';
import { cn } from '@/lib/utils';

type Share = SharedWithMe[number];
const fail = (error: unknown) => {
  toast.error(messageOf(error));
};
const titleOf = (share: Share) =>
  share.work ?? share.question ?? (share.topic === null ? 'All questions' : share.topic || 'Questions without a topic');

/** What teachers of other courses shared with this one. */
export function SharedList() {
  const { data, error, refetch } = useQuery<SharedWithMe>({ queryKey: ['/my/shares'] });
  const leave = useMutation({
    mutationFn: (id: number) => api.delete(`/shares/${id}`),
    onSuccess: () => refresh('/my/shares'),
    onError: fail
  });
  return (
    <Page
      title="Shared with you"
      back="/courses"
      crumbs={[{ label: 'Courses', to: '/courses' }, { label: 'Shared with you' }]}
    >
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading />
      ) : !data.length ? (
        <Empty title="Nothing yet">
          Another teacher can share questions or a quiz with you. You find them here and copy them into your own course.
        </Empty>
      ) : (
        <div className="px-2 pb-6">
          {data.map(share => {
            const Icon = share.workId ? ListChecks : Library;
            return (
              <div
                key={share.id}
                className="group relative flex min-h-[62px] items-center gap-3.5 rounded-md px-3 hover:bg-muted md:min-h-[45px] md:gap-3"
              >
                <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground md:size-4" />
                <div className="min-w-0 flex-1 md:flex md:items-center md:gap-3">
                  <Link
                    to={`/shared/${share.id}`}
                    className="block truncate font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
                  >
                    <Inline>{titleOf(share)}</Inline>
                  </Link>
                  <span className="flex items-center gap-1.5 truncate text-[13px] text-muted-foreground md:text-ui">
                    <CourseIcon course={share} className="size-3.5" />
                    {share.course}
                    {share.by && `, ${share.by}`}
                  </span>
                </div>
                <span className="shrink-0 text-muted-foreground max-md:hidden">
                  {share.canEdit ? 'You can edit' : 'You can read'}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative z-10 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                  aria-label={`Remove ${titleOf(share)} from this list`}
                  onClick={() => leave.mutate(share.id)}
                >
                  <X />
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </Page>
  );
}

/** The questions behind one share, to read and to copy. */
export function SharedPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { data: all } = useQuery<SharedWithMe>({ queryKey: ['/my/shares'] });
  const { data, error, refetch } = useQuery<QuestionList['items']>({ queryKey: [`/my/shares/${id}/questions`] });
  const [picked, setPicked] = useState<number[]>([]);
  const share = all?.find(row => row.id === id);
  const chosen = picked.length ? picked : (data?.map(row => row.id) ?? []);
  const copy = useMutation({
    mutationFn: (courseId: number) =>
      api.post<{ added: number }>(`/courses/${courseId}/questions/copies`, { ids: chosen }),
    onSuccess: async ({ added }, courseId) => {
      await refresh(`/courses/${courseId}/questions`);
      toast.success(`${added} ${added === 1 ? 'question' : 'questions'} copied.`);
      void navigate(`/courses/${courseId}/questions`);
    },
    onError: fail
  });
  const copyQuiz = useMutation({
    mutationFn: (courseId: number) => api.post<Work>(`/work/${share!.workId}/copy`, { courseId }),
    onSuccess: async next => {
      await refresh(`/courses/${next.courseId}`);
      toast.success('Copied as a draft.');
      void navigate(`/work/${next.id}`);
    },
    onError: fail
  });
  const menu = (label: string, onCopy: (courseId: number) => void, main: boolean) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={main ? 'default' : 'secondary'}
          disabled={!chosen.length || copy.isPending || copyQuiz.isPending}
        >
          <Copy />
          {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <CopyItems courseId={share!.courseId} guest onCopy={onCopy} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
  if (error)
    return (
      <Page title="Shared with you" back="/shared">
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (!share || !data)
    return (
      <Page title="Shared with you" back="/shared">
        <Loading />
      </Page>
    );
  return (
    <Page
      title={titleOf(share)}
      back="/shared"
      crumbs={[{ label: 'Shared with you', to: '/shared' }, { label: share.course }, { label: titleOf(share) }]}
      actions={
        <>
          {share.workId && share.canEdit && (
            <Button variant="secondary" asChild>
              <Link to={`/work/${share.workId}`}>
                <PenLine />
                Edit
              </Link>
            </Button>
          )}
          {menu(
            picked.length ? `Copy ${picked.length}` : 'Copy questions',
            courseId => copy.mutate(courseId),
            !share.workId
          )}
          {share.workId && menu('Copy quiz', courseId => copyQuiz.mutate(courseId), true)}
        </>
      }
    >
      {!data.length ? (
        <Empty title="No questions in here" />
      ) : (
        <ul className="px-2 pb-6">
          {data.map(row => {
            const { icon: Icon, label } = QUESTION_KIND[row.kind as QuestionKind];
            const on = picked.includes(row.id);
            return (
              <li
                key={row.id}
                className="relative flex min-h-[62px] items-center gap-3.5 rounded-md px-3 py-2 hover:bg-muted md:min-h-[45px] md:gap-3"
              >
                <button
                  role="checkbox"
                  aria-checked={on}
                  aria-label={`Choose question ${row.id}`}
                  onClick={() => setPicked(on ? picked.filter(other => other !== row.id) : [...picked, row.id])}
                  className="relative z-10 grid size-10 shrink-0 place-items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring md:size-6"
                >
                  <span
                    className={cn(
                      'grid size-5 place-items-center rounded-sm md:size-4',
                      on ? 'bg-primary text-primary-foreground' : 'shadow-[inset_0_0_0_1.5px_var(--faint)]'
                    )}
                  >
                    {on && <Check strokeWidth={3} className="size-3" />}
                  </span>
                </button>
                <Icon aria-label={label} className="size-5 shrink-0 text-muted-foreground md:size-4" />
                <Link
                  to={`/questions/${row.id}`}
                  className="min-w-0 flex-1 truncate font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
                >
                  <Inline>{row.prompt}</Inline>
                </Link>
                <span className="hidden text-muted-foreground md:block">{row.topic}</span>
                <span className="w-16 shrink-0 text-right text-muted-foreground">
                  {points(row.points)} {row.points === 1 ? 'point' : 'points'}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
