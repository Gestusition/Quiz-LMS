'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, ChevronDown, ChevronUp, Eye, EyeOff, FileText, Image } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from '@/lib/router';
import { toast } from 'sonner';
import { withoutKey } from '../../../shared/content';
import type { QuestionContent } from '../../../shared/questions';
import { Figure } from '@/components/app/figure';
import { Avatar, Key, ModKey, Ring } from '@/components/app/glyphs';
import { Page, PanelSection, useCrowded } from '@/components/app/page';
import { Prose } from '@/components/app/prose';
import { Empty, Failed, Loading } from '@/components/app/state';
import { points } from '@/components/app/work-row';
import { AnswerReview } from '@/components/exam/answer';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { PictureTextarea } from '@/components/app/picture';
import { usePhone } from '@/hooks/use-media';
import { useStored } from '@/hooks/use-stored';
import { api, messageOf, refresh } from '@/lib/api';
import { moment } from '@/lib/time';
import type { Answers, Sheets } from '@/lib/types';
import { cn } from '@/lib/utils';
import { size } from './week';

/** One thing that gets points, whether it is an answer in a quiz or a hand-in. */
interface Entry {
  key: string;
  name: string;
  picture: string | null;
  number: string;
  aside: string;
  given: number | null;
  comment: string;
  rubric: string[];
  done: boolean;
  path: string;
  /** Where a hand-in goes back to the student. */ returnPath?: string;
  suggested?: number | null;
  body: React.ReactNode;
  note?: string;
}
interface Frame {
  title: string;
  what: string;
  back: string;
  courseId: number;
  max: number;
  task?: React.ReactNode;
  answerKey?: React.ReactNode;
  rubric: { id: string; label: string; points: number }[];
  entries: Entry[];
  missing: string[];
}

const COMMENTS = 'grade-comments';
const readComments = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(COMMENTS) ?? '[]') as string[];
  } catch {
    return [];
  }
};
const keepComment = (text: string) => {
  const value = text.trim();
  if (value.length < 4 || value.length > 90) return;
  try {
    localStorage.setItem(
      COMMENTS,
      JSON.stringify([value, ...readComments().filter(other => other !== value)].slice(0, 12))
    );
  } catch {
    /* private window */
  }
};

function Grader({ frame, reload }: { frame: Frame; reload: () => Promise<unknown> }) {
  useCrowded();
  const phone = usePhone();
  const [blind, setBlind] = useStored<boolean>('grade-blind', false);
  const [params, setParams] = useSearchParams();
  // The order stays as it was when the page opened, so that nobody jumps away while somebody grades.
  const [order] = useState(() => frame.entries.map(entry => entry.key));
  const entries = useMemo(
    () => [...frame.entries].sort((a, b) => (order.indexOf(a.key) + 1 || 1e6) - (order.indexOf(b.key) + 1 || 1e6)),
    [frame.entries, order]
  );
  const wanted = params.get('at');
  const at =
    entries.find(entry => entry.key === wanted) ??
    (phone && !wanted ? undefined : (entries.find(entry => !entry.done) ?? entries[0]));
  const [form, setForm] = useState({ given: '', comment: '', rubric: [] as string[] });
  const loaded = useRef('');
  useEffect(() => {
    if (!at || loaded.current === at.key) return;
    loaded.current = at.key;
    setForm({
      given: at.given !== null ? points(at.given) : at.suggested != null ? points(at.suggested) : '',
      comment: at.comment,
      rubric: at.rubric
    });
  }, [at]);
  const index = at ? entries.indexOf(at) : -1;
  const open = (entry: Entry | undefined) =>
    setParams(
      old => {
        const next = new URLSearchParams(old);
        if (entry) next.set('at', entry.key);
        else next.delete('at');
        return next;
      },
      { replace: true }
    );
  const number = Number(form.given.replace(',', '.'));
  const valid = form.given.trim() !== '' && Number.isFinite(number) && number >= 0 && number <= frame.max;
  const save = useMutation({
    mutationFn: () =>
      api.put(at!.path, { given: number, comment: form.comment, ...(frame.rubric.length && { rubric: form.rubric }) }),
    onSuccess: async () => {
      keepComment(form.comment);
      const next =
        entries.slice(index + 1).find(entry => !entry.done) ?? entries.find(entry => !entry.done && entry !== at);
      await reload();
      void refresh('/to-grade', '/attempts/', '/courses/', '/my/');
      if (next) open(next);
      else {
        toast.success('Everything here is graded.');
        if (phone) open(undefined);
      }
    },
    onError: error => toast.error(messageOf(error))
  });
  const giveBack = useMutation({
    mutationFn: () => api.post(at!.returnPath!, { comment: form.comment }),
    onSuccess: async () => {
      toast(`${nameOf(at!)} can change it now and hand it in again.`);
      open(entries[index + 1] ?? entries[index - 1]);
      loaded.current = '';
      await reload();
      void refresh('/to-grade', '/courses/', '/my/');
    },
    onError: error => toast.error(messageOf(error))
  });
  const toggle = (id: string) =>
    setForm(old => {
      const rubric = old.rubric.includes(id) ? old.rubric.filter(other => other !== id) : [...old.rubric, id];
      return {
        ...old,
        rubric,
        given: points(
          Math.min(
            frame.max,
            frame.rubric.filter(line => rubric.includes(line.id)).reduce((sum, line) => sum + line.points, 0)
          )
        )
      };
    });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        if (valid && !save.isPending) save.mutate();
        return;
      }
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        (event.target instanceof HTMLElement && event.target.closest('input, textarea, [role="dialog"]'))
      )
        return;
      if (/^\d$/.test(event.key)) {
        const count = Number(event.key);
        if (frame.rubric.length) {
          const line = frame.rubric[count - 1];
          if (line) toggle(line.id);
        } else if (count <= frame.max) setForm(old => ({ ...old, given: event.key }));
      } else if (event.key === 'ArrowDown' || event.key === 'j') {
        event.preventDefault();
        if (entries[index + 1]) open(entries[index + 1]);
      } else if (event.key === 'ArrowUp' || event.key === 'k') {
        event.preventDefault();
        if (entries[index - 1]) open(entries[index - 1]);
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const nameOf = (entry: Entry) =>
    blind
      ? `Student ${
          frame.entries
            .map(other => other.key)
            .sort()
            .indexOf(entry.key) + 1
        }`
      : entry.name;
  const waiting = entries.filter(entry => !entry.done);
  const list = (items: Entry[], title: string) =>
    items.length > 0 && (
      <section>
        <h2 className="flex h-7 items-center px-5 text-xs text-muted-foreground max-md:mt-3">
          {title}, {items.length}
        </h2>
        {items.map(entry => (
          <button
            key={entry.key}
            onClick={() => open(entry)}
            aria-current={entry === at ? 'true' : undefined}
            className={cn(
              'mx-2 flex h-14 w-[calc(100%-16px)] items-center gap-2.5 rounded-lg px-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-10',
              entry === at ? 'bg-card font-medium shadow-panel' : 'hover:bg-accent/60'
            )}
          >
            <Ring state={entry.done ? 'ok' : 'sent'} label={entry.done ? 'Graded' : 'Waits'} className="md:size-3.5" />
            {!blind && <Avatar name={entry.name} picture={entry.picture} className="md:size-5 md:text-[8.5px]" />}
            <span className={cn('truncate', entry.done && 'text-soft')}>{nameOf(entry)}</span>
            <span className="ml-auto text-xs font-normal text-muted-foreground">
              {entry.done ? points(entry.given ?? 0) : entry.aside}
            </span>
          </button>
        ))}
      </section>
    );
  const everybody = (
    <>
      {list(waiting, 'Waiting')}
      {list(
        entries.filter(entry => entry.done),
        'Done'
      )}
      {frame.missing.length > 0 && !blind && (
        <p className="px-5 pt-4 text-muted-foreground">
          <b className="font-medium text-soft">Nothing handed in:</b> {frame.missing.join(', ')}
        </p>
      )}
    </>
  );
  const blindButton = (
    <Button
      variant="ghost"
      size="icon"
      aria-pressed={blind}
      aria-label={blind ? 'Show names' : 'Hide names'}
      title={blind ? 'Show names' : 'Hide names'}
      onClick={() => setBlind(!blind)}
    >
      {blind ? <EyeOff /> : <Eye />}
    </Button>
  );
  const scores = frame.entries.flatMap(entry => (entry.done && entry.given !== null ? [entry.given] : []));
  const bars = Array.from(
    { length: 9 },
    (_, step) => scores.filter(score => Math.min(8, Math.floor((score / frame.max) * 9)) === step).length
  );

  const grading = (
    <>
      <div className="flex items-baseline gap-2">
        <input
          aria-label="Points"
          inputMode="decimal"
          value={form.given}
          onChange={event => setForm({ ...form, given: event.target.value })}
          placeholder={phone ? undefined : '–'}
          style={phone ? undefined : { width: `${Math.max(1, form.given.length) + 0.3}ch` }}
          className={cn(
            // On a phone it looks like the field that it is. On a desk the keys of the keyboard fill it in.
            'min-w-0 max-md:h-12 max-md:w-24 max-md:rounded-lg max-md:bg-card max-md:px-3 max-md:shadow-[inset_0_0_0_1px_var(--input)] max-md:focus:shadow-[inset_0_0_0_2px_var(--ring)] md:bg-transparent text-[34px] leading-9 font-semibold tracking-[-0.03em] outline-none placeholder:text-faint',
            form.given && !valid && 'text-destructive'
          )}
        />
        <span className="text-muted-foreground">of {points(frame.max)}</span>
        {!phone && (
          <span className="ml-auto flex items-center gap-1 text-muted-foreground">
            <Key>{frame.rubric.length ? 1 : 0}</Key>to
            <Key>{frame.rubric.length || Math.min(9, Math.floor(frame.max))}</Key>
          </span>
        )}
      </div>
      {frame.rubric.length > 0 && (
        <div className="mt-3 space-y-1">
          {frame.rubric.map(line => {
            const on = form.rubric.includes(line.id);
            return (
              <button
                key={line.id}
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(line.id)}
                className={cn(
                  'flex min-h-[46px] w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-9',
                  on
                    ? 'bg-card shadow-panel'
                    : 'text-soft max-md:shadow-[inset_0_0_0_1px_var(--input)] hover:bg-accent/60'
                )}
              >
                <span
                  className={cn(
                    'grid size-5 shrink-0 place-items-center rounded-sm md:size-4',
                    on ? 'bg-primary text-primary-foreground' : 'shadow-[inset_0_0_0_1.5px_var(--faint)]'
                  )}
                >
                  <Check
                    strokeWidth={3}
                    className={cn('size-3 transition-transform duration-200 ease-spring', !on && 'scale-0')}
                  />
                </span>
                <span className="min-w-0 flex-1">{line.label}</span>
                <span className="text-muted-foreground">+{points(line.points)}</span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
  const common = readComments()
    .filter(text => text !== form.comment)
    .slice(0, 3);
  const composer = (
    <div className="rounded-xl bg-card p-3 shadow-pop">
      <PictureTextarea
        aria-label="Comment for the student"
        value={form.comment}
        onChange={event => setForm({ ...form, comment: event.target.value })}
        placeholder={blind ? 'Comment for the student' : `Comment for ${at?.name.split(' ')[0] ?? 'the student'}`}
        className="min-h-12 bg-transparent px-1 py-0.5 shadow-none focus-visible:shadow-none md:px-1 md:text-[14px]"
      />
      <div className="mt-2 flex items-center gap-2">
        <div className="flex min-w-0 flex-1 gap-3 overflow-hidden">
          {common.map(text => (
            <button
              key={text}
              className="max-w-[170px] shrink-0 truncate text-xs text-muted-foreground hover:text-foreground max-md:hidden"
              onClick={() => setForm({ ...form, comment: form.comment ? `${form.comment.trim()} ${text}` : text })}
            >
              {text}
            </button>
          ))}
        </div>
        {!phone && (
          <span className="flex gap-1">
            <ModKey />
            <Key>Enter</Key>
          </span>
        )}
        {at?.returnPath && (
          <Button
            variant="secondary"
            title="The student can change it and hand it in again"
            disabled={!form.comment.trim() || giveBack.isPending}
            onClick={() => giveBack.mutate()}
          >
            Give back
          </Button>
        )}
        <Button className="max-md:flex-1" disabled={!valid || save.isPending} onClick={() => save.mutate()}>
          {waiting.some(entry => entry !== at) ? 'Save, next' : 'Save'}
        </Button>
      </div>
    </div>
  );
  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      {!phone && (
        <div className="flex w-[246px] shrink-0 flex-col pt-1">
          <div className="flex h-12 shrink-0 items-center pr-3 pl-5">
            <h1 className="min-w-0">
              <span className="block truncate text-[14px] leading-4 font-semibold">{frame.title}</span>
              <span className="block truncate text-xs text-muted-foreground">{frame.what}</span>
            </h1>
            <span className="ml-auto">{blindButton}</span>
          </div>
          <ScrollArea className="min-h-0 flex-1 pb-4">{everybody}</ScrollArea>
        </div>
      )}
      {phone && !at ? (
        <Page
          title={frame.title}
          note={frame.what}
          back={frame.back}
          actions={blindButton}
          place={{ courseId: frame.courseId }}
        >
          {entries.length ? <div className="pb-8">{everybody}</div> : <Empty title="Nobody has handed in yet" />}
        </Page>
      ) : !at ? (
        <Page title={frame.title} back={frame.back} place={{ courseId: frame.courseId }}>
          <Empty title="Nobody has handed in yet">Answers show up here as soon as students hand them in.</Empty>
        </Page>
      ) : (
        <Page
          title={nameOf(at)}
          plain
          foot
          back={frame.back}
          place={{ courseId: frame.courseId }}
          note={phone ? frame.title : blind ? undefined : <span className="font-mono text-xs">{at.number}</span>}
          actions={
            <>
              <span className="text-muted-foreground">
                {index + 1} of {entries.length}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Before"
                disabled={index < 1}
                onClick={() => open(entries[index - 1])}
              >
                <ChevronUp />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next"
                disabled={index >= entries.length - 1}
                onClick={() => open(entries[index + 1])}
              >
                <ChevronDown />
              </Button>
            </>
          }
          panel={
            phone
              ? undefined
              : {
                  title: 'Points',
                  content: (
                    <>
                      {grading}
                      {frame.answerKey && <PanelSection title="Your key">{frame.answerKey}</PanelSection>}
                      {scores.length > 1 && (
                        <PanelSection title="Given so far" count={scores.length}>
                          <div aria-hidden className="mt-2 flex h-[52px] items-end gap-1.5">
                            {bars.map((count, step) => (
                              <i
                                key={step}
                                className={cn(
                                  'flex-1 rounded-[3px] transition-[height] duration-300',
                                  count ? 'bg-muted-foreground' : 'bg-input'
                                )}
                                style={{ height: count ? `${14 + (86 * count) / Math.max(...bars)}%` : 4 }}
                              />
                            ))}
                          </div>
                          <div className="mt-1 flex text-[11px] text-muted-foreground">
                            <span>0</span>
                            <span className="ml-auto">{points(frame.max)}</span>
                          </div>
                        </PanelSection>
                      )}
                    </>
                  )
                }
          }
        >
          <ScrollArea key={at.key} className="min-h-0 flex-1 bg-card">
            <div className="mx-auto max-w-[700px] animate-in px-5 pt-5 pb-8 duration-150 fade-in-0 motion-reduce:animate-none md:px-6 md:pt-8">
              {frame.task && <div className="mb-6 rounded-lg bg-muted px-4 py-3">{frame.task}</div>}
              {at.note && <p className="mb-3 text-muted-foreground">{at.note}</p>}
              {at.body}
            </div>
          </ScrollArea>
          {phone ? (
            <div className="shrink-0 space-y-2.5 border-t bg-background px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {grading}
              {composer}
            </div>
          ) : (
            <div className="mx-auto w-full max-w-[700px] shrink-0 px-6 pb-5">{composer}</div>
          )}
        </Page>
      )}
    </div>
  );
}

const wordsIn = (answer: unknown) =>
  typeof answer === 'string' && answer.trim() ? `${answer.trim().split(/\s+/).length} words` : 'empty';

export function GradePage() {
  const id = Number(useParams().id);
  const [params] = useSearchParams();
  const questionId = Number(params.get('question')) || null;
  const path = questionId ? `/work/${id}/answers?questionId=${questionId}` : `/work/${id}/submissions`;
  const { data, error, refetch } = useQuery<Answers | Sheets>({ queryKey: [path], refetchOnWindowFocus: false });
  const frame = useMemo<Frame | null>(() => {
    if (!data) return null;
    if ('answers' in data) {
      const { question } = data;
      const content = question?.content as QuestionContent | undefined;
      return {
        title: data.work.title,
        what: 'One question, every student',
        back: '/to-grade',
        courseId: data.course.id,
        max: question?.points ?? 0,
        rubric: content?.kind === 'essay' ? content.rubric : [],
        missing: [],
        task: question && (
          <>
            <Prose className="text-[14px]">{question.prompt}</Prose>
            {question.figure && <Figure figure={question.figure} className="mt-3 md:h-44" />}
          </>
        ),
        answerKey: content?.kind === 'essay' && content.key ? <Prose>{content.key}</Prose> : undefined,
        entries: data.answers.map(row => ({
          key: `a${row.attemptId}`,
          name: row.name,
          picture: row.picture,
          number: row.number,
          aside: content?.kind === 'essay' ? wordsIn(row.answer) : '',
          given: row.given,
          comment: row.comment,
          rubric: row.rubric ?? [],
          done: row.given !== null,
          path: `/attempts/${row.attemptId}/items/${row.position}/points`,
          suggested: row.suggested,
          note:
            row.suggested !== null && row.given === null
              ? `The computer would give ${points(row.suggested)}.`
              : undefined,
          body:
            content?.kind === 'essay' ? (
              <Prose className="text-[16px] leading-[27px] text-foreground">
                {typeof row.answer === 'string' && row.answer.trim() ? row.answer : '*No answer.*'}
              </Prose>
            ) : (
              content && (
                <AnswerReview
                  teacher
                  content={withoutKey(content)}
                  answer={row.answer ?? null}
                  answerKey={content}
                  full={row.given === null ? null : row.given >= (question?.points ?? 0)}
                />
              )
            )
        }))
      };
    }
    const handed = data.people.filter(person => person.submission);
    return {
      title: data.work.title,
      what: 'Hand-ins',
      back: `/work/${id}`,
      courseId: data.course.id,
      max: data.work.points,
      rubric: [],
      missing: data.people.filter(person => !person.submission).map(person => person.name),
      task: data.work.body && (
        <details>
          <summary className="cursor-pointer font-medium">The task</summary>
          <Prose className="mt-2">{data.work.body}</Prose>
        </details>
      ),
      entries: handed
        .sort(
          (a, b) =>
            Number(Boolean(a.submission!.gradedAt)) - Number(Boolean(b.submission!.gradedAt)) ||
            a.name.localeCompare(b.name, 'tr')
        )
        .map(({ userId, name, picture, number, submission }) => ({
          key: `s${userId}`,
          name,
          picture,
          number,
          aside: submission!.daysLate ? `${submission!.daysLate} d late` : '',
          given: submission!.given,
          comment: submission!.comment,
          rubric: [],
          done: submission!.gradedAt !== null,
          path: `/submissions/${submission!.id}/points`,
          returnPath: `/submissions/${submission!.id}/return`,
          note: `Handed in ${moment(submission!.submittedAt!)}${submission!.daysLate ? `, ${submission!.daysLate} ${submission!.daysLate === 1 ? 'day' : 'days'} late${data.work.latePenalty ? `. ${points(submission!.daysLate * data.work.latePenalty)} points come off what you give.` : ''}` : ''}`,
          body: (
            <div className="space-y-5">
              {submission!.files.map(file =>
                file.mime.startsWith('image/') ? (
                  <a key={file.id} href={`/api/files/${file.id}`} target="_blank" rel="noreferrer">
                    <img
                      src={`/api/files/${file.id}`}
                      alt={file.name}
                      className="w-full rounded-lg shadow-[0_0_0_1px_var(--border)]"
                    />
                  </a>
                ) : (
                  <a
                    key={file.id}
                    href={`/api/files/${file.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-[60px] items-center gap-3 rounded-lg px-3 shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted"
                  >
                    <span className="grid size-9 place-items-center rounded-md bg-secondary text-soft">
                      {file.mime.startsWith('image/') ? (
                        <Image className="size-[17px]" />
                      ) : (
                        <FileText className="size-[17px]" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{file.name}</span>
                      <span className="text-muted-foreground">{size(file.bytes)}, opens in a new tab</span>
                    </span>
                  </a>
                )
              )}
              {submission!.text && (
                <Prose className="text-[16px] leading-[27px] text-foreground">{submission!.text}</Prose>
              )}
            </div>
          )
        }))
    };
  }, [data, id]);
  if (error)
    return (
      <Page title="Grade" back="/to-grade">
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (!frame)
    return (
      <Page title="Grade" back="/to-grade">
        <Loading />
      </Page>
    );
  return <Grader key={path} frame={frame} reload={refetch} />;
}
