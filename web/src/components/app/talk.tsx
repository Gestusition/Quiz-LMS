import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowUp,
  Check,
  ChevronRight,
  FileText,
  ListPlus,
  Megaphone,
  NotebookPen,
  RefreshCw,
  Square
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from '@/lib/router';
import { toast } from 'sonner';
import { withoutKey } from '../../../../shared/content';
import type { QuestionParsed } from '../../../../shared/questions';
import type { ChatPart, Passage } from '../../../../shared/chat';
import { AnswerReview } from '@/components/exam/answer';
import { QUESTION_KIND } from '@/components/exam/question-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { api, messageOf, refresh } from '@/lib/api';
import { useAssistant, type Talk as Said } from '@/lib/assistant';
import { useUser } from '@/lib/session';
import type { Course, Thread, Week, Work } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Choice } from './controls';
import { CourseIcon, Key, Thinking } from './glyphs';
import { Inline, Prose } from './prose';
import { QuestionPlanForm } from './question-plan';
import { points } from './work-row';

const fail = (error: unknown) => {
  toast.error(messageOf(error));
};
const EASE = { duration: 0.3, ease: [0.32, 0.72, 0, 1] } as const;

/** Where something comes from. A click shows the passage with its surroundings. */
function Source({ passage }: { passage: Passage }) {
  const [open, setOpen] = useState(false);
  const { data } = useQuery<{ content: string; before: string; after: string; weekId: number | null }>({
    queryKey: [`/passages/${passage.id}`],
    enabled: open,
    staleTime: Infinity,
    retry: false
  });
  const { error } = useQuery({ queryKey: [`/passages/${passage.id}`], enabled: false });
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="inline-flex h-9 max-w-full items-center gap-1.5 rounded-md bg-muted px-2.5 text-[13px] text-soft outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-accent md:h-6 md:px-2 md:text-xs">
        <FileText aria-hidden className="size-3 shrink-0" />
        <span className="truncate">{[passage.title, passage.place].filter(Boolean).join(', ')}</span>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-80 w-[min(420px,calc(100vw-2rem))] gap-2 overflow-y-auto">
        <p className="font-medium">{[passage.title, passage.place].filter(Boolean).join(', ')}</p>
        {data ? (
          <p className="leading-[1.6] whitespace-pre-wrap text-muted-foreground">
            {data.before.slice(-260)} <mark className="bg-transparent text-foreground">{data.content}</mark>{' '}
            {data.after.slice(0, 260)}
          </p>
        ) : error ? (
          <p className="text-muted-foreground">This passage is no longer in the course.</p>
        ) : (
          <Thinking label="Opening" />
        )}
        {data?.weekId && (
          <Link to={`/weeks/${data.weekId}`} className="font-medium underline underline-offset-4">
            Open the week
          </Link>
        )}
      </PopoverContent>
    </Popover>
  );
}
const Sources = ({ list }: { list: Passage[] }) =>
  list.length > 0 && (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {list.map(passage => (
        <Source key={passage.id} passage={passage} />
      ))}
    </div>
  );

const Card = ({
  icon,
  title,
  aside,
  children
}: {
  icon: React.ReactNode;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <motion.section
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    transition={EASE}
    className="my-3 overflow-hidden rounded-xl bg-card shadow-panel"
  >
    <header className="flex min-h-11 items-center gap-2.5 border-b px-3.5 md:min-h-10">
      <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>
      <h3 className="min-w-0 flex-1 truncate font-medium">{title}</h3>
      {aside}
    </header>
    {children}
  </motion.section>
);

function Questions({ part, last }: { part: Extract<ChatPart, { kind: 'questions' }>; last: boolean }) {
  const { scene, say, answer } = useAssistant();
  const navigate = useNavigate();
  const [out, setOut] = useState<number[]>([]);
  const [shown, setShown] = useState<number | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const items = useMemo(() => part.items.map(item => ({ ...item, question: item.question as QuestionParsed })), [part]);
  const kept = items.filter((_, index) => !out.includes(index));
  const { data: work } = useQuery<Work>({ queryKey: [`/work/${scene.workId}`], enabled: Boolean(scene.workId) });
  const quiz = work?.kind === 'quiz' && work.courseId === part.courseId && !work.started ? work : null;
  const add = useMutation({
    mutationFn: async (to: 'bank' | 'quiz' | 'new') => {
      const workId =
        to === 'quiz'
          ? quiz!.id
          : to === 'new'
            ? (
                await api.post<Work>(`/courses/${part.courseId}/work`, {
                  kind: 'quiz',
                  title: part.title.slice(0, 120),
                  weekId: scene.weekId ?? null,
                  closesAt: null
                })
              ).id
            : null;
      if (to === 'new' && part.minutes) await api.patch(`/work/${workId}`, { quiz: { minutes: part.minutes } });
      const { added } = await api.post<{ added: number }>(`/courses/${part.courseId}/questions/many`, {
        questions: kept.map(item => item.question),
        workId
      });
      return { to, workId, added };
    },
    onSuccess: ({ to, workId, added }) => {
      void refresh(`/courses/${part.courseId}`, '/work/', '/my/');
      setDone(
        to === 'bank'
          ? added === kept.length
            ? 'In the question bank'
            : `In the bank, ${kept.length - added} were there already`
          : to === 'quiz'
            ? `In ${quiz?.title}`
            : 'In a new quiz'
      );
      if (to === 'new' && workId) void navigate(`/work/${workId}`);
    },
    onError: fail
  });
  return (
    <Card
      icon={<NotebookPen />}
      title={part.title}
      aside={
        <span className="text-muted-foreground">
          {points(kept.reduce((sum, item) => sum + item.question.points, 0))} points
        </span>
      }
    >
      <ol>
        {items.map(({ question, sources }, index) => {
          const { label, icon: Icon } = QUESTION_KIND[question.content.kind];
          const on = !out.includes(index);
          const open = shown === index;
          return (
            <li key={index} className="border-b last:border-0">
              <div
                className={cn('flex items-start gap-2.5 px-3.5 py-2.5 transition-opacity md:py-2', !on && 'opacity-45')}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  aria-label={`Keep question ${index + 1}`}
                  disabled={Boolean(done)}
                  onClick={() => setOut(on ? [...out, index] : out.filter(other => other !== index))}
                  className={cn(
                    'relative mt-0.5 grid size-5 shrink-0 place-items-center rounded-sm outline-none before:absolute before:-inset-2 focus-visible:ring-2 focus-visible:ring-ring md:size-4',
                    on ? 'bg-primary text-primary-foreground' : 'shadow-[inset_0_0_0_1.5px_var(--faint)]'
                  )}
                >
                  <Check
                    strokeWidth={3}
                    className={cn('size-3 transition-transform duration-200 ease-spring', !on && 'scale-0')}
                  />
                </button>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setShown(open ? null : index)}
                  className="group flex min-w-0 flex-1 gap-2 text-left outline-none focus-visible:underline"
                >
                  <span className={cn('min-w-0 flex-1', !open && 'line-clamp-2')}>
                    <Inline>{question.prompt}</Inline>
                  </span>
                  <Icon aria-label={label} className="mt-0.5 size-4 shrink-0 text-muted-foreground md:size-3.5" />
                  <ChevronRight
                    aria-hidden
                    className={cn(
                      'mt-0.5 size-4 shrink-0 text-faint transition-transform duration-200 ease-panel md:size-3.5',
                      open && 'rotate-90'
                    )}
                  />
                </button>
              </div>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={EASE}
                    className="overflow-hidden"
                  >
                    <div className="px-3.5 pb-3.5 pl-10">
                      <AnswerReview
                        content={withoutKey(question.content)}
                        answer={null}
                        answerKey={question.content}
                        full={null}
                        bare
                      />
                      {question.explanation && <Prose className="mt-2.5">{question.explanation}</Prose>}
                      <Sources list={sources} />
                      {last && !done && (
                        <Button
                          variant="ghost"
                          className="mt-2 -ml-4 md:-ml-3.5"
                          disabled={answer !== null}
                          onClick={() =>
                            void say(
                              `Replace question ${index + 1} with another one of the same kind and level. Keep the others as they are.`
                            )
                          }
                        >
                          <RefreshCw />
                          Another one
                        </Button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ol>
      <footer className="flex min-h-12 flex-wrap items-center gap-1.5 border-t px-3 py-2">
        {done ? (
          <p role="status" className="flex items-center gap-2 px-0.5 text-ok">
            <Check className="size-4" />
            {done}
          </p>
        ) : (
          <>
            {quiz && (
              <Button disabled={!kept.length || add.isPending} onClick={() => add.mutate('quiz')}>
                Add to this quiz
              </Button>
            )}
            <Button
              variant={quiz ? 'secondary' : 'default'}
              disabled={!kept.length || add.isPending}
              onClick={() => add.mutate('bank')}
            >
              {quiz ? 'To the bank' : `Keep ${kept.length}`}
            </Button>
            <Button variant="ghost" disabled={!kept.length || add.isPending} onClick={() => add.mutate('new')}>
              New quiz
            </Button>
          </>
        )}
      </footer>
    </Card>
  );
}

function WeekText({ part }: { part: Extract<ChatPart, { kind: 'week' }> }) {
  const navigate = useNavigate();
  const [done, setDone] = useState(false);
  const { data: course } = useQuery<Course>({ queryKey: [`/courses/${part.courseId}`] });
  const week = course?.weeks.find(row => row.id === part.weekId);
  const body = { title: part.title, summary: part.summary, body: part.body };
  const reload = () => refresh(`/courses/${part.courseId}`, '/weeks/', '/my/');
  const use = useMutation({
    mutationFn: async () => {
      if (!week) {
        const after = course?.weeks.at(-1);
        const start = after
          ? new Date(Date.parse(after.startsOn) + 7 * 86_400_000)
          : new Date(`${course!.term.startsOn}T00:00:00Z`);
        const day = (value: Date) => value.toISOString().slice(0, 10);
        const made = await api.post<Week>(`/courses/${part.courseId}/weeks`, {
          ...body,
          startsOn: day(start),
          endsOn: day(new Date(start.getTime() + 4 * 86_400_000))
        });
        return { id: made.id, old: null };
      }
      const old = await api.get<Week>(`/weeks/${week.id}`);
      await api.patch(`/weeks/${week.id}`, body);
      return { id: week.id, old: { title: old.title, summary: old.summary, body: old.body } };
    },
    onSuccess: ({ id, old }) => {
      setDone(true);
      void reload();
      void navigate(`/weeks/${id}`);
      if (old)
        toast('The text of the week is new.', {
          action: { label: 'Undo', onClick: () => void api.patch(`/weeks/${id}`, old).then(reload, fail) }
        });
    },
    onError: fail
  });
  return (
    <Card icon={<FileText />} title={part.title}>
      <div className="max-h-[46dvh] overflow-y-auto px-3.5 py-3">
        {part.summary && <p className="mb-2 text-muted-foreground">{part.summary}</p>}
        <Prose>{part.body}</Prose>
        <Sources list={part.sources} />
      </div>
      <footer className="flex min-h-12 items-center border-t px-3 py-2">
        {done ? (
          <p role="status" className="flex items-center gap-2 px-0.5 text-ok">
            <Check className="size-4" />
            Saved
          </p>
        ) : (
          <Button disabled={use.isPending || !course} onClick={() => use.mutate()}>
            {week ? `Put it into week ${week.number}` : 'Add as a new week'}
          </Button>
        )}
      </footer>
    </Card>
  );
}

function Letter({ part }: { part: Extract<ChatPart, { kind: 'letter' }> }) {
  const [form, setForm] = useState({ title: part.title, body: part.body });
  const [sent, setSent] = useState<number | null>(null);
  const { data: course } = useQuery<Course>({ queryKey: [`/courses/${part.courseId}`] });
  const send = useMutation({
    mutationFn: () => api.post<Thread>('/threads', { kind: 'news', courseId: part.courseId, ...form, open: true }),
    onSuccess: thread => {
      setSent(thread.id);
      void refresh('/inbox');
    },
    onError: fail
  });
  return (
    <Card icon={<Megaphone />} title="Message to the course">
      <div className="space-y-2 p-3">
        <Input
          aria-label="Title"
          value={form.title}
          disabled={sent !== null}
          onChange={event => setForm({ ...form, title: event.target.value })}
        />
        <Textarea
          aria-label="Message"
          value={form.body}
          disabled={sent !== null}
          onChange={event => setForm({ ...form, body: event.target.value })}
          className="max-h-72 min-h-28"
        />
      </div>
      <footer className="flex min-h-12 items-center border-t px-3 py-2">
        {sent ? (
          <Link to={`/inbox/${sent}`} className="flex items-center gap-2 px-0.5 text-ok">
            <Check className="size-4" />
            Sent
          </Link>
        ) : (
          <Button disabled={send.isPending || !form.title.trim() || !form.body.trim()} onClick={() => send.mutate()}>
            Send to {course?.students ?? ''} students
          </Button>
        )}
      </footer>
    </Card>
  );
}

/** What the assistant did, folded into one line. */
const Steps = ({ labels, running }: { labels: string[]; running: boolean }) => (
  <div className="my-1.5 text-muted-foreground">
    {running ? (
      <AnimatePresence mode="wait">
        <motion.span
          key={labels.at(-1)}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -5 }}
          transition={{ duration: 0.15 }}
          className="inline-block"
        >
          <Thinking label={labels.at(-1)!} />
        </motion.span>
      </AnimatePresence>
    ) : labels.length === 1 ? (
      labels[0]
    ) : (
      <details>
        <summary className="cursor-pointer">{labels.length} steps</summary>
        <ul className="mt-1 ml-3.5 list-disc pl-2 marker:text-faint">
          {labels.map((label, index) => (
            <li key={index}>{label}</li>
          ))}
        </ul>
      </details>
    )}
  </div>
);

function Parts({ parts, running, last }: { parts: ChatPart[]; running: boolean; last: boolean }) {
  const groups: (Exclude<ChatPart, { kind: 'step' }> | { kind: 'steps'; labels: string[] })[] = [];
  for (const part of parts) {
    const before = groups.at(-1);
    if (part.kind !== 'step') groups.push(part);
    else if (before?.kind === 'steps') before.labels.push(part.label);
    else groups.push({ kind: 'steps', labels: [part.label] });
  }
  const end = groups.length - 1;
  return (
    <div className="min-w-0">
      {groups.map((part, index) =>
        part.kind === 'steps' ? (
          <Steps key={index} labels={part.labels} running={running && index === end} />
        ) : part.kind === 'text' ? (
          <Prose key={index} className="my-1.5 text-foreground/90 md:text-[13.5px]">
            {part.text}
          </Prose>
        ) : part.kind === 'questions' ? (
          <Questions
            key={index}
            part={part}
            last={last && !groups.slice(index + 1).some(other => other.kind === 'questions')}
          />
        ) : part.kind === 'week' ? (
          <WeekText key={index} part={part} />
        ) : part.kind === 'letter' ? (
          <Letter key={index} part={part} />
        ) : (
          <p key={index} role="alert" className="my-2 text-destructive">
            {part.text}
          </p>
        )
      )}
      {running && groups.at(-1)?.kind !== 'steps' && groups.at(-1)?.kind !== 'text' && (
        <div className="my-1.5">
          <Thinking label="Thinking" />
        </div>
      )}
    </div>
  );
}

const Message = ({ said, last }: { said: Said; last: boolean }) =>
  said.fromUser ? (
    <li className="my-4 ml-10 w-fit max-w-full justify-self-end rounded-xl rounded-br-sm bg-accent px-3.5 py-2 break-words whitespace-pre-wrap">
      {said.parts[0]?.kind === 'text' ? said.parts[0].text : ''}
    </li>
  ) : (
    <li className="min-w-0">
      <Parts parts={said.parts} running={false} last={last} />
    </li>
  );

function useIdeas() {
  const { scene } = useAssistant();
  const { data: work } = useQuery<Work>({ queryKey: [`/work/${scene.workId}`], enabled: Boolean(scene.workId) });
  if (work?.kind === 'quiz' && work.started)
    return [
      'What did the class find hard in this quiz?',
      'Write a message to the course about the results of this quiz',
      'Write 3 questions that practise the weakest topic of this quiz'
    ];
  if (work?.kind === 'quiz')
    return [
      'Write 5 questions for this quiz',
      'What is missing in this quiz?',
      'Write one essay question with a rubric for this quiz'
    ];
  if (scene.weekId)
    return [
      'Draft the text of this week',
      'Write 5 questions on this week',
      'Explain the hardest idea of this week in three sentences'
    ];
  return ['Write 5 questions on the last week', 'Plan the next week', 'Write a message about what comes next'];
}

/** The talk itself. It stands in the panel at the side and in the window that comes with Ctrl and K. */
export function Talk({ wide, autoFocus }: { wide?: boolean; autoFocus?: boolean }) {
  const store = useAssistant();
  const user = useUser();
  const { talk, answer, draft, setDraft, say, stop, state, mine, courseId, setChosen, fixed, setOpen } = store;
  const ideas = useIdeas();
  const [planning, setPlanning] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  useEffect(() => {
    const box = scroller.current;
    if (box && follow.current) box.scrollTop = box.scrollHeight;
  }, [talk, answer]);
  const send = (text = draft) => {
    if (!text.trim() || answer) return;
    follow.current = true;
    setDraft('');
    void say(text);
  };
  const course = mine.find(row => row.id === courseId);
  if (state && !state.ready)
    return (
      <div className="grid flex-1 place-content-center justify-items-center gap-1.5 p-8 text-center">
        <p className="font-medium">No language model yet</p>
        <p className="max-w-[34ch] text-muted-foreground">
          {user.role === 'admin'
            ? 'Connect one in the settings. Everybody who teaches can use it then.'
            : 'An administrator can connect one for the school, or you add a key of your own.'}
        </p>
        <Button asChild className="mt-3">
          <Link
            to={user.role === 'admin' ? '/settings#assistant' : '/account#assistant'}
            onClick={() => setOpen(false)}
          >
            Connect
          </Link>
        </Button>
      </div>
    );
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scroller}
        onScroll={event => {
          const box = event.currentTarget;
          follow.current = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
        }}
        className={cn(
          'min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-color:var(--thumb)_transparent] [scrollbar-width:thin]',
          wide ? 'px-5' : 'px-4'
        )}
      >
        {planning ? (
          <QuestionPlanForm onDone={() => setPlanning(false)} />
        ) : !talk.length && !answer ? (
          <div className={cn('grid gap-2 pt-4 pb-4', wide && 'sm:grid-cols-3')}>
            {ideas.map((idea, index) => (
              <motion.button
                key={idea}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...EASE, delay: index * 0.05 }}
                onClick={() => send(idea)}
                disabled={!courseId}
                className="rounded-xl bg-card px-3.5 py-3 text-left text-soft shadow-panel transition-shadow outline-none hover:text-foreground hover:shadow-[0_0_0_1px_var(--thumb)] focus-visible:ring-2 focus-visible:ring-ring"
              >
                {idea}
              </motion.button>
            ))}
          </div>
        ) : (
          <ol aria-live="polite" aria-busy={answer !== null} className="grid grid-cols-[minmax(0,1fr)] pt-1 pb-4">
            {talk.map((said, index) => (
              <Message key={said.id} said={said} last={index === talk.length - 1 && !answer} />
            ))}
            {answer && (
              <li className="min-w-0">
                <Parts parts={answer} running last={false} />
              </li>
            )}
          </ol>
        )}
      </div>
      <div className={cn('shrink-0', wide ? 'border-t p-3' : 'p-3 pt-1')}>
        <div className={cn('rounded-xl bg-card p-2.5', wide ? 'shadow-none' : 'shadow-pop')}>
          <Textarea
            aria-label="Ask the assistant"
            autoFocus={autoFocus}
            rows={1}
            value={draft}
            placeholder={course ? `Ask about ${course.title}` : 'You do not teach a course yet'}
            disabled={!course}
            onChange={event => setDraft(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send();
              }
            }}
            className="max-h-44 min-h-9 bg-transparent px-1.5 py-1 shadow-none focus-visible:shadow-none md:px-1.5 md:text-[13.5px]"
          />
          <div className="mt-1 flex items-center gap-2">
            {course && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Plan questions"
                title="Plan questions"
                aria-pressed={planning}
                disabled={answer !== null}
                onClick={() => setPlanning(!planning)}
              >
                <ListPlus />
              </Button>
            )}
            {course &&
              (fixed || mine.length < 2 ? (
                <span className="flex min-w-0 items-center gap-1.5 px-1.5 text-[13px] text-muted-foreground md:text-xs">
                  <CourseIcon course={course} className="size-3.5" />
                  <span className="truncate">{course.title}</span>
                </span>
              ) : (
                <Choice
                  label="Course"
                  value={courseId}
                  onChange={setChosen}
                  items={mine.map(row => ({ value: row.id as number | null, label: row.title }))}
                  className="h-9 w-auto max-w-[60%] bg-transparent px-1.5 text-[13px] text-muted-foreground shadow-none data-[size=default]:h-9 md:h-7 md:px-1.5 md:text-xs md:data-[size=default]:h-7"
                />
              ))}
            <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground max-md:[&>*]:hidden">
              {wide && (
                <>
                  <Key>Shift</Key>
                  <Key>Enter</Key>
                  <span>new line</span>
                </>
              )}
            </span>
            {answer ? (
              <Button size="icon" aria-label="Stop" title="Stop" onClick={stop} className="rounded-full">
                <Square className="size-3 fill-current" />
              </Button>
            ) : (
              <Button
                size="icon"
                aria-label="Send"
                disabled={!draft.trim() || !course}
                onClick={() => send()}
                className="rounded-full"
              >
                <ArrowUp />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
