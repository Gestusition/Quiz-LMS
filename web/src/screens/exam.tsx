'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, CloudOff, Flag, LayoutGrid, LoaderCircle } from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from '@/lib/router';
import { toast } from 'sonner';
import { isEmptyAnswer } from '../../../shared/content';
import type { AnswerValue } from '../../../shared/questions';
import { Figure } from '@/components/app/figure';
import { CourseIcon, Key, Ring } from '@/components/app/glyphs';
import { Prose } from '@/components/app/prose';
import { Failed, Loading } from '@/components/app/state';
import { points } from '@/components/app/work-row';
import { AnswerInput, letter } from '@/components/exam/answer';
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
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { usePhone } from '@/hooks/use-media';
import { api, messageOf, refresh } from '@/lib/api';
import { restart } from '@/lib/session';
import { Saver, type SaveState } from '@/lib/saver';
import { clock, countdown } from '@/lib/time';
import type { Attempt, AttemptItem } from '@/lib/types';
import { cn } from '@/lib/utils';

const PING_MS = 20_000;
const TYPING_MS = 700;
interface Given {
  answer: AnswerValue;
  flagged: boolean;
}

/** What the list of questions shows of an answer. */
function brief(item: AttemptItem, answer: AnswerValue): string {
  if (isEmptyAnswer(answer)) return '';
  if (item.content.kind === 'truth') return answer ? 'True' : 'False';
  if (item.content.kind === 'choice' || item.content.kind === 'choices')
    return item.content.options
      .flatMap((option, index) => ([answer].flat().includes(option.id) ? [letter(index)] : []))
      .join(' ');
  if (typeof answer === 'string') return item.content.kind === 'essay' ? 'Text' : answer;
  if (Array.isArray(answer)) return 'Sorted';
  return `${Object.values(answer as Record<string, string>).filter(value => value.trim()).length} cells`;
}

function Clock({
  endsAt,
  offset,
  onEnd,
  className
}: {
  endsAt: number;
  offset: number;
  onEnd: () => void;
  className?: string;
}) {
  const [now, setNow] = useState(() => Date.now() + offset);
  const ended = useRef(false);
  useEffect(() => {
    ended.current = false;
  }, [endsAt]);
  useEffect(() => {
    const tick = () => {
      const time = Date.now() + offset;
      setNow(time);
      if (time >= endsAt && !ended.current) {
        ended.current = true;
        onEnd();
      }
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [endsAt, offset, onEnd]);
  const rest = endsAt - now;
  return (
    <span
      role="timer"
      aria-label="Time left"
      className={cn('font-semibold tracking-[-0.03em]', rest < 5 * 60_000 && 'text-destructive', className)}
    >
      {countdown(rest)}
    </span>
  );
}

const Saved = ({ state, at }: { state: SaveState; at: string | null }) => (
  <span
    role="status"
    className={cn(
      'flex items-center gap-1.5',
      state === 'waiting' ? 'font-medium text-destructive' : 'text-muted-foreground'
    )}
  >
    {state === 'saving' ? (
      <LoaderCircle className="size-3.5 animate-spin" />
    ) : state === 'waiting' ? (
      <CloudOff className="size-3.5" />
    ) : (
      <Check className="size-3.5" />
    )}
    {state === 'saving'
      ? 'Saving'
      : state === 'waiting'
        ? 'No connection, kept here'
        : at
          ? `Saved ${at}`
          : 'Saved as you go'}
  </span>
);

function Running({ attempt }: { attempt: Attempt }) {
  const navigate = useNavigate();
  const phone = usePhone();
  const { id, items } = attempt;
  const offset = useMemo(() => Date.parse(attempt.now) - Date.now(), [attempt.now]);
  const [endsAt, setEndsAt] = useState(attempt.endsAt ? Date.parse(attempt.endsAt) : null);
  const [state, setState] = useState<SaveState>('saved');
  /** Answers that the server does not take, with the reason. */
  const [refused, setRefused] = useState<Record<number, string>>({});
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [list, setList] = useState(false);
  const [busy, setBusy] = useState(false);
  const leaving = useRef(false);
  const view = useRef<HTMLDivElement>(null);

  const leave = useCallback(
    async (message: string) => {
      if (leaving.current) return;
      leaving.current = true;
      await refresh('/attempts/', '/my/', '/work/', '/courses');
      toast(message);
      void navigate(`/attempts/${id}`, { replace: true });
    },
    [id, navigate]
  );

  const saver = useMemo(
    () =>
      new Saver({
        key: `exam-${id}`,
        store: localStorage,
        send: async (position, change) => {
          const saved = await api.put<{ savedAt: string | null; endsAt: string | null }>(
            `/attempts/${id}/items/${position}`,
            change
          );
          setSavedAt(clock(saved.savedAt ?? new Date()));
          setEndsAt(saved.endsAt ? Date.parse(saved.endsAt) : null);
        },
        onState: setState,
        onRefused: (position, message) =>
          setRefused(({ [position]: _old, ...others }) =>
            message === null ? others : { ...others, [position]: message }
          ),
        onClosed: error => {
          if (error.status !== 401) return void leave(error.message);
          // The address stays the same, so the exam goes on right after signing in.
          toast('You are signed out. Your answers are kept in this browser and go out as soon as you sign in again.', {
            duration: 20_000
          });
          void restart();
        }
      }),
    [id, leave]
  );
  useEffect(() => () => saver.stop(), [saver]);

  const [given, setGiven] = useState<Record<number, Given>>(() =>
    Object.fromEntries(
      items.map(item => {
        const unsent = saver.unsent.get(item.position);
        return [
          item.position,
          {
            answer: unsent?.answer !== undefined ? unsent.answer : (item.answer ?? null),
            flagged: unsent?.flagged ?? item.flagged
          }
        ];
      })
    )
  );
  const [at, setAt] = useState(() =>
    Math.max(1, items.find(item => isEmptyAnswer(given[item.position]!.answer))?.position ?? 1)
  );
  const item = items[at - 1]!;
  const own = given[at]!;
  const answered = items.filter(other => !isEmptyAnswer(given[other.position]!.answer)).length;
  const flagged = items.filter(other => given[other.position]!.flagged).length;

  const answer = useCallback(
    (value: AnswerValue, typing = false) => {
      setGiven(old => ({ ...old, [at]: { ...old[at]!, answer: value } }));
      saver.add(at, { answer: value }, typing ? TYPING_MS : 0);
    },
    [at, saver]
  );
  const flag = () => {
    setGiven(old => ({ ...old, [at]: { ...own, flagged: !own.flagged } }));
    saver.add(at, { flagged: !own.flagged });
  };
  const go = useCallback(
    (to: number) => {
      if (to < 1 || to > items.length) return;
      void saver.flush();
      setAt(to);
      setList(false);
      view.current?.scrollTo({ top: 0 });
    },
    [items.length, saver]
  );

  const handIn = useCallback(
    async (message: string, timeIsOver = false) => {
      setBusy(true);
      try {
        await saver.flush();
        const [bad] = saver.refusedAt;
        if (bad && !timeIsOver) {
          setAt(bad);
          setAsking(false);
          throw new Error(`The answer to question ${bad} is not saved yet. Change it first.`);
        }
        if (saver.unsent.size > saver.refusedAt.length)
          throw new Error(
            'Some answers are not sent yet, because there is no connection. They are kept here. Please try again in a moment.'
          );
        await api.post(`/attempts/${id}/hand-in`);
        await leave(message);
      } catch (error) {
        toast.error(messageOf(error));
        setBusy(false);
      }
    },
    [id, leave, saver]
  );
  // The server takes answers for a few more seconds, so the last one still arrives.
  const onEnd = useCallback(() => void handIn('The time is over. Your answers have been handed in.', true), [handIn]);

  useEffect(() => {
    const ping = async () => {
      try {
        const next = await api.post<{ endsAt: string | null; submittedAt: string | null }>(`/attempts/${id}/ping`);
        if (next.submittedAt) void leave('This quiz has been handed in.');
        setEndsAt(next.endsAt ? Date.parse(next.endsAt) : null);
      } catch {
        /* the next one may get through */
      }
    };
    const timer = setInterval(ping, PING_MS);
    const online = () => {
      void saver.flush();
      void ping();
    };
    const warn = (event: BeforeUnloadEvent) => {
      if (saver.unsent.size) event.preventDefault();
    };
    addEventListener('online', online);
    addEventListener('beforeunload', warn);
    return () => {
      clearInterval(timer);
      removeEventListener('online', online);
      removeEventListener('beforeunload', warn);
    };
  }, [id, leave, saver]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || asking || list) return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable]')) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        event.preventDefault();
        go(at + 1);
        return;
      }
      if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        event.preventDefault();
        go(at - 1);
        return;
      }
      const { content } = item;
      const ids =
        content.kind === 'choice' || content.kind === 'choices'
          ? content.options.map(option => option.id)
          : content.kind === 'truth'
            ? ['true', 'false']
            : [];
      const picked = ids[event.key.toUpperCase().charCodeAt(0) - 65];
      if (event.key.length !== 1 || picked === undefined) return;
      if (content.kind === 'choices') {
        const now = Array.isArray(own.answer) ? own.answer : [];
        answer(now.includes(picked) ? now.filter(other => other !== picked) : [...now, picked]);
      } else answer(content.kind === 'truth' ? picked === 'true' : picked);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [answer, asking, at, go, item, list, own.answer]);

  const total = endsAt ? endsAt - Date.parse(attempt.startedAt) : null;
  const grid = (
    <div className="grid grid-cols-5 gap-2">
      {items.map(other => {
        const text = brief(other, given[other.position]!.answer);
        return (
          <button
            key={other.position}
            onClick={() => go(other.position)}
            aria-current={other.position === at ? 'true' : undefined}
            aria-label={`Question ${other.position}, ${text ? 'answered' : 'empty'}${given[other.position]!.flagged ? ', marked' : ''}`}
            className={cn(
              'relative flex h-[58px] flex-col items-center justify-center rounded-lg',
              other.position === at
                ? 'shadow-[inset_0_0_0_2px_var(--brand)]'
                : text
                  ? 'bg-accent'
                  : 'text-muted-foreground shadow-[inset_0_0_0_1px_var(--input)]'
            )}
          >
            <span className="font-medium">{other.position}</span>
            <span className="h-4 max-w-full truncate px-1 text-[11.5px] leading-4 text-muted-foreground">{text}</span>
            {given[other.position]!.flagged && <Flag className="absolute top-1 right-1 size-3 fill-warn text-warn" />}
          </button>
        );
      })}
    </div>
  );
  const hint =
    item.content.kind === 'choice' || item.content.kind === 'choices'
      ? item.content.options.length
      : item.content.kind === 'truth'
        ? 2
        : 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh flex-col pt-[env(safe-area-inset-top)] md:flex-row">
        {phone ? (
          <header className="shrink-0 border-b px-5 pt-1 pb-3">
            <div className="flex h-12 items-center gap-3">
              {endsAt ? (
                <Clock endsAt={endsAt} offset={offset} onEnd={onEnd} className="text-[24px]" />
              ) : (
                <span className="truncate text-[18px] font-semibold">{attempt.work.title}</span>
              )}
              <span className="min-w-0 truncate text-[13px]">
                <Saved state={state} at={null} />
              </span>
              <Button variant="secondary" className="ml-auto h-10 px-3.5" onClick={() => setAsking(true)}>
                Hand in
              </Button>
            </div>
            <div aria-hidden className="mt-2 flex gap-[3px]">
              {items.map(other => (
                <i
                  key={other.position}
                  className={cn(
                    'h-1.5 flex-1 rounded-[2px] transition-colors',
                    other.position === at
                      ? 'bg-brand'
                      : isEmptyAnswer(given[other.position]!.answer)
                        ? 'bg-input'
                        : 'bg-foreground'
                  )}
                />
              ))}
            </div>
          </header>
        ) : (
          <aside className="flex w-[228px] shrink-0 flex-col p-2 pr-0">
            <h1 className="flex h-12 shrink-0 items-center gap-2 px-3 font-semibold">
              <CourseIcon course={attempt.course} />
              <span className="truncate">{attempt.work.title}</span>
            </h1>
            {endsAt && total && (
              <div className="px-3 pb-3">
                <Clock endsAt={endsAt} offset={offset} onEnd={onEnd} className="text-[26px] leading-8" />
                <TimeBar endsAt={endsAt} offset={offset} total={total} />
              </div>
            )}
            <ScrollArea className="min-h-0 flex-1 px-1">
              <ol>
                {items.map(other => {
                  const own = given[other.position]!;
                  const text = brief(other, own.answer);
                  return (
                    <li key={other.position}>
                      <button
                        onClick={() => go(other.position)}
                        aria-current={other.position === at ? 'true' : undefined}
                        className={cn(
                          'relative flex h-[30px] w-full items-center gap-2.5 rounded-md px-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          other.position === at ? 'font-medium' : !text && 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {other.position === at && (
                          <motion.span
                            layoutId="question"
                            transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
                            className="absolute inset-0 -z-10 rounded-md bg-accent"
                          />
                        )}
                        <Ring
                          state={refused[other.position] ? 'bad' : text ? 'sent' : 'todo'}
                          label={refused[other.position] ? 'Not saved' : text ? 'Answered' : 'Empty'}
                          className="md:size-3.5"
                        />
                        Question {other.position}
                        {own.flagged && <Flag aria-label="Marked" className="size-3.5 fill-warn text-warn" />}
                        <span className="ml-auto max-w-[70px] truncate text-xs font-normal text-muted-foreground">
                          {text}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </ScrollArea>
            <div className="shrink-0 px-3 py-2.5">
              <Saved state={state} at={savedAt} />
            </div>
          </aside>
        )}

        <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-card md:m-2 md:overflow-hidden md:rounded-lg md:shadow-panel">
          {!phone && (
            <header className="flex h-12 shrink-0 items-center gap-1.5 border-b px-4">
              <span className="text-muted-foreground">
                Question {at} of {items.length}, {points(item.points)} {item.points === 1 ? 'point' : 'points'}
              </span>
              <Button variant="secondary" className="ml-auto" aria-pressed={own.flagged} onClick={flag}>
                <Flag className={cn(own.flagged && 'animate-pop fill-warn text-warn')} />
                {own.flagged ? 'Marked' : 'Come back later'}
              </Button>
              <Button variant="secondary" onClick={() => setAsking(true)}>
                Hand in
              </Button>
            </header>
          )}
          <ScrollArea viewportRef={view} className="min-h-0 flex-1">
            {/* The question before is gone at once. While it faded out, a quick answer could land on it and get lost. */}
            <motion.div
              key={at}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14 }}
              className="mx-auto max-w-[740px] px-5 pt-4 pb-10 md:px-6 md:pt-11"
            >
              {phone && (
                <p className="mb-2 flex text-[14px] text-muted-foreground">
                  <span>
                    Question {at} of {items.length}
                  </span>
                  <span className="ml-auto">
                    {points(item.points)} {item.points === 1 ? 'point' : 'points'}
                  </span>
                </p>
              )}
              <Prose className="text-[18px] leading-[27px] font-medium tracking-[-0.01em] text-foreground md:text-[19px] md:leading-[29px]">
                {item.prompt}
              </Prose>
              {item.figure && <Figure figure={item.figure} className="mt-5" />}
              <div className="mt-5">
                <AnswerInput content={item.content} answer={own.answer} onChange={answer} />
                {refused[at] && (
                  <p role="alert" className="mt-2 text-destructive">
                    This answer is not saved: {refused[at]}
                  </p>
                )}
              </div>
              {item.hint && (
                <details className="mt-5 text-soft">
                  <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">
                    Show a hint
                  </summary>
                  <Prose className="mt-2">{item.hint}</Prose>
                </details>
              )}
            </motion.div>
          </ScrollArea>
          <footer className="flex shrink-0 items-center gap-2.5 border-t px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:h-14 md:px-4 md:py-0">
            {phone ? (
              <>
                <Button variant="ghost" size="icon" aria-label="Back" disabled={at === 1} onClick={() => go(at - 1)}>
                  <ArrowLeft />
                </Button>
                <Button variant="ghost" size="icon" aria-label="All questions" onClick={() => setList(true)}>
                  <LayoutGrid />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Come back later"
                  aria-pressed={own.flagged}
                  onClick={flag}
                >
                  <Flag className={cn(own.flagged && 'animate-pop fill-warn text-warn')} />
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" className="md:h-8" disabled={at === 1} onClick={() => go(at - 1)}>
                  <ArrowLeft />
                  Back
                </Button>
                <span className="mx-auto hidden items-center gap-1.5 text-muted-foreground lg:flex">
                  {hint > 0 && (
                    <>
                      {Array.from({ length: hint }, (_, index) => (
                        <Key key={index}>{letter(index)}</Key>
                      ))}
                      <span className="mr-3">to answer</span>
                    </>
                  )}
                  <Key>↑</Key>
                  <Key>↓</Key>to move
                </span>
              </>
            )}
            {at < items.length ? (
              <Button size="lg" className="ml-auto lg:ml-0" onClick={() => go(at + 1)}>
                Next
                <ArrowRight />
              </Button>
            ) : (
              <Button size="lg" className="ml-auto lg:ml-0" onClick={() => setAsking(true)}>
                Hand in
              </Button>
            )}
          </footer>
        </main>
      </div>

      <Sheet open={list} onOpenChange={setList}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          aria-describedby={undefined}
          className="gap-0 rounded-t-[18px] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] data-[side=bottom]:max-h-[86dvh]"
        >
          <i aria-hidden className="mx-auto mt-2.5 mb-1 h-1 w-9 shrink-0 rounded-full bg-thumb" />
          <div className="flex h-12 shrink-0 items-center">
            <SheetTitle className="text-[18px] font-semibold">Questions</SheetTitle>
            <span className="ml-auto text-muted-foreground">{answered} answered</span>
          </div>
          <div className="min-h-0 overflow-y-auto pb-5">{grid}</div>
          <Button
            size="lg"
            className="ml-auto flex w-fit"
            onClick={() => {
              setList(false);
              setAsking(true);
            }}
          >
            Hand in
          </Button>
        </SheetContent>
      </Sheet>

      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {answered === items.length
                ? 'Hand in the quiz?'
                : `Hand in with ${items.length - answered} empty ${items.length - answered === 1 ? 'question' : 'questions'}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {answered} of {items.length} are answered{flagged ? `, and you marked ${flagged} to come back to` : ''}.
              After this you cannot change anything.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="secondary" disabled={busy}>
              Keep writing
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={event => {
                event.preventDefault();
                void handIn('Handed in.');
              }}
            >
              {busy ? 'Handing in' : 'Hand in'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MotionConfig>
  );
}

function TimeBar({ endsAt, offset, total }: { endsAt: number; offset: number; total: number }) {
  const [share, setShare] = useState(0);
  useEffect(() => {
    const tick = () => setShare(Math.min(1, Math.max(0, 1 - (endsAt - Date.now() - offset) / total)));
    tick();
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, [endsAt, offset, total]);
  return (
    <div aria-hidden className="mt-2 h-1 overflow-hidden rounded-full bg-input">
      <i
        className="block h-full origin-left bg-foreground transition-transform duration-1000 ease-linear"
        style={{ transform: `scaleX(${share})` }}
      />
    </div>
  );
}

export function Exam() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  // Read once. From then on the answers in this page are the newest ones.
  const { data, error, refetch } = useQuery<Attempt>({
    queryKey: [`/attempts/${id}`],
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false
  });
  useEffect(() => {
    if (data?.submittedAt) void navigate(`/attempts/${id}`, { replace: true });
  }, [data, id, navigate]);
  useEffect(() => {
    if (data) document.title = `${data.work.title} | Quiz LMS`;
  }, [data]);
  if (error)
    return (
      <div className="grid h-dvh place-items-center">
        <Failed error={error} retry={refetch} />
      </div>
    );
  if (!data || data.submittedAt) return <Loading shape="text" className="h-dvh" />;
  return <Running key={id} attempt={data} />;
}
