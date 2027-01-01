'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Archive, Copy, Eye, FileInput, MessageSquareText, PenLine, Plus, Share2, Tags } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from '@/lib/router';
import { toast } from 'sonner';
import type { QuestionKind } from '../../../shared/questions';
import { CopyItems } from '@/components/app/copy-menu';
import { ShareDialog } from '@/components/app/share';
import { Topics } from '@/components/app/topics';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { DotBar } from '@/components/app/dots';
import { DraftState } from '@/components/app/controls';
import { Pills } from '@/components/app/field';
import {
  FilterButton,
  FilterChips,
  FilterFooter,
  FilterPanel,
  SearchBox,
  useFilters,
  type FilterGroup
} from '@/components/app/filters';
import { CourseIcon } from '@/components/app/glyphs';
import { Facts, Page, PanelSection, usePanelOpen } from '@/components/app/page';
import { Inline, Prose } from '@/components/app/prose';
import { Empty, Failed, Loading } from '@/components/app/state';
import { points } from '@/components/app/work-row';
import { letter } from '@/components/exam/answer';
import {
  LEVEL,
  newQuestion,
  QUESTION_KIND,
  QuestionForm,
  QuestionPreview,
  type QuestionDraft
} from '@/components/exam/question-form';
import { Button } from '@/components/ui/button';
import { useAssistant } from '@/lib/assistant';
import { useDraft } from '@/hooks/use-draft';
import { api, messageOf, refresh } from '@/lib/api';
import type { Course, Question, QuestionList, Work } from '@/lib/types';
import { cn } from '@/lib/utils';

type Row = QuestionList['items'][number];
const HARD = 30;
const searchIn = (row: Row) => `${row.prompt} ${row.topic}`;
const USE = [
  { value: 'used', label: 'Used in a quiz' },
  { value: 'unused', label: 'Never used' },
  { value: 'hard', label: 'Most got it wrong' }
];

function Details({ id }: { id: number }) {
  const { data: question } = useQuery<Question>({ queryKey: [`/questions/${id}`] });
  if (!question) return <Loading rows={5} className="p-0" />;
  const { content } = question;
  const total = Object.values(question.picks).reduce((sum, count) => sum + count, 0);
  const rights = 'right' in content ? [content.right].flat() : [];
  return (
    <>
      <Prose className="text-[14.5px] font-medium text-foreground">{question.prompt}</Prose>
      {'options' in content && (
        <ul className="mt-3.5 space-y-1.5">
          {content.options.map((option, index) => {
            const share = total ? Math.round((100 * (question.picks[option.id] ?? 0)) / total) : 0;
            const good = (rights as unknown[]).includes(option.id);
            return (
              <li
                key={option.id}
                className="relative flex min-h-9 items-center gap-2.5 overflow-hidden rounded-md bg-card px-3 py-1.5 shadow-[inset_0_0_0_1px_var(--input)]"
              >
                <i
                  aria-hidden
                  className={cn(
                    'absolute inset-y-0 left-0 transition-[width] duration-500 ease-panel',
                    good ? 'bg-accent' : 'bg-muted'
                  )}
                  style={{ width: `${share}%` }}
                />
                <span className="relative w-3 text-muted-foreground">{letter(index)}</span>
                <span className={cn('relative min-w-0 flex-1 truncate', good && 'font-medium')}>
                  <Inline>{option.text}</Inline>
                </span>
                {total > 0 && <span className="relative text-muted-foreground">{share}%</span>}
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-3.5">
        <Facts
          items={[
            ['Kind', QUESTION_KIND[content.kind].label],
            ['Topic', question.topic || 'None'],
            ['Level', LEVEL[question.level]],
            ['Points', points(question.points)],
            question.byHand && ['Graded', 'By hand'],
            question.penalty !== null && [
              'A wrong answer costs',
              question.penalty ? `${Math.round(question.penalty * 100)}%` : 'Nothing'
            ],
            ['Got it right', question.right === null ? 'No answers yet' : `${question.right}% of ${question.answers}`]
          ]}
        />
      </div>
      {question.usedIn.length > 0 && (
        <PanelSection title="Used in" count={question.usedIn.length}>
          {question.usedIn.map(quiz => (
            <Link
              key={quiz.id}
              to={`/work/${quiz.id}`}
              className="flex h-11 items-center truncate text-soft hover:text-foreground md:h-7"
            >
              {quiz.title}
            </Link>
          ))}
        </PanelSection>
      )}
    </>
  );
}

export function QuestionBank() {
  const { setOpen, staff } = useAssistant();
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const beside = usePanelOpen();
  const { data: course } = useQuery<Course>({ queryKey: [`/courses/${id}`] });
  const { data, error, refetch } = useQuery<QuestionList>({ queryKey: [`/courses/${id}/questions`] });
  const [chosen, setChosen] = useState<number | null>(null);
  const [naming, setNaming] = useState(false);
  const [sharing, setSharing] = useState(false);
  const groups = useMemo<FilterGroup<Row>[]>(
    () => [
      {
        key: 'topic',
        label: 'Topic',
        of: row => row.topic || '-',
        items: (data?.topics ?? []).map(({ topic }) => ({ value: topic || '-', label: topic || 'No topic' }))
      },
      {
        key: 'kind',
        label: 'Kind',
        of: row => row.kind,
        items: (Object.entries(QUESTION_KIND) as [QuestionKind, (typeof QUESTION_KIND)[QuestionKind]][])
          .filter(([kind]) => data?.items.some(row => row.kind === kind))
          .map(([value, { label, icon: Icon }]) => ({
            value,
            label,
            icon: <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground md:size-3.5" />
          }))
      },
      {
        key: 'level',
        label: 'Level',
        of: row => row.level,
        items: Object.entries(LEVEL).map(([value, label]) => ({ value, label }))
      },
      {
        key: 'use',
        label: 'Use',
        of: row => [row.quizzes ? 'used' : 'unused', ...(row.right !== null && row.right < HARD ? ['hard'] : [])],
        items: USE
      }
    ],
    [data]
  );
  const filters = useFilters(data?.items, groups, searchIn);
  const selected = filters.shown.find(row => row.id === chosen) ?? filters.shown[0];
  const reload = () => refresh(`/courses/${id}/questions`, '/questions/');
  const copy = useMutation({
    mutationFn: (question: { id: number; courseId: number }) =>
      api.post<Question>(`/questions/${question.id}/copy`, { courseId: question.courseId }),
    onSuccess: async row => {
      await refresh(`/courses/${row.courseId}/questions`, '/questions/');
      void navigate(`/questions/${row.id}`);
    },
    onError: failure => toast.error(messageOf(failure))
  });
  const remove = useMutation({
    mutationFn: (question: number) => api.delete(`/questions/${question}`),
    onSuccess: () => {
      void reload();
      toast('The question left the bank. Quizzes that use it keep it.');
    },
    onError: failure => toast.error(messageOf(failure))
  });

  return (
    <Page
      title="Questions"
      back={`/courses/${id}`}
      place={{ courseId: id }}
      crumbs={[
        { label: course?.title ?? '', to: `/courses/${id}`, icon: course && <CourseIcon course={course} /> },
        { label: 'Questions' }
      ]}
      actions={
        <>
          <Button variant="secondary" asChild className="max-md:hidden">
            <Link to={`/import?kind=questions&course=${id}`}>
              <FileInput />
              Read in
            </Link>
          </Button>
          {staff && (
            <Button variant="secondary" className="max-md:hidden" onClick={() => setOpen(true)}>
              <MessageSquareText />
              Write with help
            </Button>
          )}
          <Button asChild>
            <Link to={`/courses/${id}/questions/new`}>
              <Plus />
              Question
            </Link>
          </Button>
        </>
      }
      toolbar={
        <>
          <SearchBox filters={filters} />
          <FilterButton filters={filters} />
          {(data?.topics.length ?? 0) > 1 && (
            <Button variant="ghost" className="max-md:hidden" onClick={() => setNaming(true)}>
              <Tags />
              Topics
            </Button>
          )}
          {data && data.items.length > 0 && (
            <Button variant="ghost" className="max-md:hidden" onClick={() => setSharing(true)}>
              <Share2 />
              Share
            </Button>
          )}
          <FilterChips filters={filters} className="hidden md:flex" />
          <span className="ml-auto hidden text-muted-foreground md:block">
            {data && `${filters.shown.length} of ${data.items.length}`}
          </span>
        </>
      }
      panel={
        filters.open
          ? {
              title: 'Filter',
              content: <FilterPanel filters={filters} />,
              footer: <FilterFooter filters={filters} what={filters.shown.length === 1 ? 'question' : 'questions'} />,
              close: () => filters.setOpen(false)
            }
          : selected && beside
            ? {
                title: 'Question',
                content: <Details id={selected.id} />,
                footer: (
                  <div className="flex gap-1.5">
                    <Button asChild>
                      <Link to={`/questions/${selected.id}`}>Edit</Link>
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="secondary" disabled={copy.isPending}>
                          <Copy />
                          Copy
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-56">
                        <CopyItems
                          courseId={id}
                          here="In this course"
                          onCopy={courseId => copy.mutate({ id: selected.id, courseId })}
                        />
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="ml-auto"
                      aria-label="Take it out of the bank"
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(selected.id)}
                    >
                      <Archive />
                    </Button>
                  </div>
                )
              }
            : undefined
      }
    >
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading rows={10} />
      ) : !data.items.length ? (
        <Empty
          title="No questions yet"
          action={
            <Button asChild>
              <Link to={`/courses/${id}/questions/new`}>
                <Plus />
                Write the first one
              </Link>
            </Button>
          }
        >
          Questions stay here, so that you can use them in every quiz of this course.
        </Empty>
      ) : (
        <div className="pb-6">
          <FilterChips filters={filters} className="px-5 pb-3 md:hidden" />
          <div className="mx-5 hidden h-8 items-center border-t border-input text-xs text-muted-foreground md:grid md:grid-cols-[1fr_130px_60px_150px]">
            <span className="pl-7">Question</span>
            <span>Topic</span>
            <span>Used</span>
            <span>Got it right</span>
          </div>
          {filters.shown.map(row => {
            const { icon: Icon, label } = QUESTION_KIND[row.kind as QuestionKind];
            const on = beside && !filters.open && row.id === selected?.id;
            return (
              <div
                key={row.id}
                className={cn(
                  'relative mx-2 flex min-h-[62px] items-center gap-3.5 rounded-md px-3 py-2 md:grid md:min-h-[45px] md:grid-cols-[1fr_130px_60px_150px] md:gap-0',
                  on ? 'bg-accent/70' : 'hover:bg-muted'
                )}
              >
                <span className="flex min-w-0 flex-1 items-center gap-3.5 md:gap-3 md:pr-4">
                  <Icon aria-label={label} className="size-5 shrink-0 text-muted-foreground md:size-4" />
                  <Link
                    to={`/questions/${row.id}`}
                    onClick={event => {
                      if (beside && !on && !event.metaKey && !event.ctrlKey) {
                        event.preventDefault();
                        setChosen(row.id);
                        filters.setOpen(false);
                      }
                    }}
                    className="line-clamp-2 min-w-0 font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring md:block md:truncate"
                  >
                    <Inline>{row.prompt}</Inline>
                  </Link>
                </span>
                <span className="hidden truncate pr-3 text-soft md:block">{row.topic}</span>
                <span className="hidden text-muted-foreground md:block">{row.quizzes || 'Never'}</span>
                {row.right === null ? (
                  <span className="hidden text-muted-foreground md:block">No answers yet</span>
                ) : (
                  <span className="flex shrink-0 items-center gap-2.5">
                    <DotBar percent={row.right} bad={row.right < HARD} className="hidden w-24 md:block" />
                    <span className={cn(row.right < HARD ? 'font-medium text-destructive' : 'text-soft')}>
                      {row.right}%
                    </span>
                  </span>
                )}
              </div>
            );
          })}
          {!filters.shown.length && (
            <Empty
              title="Nothing fits"
              action={
                <Button variant="secondary" onClick={filters.clear}>
                  Clear the filters
                </Button>
              }
            />
          )}
        </div>
      )}
      {sharing && data && (
        <ShareDialog
          courseId={id}
          target={{ topics: data.topics.map(row => row.topic) }}
          onClose={() => setSharing(false)}
        />
      )}
      {naming && data && <Topics courseId={id} topics={data.topics} onClose={() => setNaming(false)} />}
    </Page>
  );
}

const bodyOf = ({
  topic,
  prompt,
  figure,
  content,
  hint,
  explanation,
  level,
  points: value,
  penalty,
  byHand
}: Question): QuestionDraft => ({
  topic,
  prompt,
  figure: figure as QuestionDraft['figure'],
  content: content as QuestionDraft['content'],
  hint,
  explanation,
  level,
  points: value,
  penalty,
  byHand
});
/** Empty lines in a list of right answers are only there while somebody types. */
const tidy = (draft: QuestionDraft): QuestionDraft => {
  const list = (accept: string[]) => accept.map(text => text.trim()).filter(Boolean);
  const blank = <T extends { kind: string }>(item: T): T =>
    'accept' in item
      ? { ...item, accept: list(item.accept as string[]) }
      : 'options' in item
        ? { ...item, options: list(item.options as string[]) }
        : item;
  const { content } = draft;
  if (content.kind === 'text') return { ...draft, content: blank(content) };
  if (content.kind === 'parts')
    return {
      ...draft,
      content: { ...content, parts: content.parts.map(part => ({ ...part, blank: blank(part.blank) })) }
    };
  if (content.kind === 'table')
    return {
      ...draft,
      content: {
        ...content,
        blanks: Object.fromEntries(Object.entries(content.blanks).map(([key, item]) => [key, blank(item)]))
      }
    };
  return draft;
};

/** One question with everything around it. Used in the bank and inside a quiz. */
export function QuestionEditor({
  question,
  topics,
  view,
  inQuiz
}: {
  question: Question;
  topics: string[];
  view: 'edit' | 'preview';
  inQuiz?: React.ComponentProps<typeof QuestionForm>['inQuiz'];
}) {
  const { draft, change, status } = useDraft(bodyOf(question), async next => {
    await api.put(`/questions/${question.id}`, tidy(next));
    void refresh(`/courses/${question.courseId}/questions`, '/questions/', '/work/');
  });
  const regrade = useMutation({
    mutationFn: () => api.post<{ attempts: number; skipped: number }>(`/questions/${question.id}/regrade`),
    onSuccess: ({ attempts, skipped }) => {
      void refresh('/work/', '/attempts/', '/questions/', '/courses/');
      toast(
        `${attempts} ${attempts === 1 ? 'attempt was' : 'attempts were'} graded again.${skipped ? ` ${skipped} had other answers to choose from and stayed as they are.` : ''}`
      );
    },
    onError: error => toast.error(messageOf(error))
  });
  return (
    <div className="mx-auto max-w-[740px] px-5 pt-4 pb-16 md:px-6">
      <div className="mb-4 flex min-h-7 items-center gap-3">
        {question.reach === 'read' ? (
          <span className="text-muted-foreground">This question belongs to another course. Copy it to change it.</span>
        ) : (
          <DraftState status={status} />
        )}
      </div>
      {question.answers > 0 && question.reach === 'own' && view === 'edit' && (
        <p className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-muted px-3.5 py-2.5">
          <span className="min-w-0 flex-1">
            {question.answers} {question.answers === 1 ? 'student has' : 'students have'} answered this already. They
            keep what they got, unless you grade them again with the new key.
          </span>
          <Button
            variant="secondary"
            disabled={regrade.isPending || status.state !== 'saved'}
            onClick={() => regrade.mutate()}
          >
            Grade again
          </Button>
        </p>
      )}
      {view === 'edit' && question.reach !== 'read' ? (
        <QuestionForm courseId={question.courseId} question={draft} onChange={change} topics={topics} inQuiz={inQuiz} />
      ) : (
        <QuestionPreview key={JSON.stringify(draft.content)} question={tidy(draft)} />
      )}
    </div>
  );
}

export const ViewSwitch = ({
  view,
  onChange
}: {
  view: 'edit' | 'preview';
  onChange: (view: 'edit' | 'preview') => void;
}) => (
  <Pills
    label="View"
    value={view}
    onChange={onChange}
    items={[
      {
        value: 'edit',
        label: (
          <>
            <PenLine className="size-4 md:size-3.5" />
            <span className="max-md:sr-only">Edit</span>
          </>
        )
      },
      {
        value: 'preview',
        label: (
          <>
            <Eye className="size-4 md:size-3.5" />
            <span className="max-md:sr-only">As a student</span>
          </>
        )
      }
    ]}
  />
);

export function QuestionPage() {
  const id = Number(useParams().id);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const { data: question, error, refetch } = useQuery<Question>({ queryKey: [`/questions/${id}`] });
  const own = question?.reach === 'own';
  const { data: course } = useQuery<Course>({ queryKey: [`/courses/${question?.courseId}`], enabled: own });
  const { data: list } = useQuery<QuestionList>({
    queryKey: [`/courses/${question?.courseId}/questions`],
    enabled: own
  });
  const [sharing, setSharing] = useState(false);
  if (error)
    return (
      <Page title="Question" back="/courses">
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (!question)
    return (
      <Page title="Question" back="/courses">
        <Loading shape="form" />
      </Page>
    );
  if (!own)
    return (
      <Page
        title="Question"
        back="/shared"
        actions={question.reach === 'edit' && <ViewSwitch view={view} onChange={setView} />}
        crumbs={[{ label: 'Shared with you', to: '/shared' }, { label: question.topic || 'Question' }]}
      >
        <QuestionEditor key={id} question={question} topics={[question.topic]} view={view} />
      </Page>
    );
  return (
    <Page
      title="Question"
      back={`/courses/${question.courseId}/questions`}
      place={{ courseId: question.courseId }}
      actions={
        <>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Share with a teacher"
            title="Share with a teacher"
            onClick={() => setSharing(true)}
          >
            <Share2 />
          </Button>
          <ViewSwitch view={view} onChange={setView} />
        </>
      }
      crumbs={[
        {
          label: course?.title ?? '',
          to: `/courses/${question.courseId}`,
          icon: course && <CourseIcon course={course} />
        },
        { label: 'Questions', to: `/courses/${question.courseId}/questions` },
        { label: question.topic || 'Question' }
      ]}
    >
      <QuestionEditor key={id} question={question} topics={list?.topics.map(row => row.topic) ?? []} view={view} />
      {sharing && (
        <ShareDialog courseId={question.courseId} target={{ questionId: id }} onClose={() => setSharing(false)} />
      )}
    </Page>
  );
}

/** A new question. It is stored with the first save, and goes into the quiz that it was started from. */
export function NewQuestion() {
  const courseId = Number(useParams().id);
  const [params] = useSearchParams();
  const quizId = Number(params.get('quiz')) || null;
  const navigate = useNavigate();
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [draft, setDraft] = useState(() => newQuestion());
  const { data: course } = useQuery<Course>({ queryKey: [`/courses/${courseId}`] });
  const { data: list } = useQuery<QuestionList>({ queryKey: [`/courses/${courseId}/questions`] });
  const touched = useRef(false);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (touched.current) event.preventDefault();
    };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, []);
  const save = useMutation({
    mutationFn: async () => {
      const question = await api.post<Question>(`/courses/${courseId}/questions`, tidy(draft));
      if (quizId) {
        const quiz = await api.get<Work>(`/work/${quizId}`);
        await api.put(`/work/${quizId}/questions`, {
          questions: [
            ...quiz.questions.map(row => ({ id: row.questionId, points: row.points })),
            { id: question.id, points: question.points }
          ]
        });
      }
      return question;
    },
    onSuccess: async question => {
      touched.current = false;
      await refresh(`/courses/${courseId}`, '/work/');
      void navigate(quizId ? `/work/${quizId}?question=${question.id}` : `/questions/${question.id}`, {
        replace: true
      });
    },
    onError: error => toast.error(messageOf(error))
  });
  const button = (
    <Button disabled={save.isPending} onClick={() => save.mutate()}>
      {quizId ? 'Add to the quiz' : 'Save'}
    </Button>
  );
  return (
    <Page
      title="New question"
      back={quizId ? `/work/${quizId}` : `/courses/${courseId}/questions`}
      place={{ courseId }}
      actions={
        <>
          <ViewSwitch view={view} onChange={setView} />
          {button}
        </>
      }
      crumbs={[
        { label: course?.title ?? '', to: `/courses/${courseId}`, icon: course && <CourseIcon course={course} /> },
        { label: 'Questions', to: `/courses/${courseId}/questions` },
        { label: 'New' }
      ]}
    >
      <div className="mx-auto max-w-[740px] px-5 pt-5 pb-16 md:px-6">
        {view === 'edit' ? (
          <QuestionForm
            courseId={courseId}
            question={draft}
            topics={list?.topics.map(row => row.topic) ?? []}
            onChange={patch => {
              touched.current = true;
              setDraft(old => ({ ...old, ...patch }));
            }}
          />
        ) : (
          <QuestionPreview question={tidy(draft)} />
        )}
      </div>
    </Page>
  );
}
