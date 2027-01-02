'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Ellipsis, GripVertical, Info, Library, Plus, Radio, Scale, TriangleAlert, X } from 'lucide-react';
import { AnimatePresence, motion, Reorder, useDragControls } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from '@/lib/router';
import { toast } from 'sonner';
import type { QuestionKind } from '../../../shared/questions';
import { CopyItems } from '@/components/app/copy-menu';
import { Choice, DraftState, NumberInput, Quiet, Toggle, WhenInput } from '@/components/app/controls';
import { Field } from '@/components/app/field';
import { CourseIcon, Ring } from '@/components/app/glyphs';
import { Facts, Page, PanelSection, useCrowded } from '@/components/app/page';
import { Inline, Prose } from '@/components/app/prose';
import { Empty, Loading } from '@/components/app/state';
import { Templates } from '@/components/app/quiz-templates';
import { ShareDialog } from '@/components/app/share';
import { PeoplePicker } from '@/components/app/people-picker';
import { KIND, points } from '@/components/app/work-row';
import { PENALTIES, QUESTION_KIND } from '@/components/exam/question-form';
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
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { PictureTextarea } from '@/components/app/picture';
import { Textarea } from '@/components/ui/textarea';
import { usePhone } from '@/hooks/use-media';
import { useDraft } from '@/hooks/use-draft';
import { api, client, messageOf, refresh } from '@/lib/api';
import { clock, due, shortDay } from '@/lib/time';
import type { Clashes, Course, Picked, Question, QuestionList, Work } from '@/lib/types';
import { cn } from '@/lib/utils';
import { spread } from '../../../shared/quiz';
import { fold } from '../../../shared/text';
import { QuestionEditor, ViewSwitch } from './questions';

type Row = Work['questions'][number];
const fail = (error: unknown) => {
  toast.error(messageOf(error));
};
const keep = (work: Work) => {
  client.setQueryData([`/work/${work.id}`], work);
  void refresh(`/courses/${work.courseId}`, '/my/', '/to-grade');
};

export const workState = (work: { publishedAt: string | null; opensAt: string | null; closesAt: string | null }) =>
  !work.publishedAt
    ? { label: 'Draft', ring: 'soon' as const }
    : work.closesAt && Date.parse(work.closesAt) <= Date.now()
      ? { label: 'Closed', ring: 'ok' as const }
      : work.opensAt && Date.parse(work.opensAt) > Date.now()
        ? { label: 'Published, not open yet', ring: 'todo' as const }
        : { label: 'Open', ring: 'half' as const };

/** What else the students of a quiz have to write around that time. */
const useClashes = (work: Work) =>
  useQuery<Clashes>({
    queryKey: [`/work/${work.id}/clashes`, work.opensAt, work.closesAt, work.quiz?.minutes ?? null],
    queryFn: () => api.get<Clashes>(`/work/${work.id}/clashes`),
    enabled: work.kind === 'quiz' && work.reach === 'own' && Boolean(work.closesAt),
    // The line stays while a new time is saved, and does not blink.
    placeholderData: old => old
  });
const people = (count: number) => `${count} ${count === 1 ? 'student' : 'students'}`;
const spanOf = ({ opensAt, closesAt }: { opensAt: string; closesAt: string }) =>
  `${due(opensAt).replace(/^T(omorrow)/, 't$1')} to ${shortDay(opensAt) === shortDay(closesAt) ? clock(closesAt) : due(closesAt)}`;

/** Under the times of a quiz. Only what nobody can write together is a warning. */
function ClashNote({ work }: { work: Work }) {
  const { data = [] } = useClashes(work);
  return (
    <AnimatePresence initial={false}>
      {work.closesAt &&
        data.map(other => (
          <motion.p
            key={other.id}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
            className="overflow-hidden text-[13px] leading-[18px] text-muted-foreground md:text-xs"
          >
            <span className="flex gap-2 pt-0.5">
              {other.how !== 'day' ? (
                <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0 text-warn" />
              ) : (
                <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              )}
              <span>
                <span className={cn(other.how !== 'day' && 'font-medium text-foreground')}>
                  {people(other.students)}{' '}
                  {other.how === 'clash'
                    ? `cannot write this and ${other.title}`
                    : `${other.students === 1 ? 'has' : 'have'} ${other.title} ${other.how === 'tight' ? 'without a break in between' : 'on the same day'}`}
                </span>
                , {other.course}, {spanOf(other)}
              </span>
            </span>
          </motion.p>
        ))}
    </AnimatePresence>
  );
}

/** Publish, hide and delete, which every kind of work has. */
function WorkActions({ work }: { work: Work }) {
  const navigate = useNavigate();
  const [sharing, setSharing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [warning, setWarning] = useState<Clashes | null>(null);
  const { refetch: lookForClashes } = useClashes(work);
  const publish = useMutation({
    mutationFn: () => api.post<Work>(`/work/${work.id}/publish`),
    onSuccess: next => {
      keep(next);
      toast.success(
        next.opensAt && Date.parse(next.opensAt) > Date.now()
          ? `Published. Students can start ${due(next.opensAt)}.`
          : 'Published. Students see it now.'
      );
    },
    onError: fail
  });
  const copy = useMutation({
    mutationFn: (courseId: number) => api.post<Work>(`/work/${work.id}/copy`, { courseId }),
    onSuccess: async next => {
      await refresh(`/courses/${next.courseId}`);
      toast.success('Copied as a draft.');
      void navigate(`/work/${next.id}`);
    },
    onError: fail
  });
  const hide = useMutation({
    mutationFn: () => api.post<Work>(`/work/${work.id}/hide`),
    onSuccess: next => {
      keep(next);
      toast('Hidden. Only teachers see it.');
    },
    onError: fail
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/work/${work.id}`),
    onSuccess: () => {
      void refresh(`/courses/${work.courseId}`, '/my/');
      void navigate(work.weekId ? `/weeks/${work.weekId}` : `/courses/${work.courseId}?tab=work`, { replace: true });
    },
    onError: error => {
      setAsking(false);
      fail(error);
    }
  });
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="More">
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <CopyItems courseId={work.courseId} onCopy={courseId => copy.mutate(courseId)} />
          <DropdownMenuSeparator />
          {work.kind === 'quiz' && (
            <DropdownMenuItem onSelect={() => setSharing(true)}>Share with a teacher</DropdownMenuItem>
          )}
          {work.publishedAt && <DropdownMenuItem onSelect={() => hide.mutate()}>Hide from students</DropdownMenuItem>}
          <DropdownMenuItem variant="destructive" onSelect={() => setAsking(true)}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {!work.publishedAt && (
        <Button
          disabled={publish.isPending}
          onClick={async () => {
            // Somebody else may have published a quiz since this page was opened. If nobody can tell, it goes on.
            const { data } = work.kind === 'quiz' && work.closesAt ? await lookForClashes() : { data: undefined };
            const together = data?.filter(other => other.how !== 'day') ?? [];
            if (together.length) setWarning(together);
            else publish.mutate();
          }}
        >
          Publish
        </Button>
      )}
      {sharing && (
        <ShareDialog courseId={work.courseId} target={{ workId: work.id }} onClose={() => setSharing(false)} />
      )}
      <AlertDialog
        open={warning !== null}
        onOpenChange={open => {
          if (!open) setWarning(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Some students have another quiz then</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div>
                <p>
                  {warning?.some(other => other.how === 'clash')
                    ? 'They cannot write both in full.'
                    : 'They go from one to the other without a break.'}{' '}
                  Another time helps them, and so does a longer one.
                </p>
                <ul className="mt-3 w-full">
                  {warning?.map(other => (
                    <li key={other.id} className="flex items-baseline gap-4 border-t py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-foreground">{other.title}</span>
                        {other.course}, {spanOf(other)}
                      </span>
                      <span className="shrink-0 text-foreground">{people(other.students)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="secondary" onClick={() => publish.mutate()}>
              Publish anyway
            </AlertDialogCancel>
            <AlertDialogAction>Change the time</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{work.title}”?</AlertDialogTitle>
            <AlertDialogDescription>This cannot be undone. The questions stay in the bank.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="secondary">Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => remove.mutate()}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

interface Settings {
  title: string;
  body: string;
  opensAt: string | null;
  closesAt: string | null;
  weekId: number | null;
  gradeGroupId: number | null;
  points: number;
  minutes: number | null;
  tries: number | null;
  mixQuestions: boolean;
  mixOptions: boolean;
  penalty: number;
  results: 'at_once' | 'after_close' | 'by_hand';
  showKey: boolean;
  allowed: string;
  sebKey: string | null;
  latePenalty: number | null;
}
const settingsOf = (work: Work): Settings => {
  const { quiz } = work;
  return {
    title: work.title,
    body: work.body,
    opensAt: work.opensAt,
    closesAt: work.closesAt,
    weekId: work.weekId,
    gradeGroupId: work.gradeGroupId,
    points: work.points,
    minutes: quiz?.minutes ?? null,
    tries: quiz ? quiz.tries : 1,
    mixQuestions: quiz?.mixQuestions ?? true,
    mixOptions: quiz?.mixOptions ?? true,
    penalty: quiz?.penalty ?? 0,
    results: quiz?.results ?? 'after_close',
    showKey: quiz?.showKey ?? true,
    allowed: quiz?.allowed ?? '',
    sebKey: quiz?.sebKey ?? null,
    latePenalty: work.worksheet?.latePenalty ?? null
  };
};
/** Sends only what is different, so that two teachers who edit at once do not undo each other. */
function changesOf(work: Work, next: Settings) {
  const old = settingsOf(work);
  const pick = <K extends keyof Settings>(...keys: K[]) =>
    Object.fromEntries(
      keys.filter(key => JSON.stringify(old[key]) !== JSON.stringify(next[key])).map(key => [key, next[key]])
    );
  const quiz = pick(
    'minutes',
    'tries',
    'mixQuestions',
    'mixOptions',
    'penalty',
    'results',
    'showKey',
    'allowed',
    'sebKey'
  );
  return {
    ...pick(
      'title',
      'body',
      'opensAt',
      'closesAt',
      'weekId',
      'gradeGroupId',
      ...(work.kind === 'worksheet' ? ['points' as const] : [])
    ),
    ...(work.quiz && Object.keys(quiz).length && { quiz }),
    ...(work.worksheet && { worksheet: pick('latePenalty') })
  };
}

type Group = { id: number; name: string; weight: number };
function SettingsForm({
  work,
  draft,
  change,
  course
}: {
  work: Work;
  draft: Settings;
  change: (patch: Partial<Settings>) => void;
  course?: Course;
}) {
  const { data: groups = [] } = useQuery<Group[]>({
    queryKey: [`/courses/${work.courseId}/grade-groups`],
    enabled: work.reach === 'own'
  });
  const [more, setMore] = useState(false);
  const [people, setPeople] = useState<Picked[]>([]);
  const [minutes, setMinutes] = useState<number | null>(10);
  const extra = useMutation({
    mutationFn: () =>
      api.post<Work>(`/work/${work.id}/extra-time`, { userIds: people.map(person => person.id), minutes }),
    onSuccess: next => {
      keep(next);
      setMore(false);
      setPeople([]);
    },
    onError: fail
  });
  const quiz = Boolean(work.quiz);
  const guest = work.reach !== 'own';
  const state = workState(work);
  return (
    <div className="space-y-3.5">
      <Facts
        items={[
          [
            'Status',
            <>
              <Ring state={state.ring} label="" />
              {state.label}
            </>
          ],
          ['Points', quiz ? `${points(work.points)}, from the questions` : work.kind === 'worksheet' ? '' : 'None']
        ]}
      />
      {work.kind === 'worksheet' && (
        <Field label="Points">
          {props => (
            <NumberInput
              {...props}
              min={0}
              step={0.5}
              value={draft.points}
              onChange={value => change({ points: value ?? 0 })}
            />
          )}
        </Field>
      )}
      <Field
        label={quiz ? 'Opens' : 'Visible work starts'}
        hint={quiz || draft.opensAt ? undefined : 'At once when it is published'}
      >
        {props => <WhenInput {...props} value={draft.opensAt} onChange={opensAt => change({ opensAt })} />}
      </Field>
      <Field label={quiz ? 'Closes' : 'Due'}>
        {props => <WhenInput {...props} value={draft.closesAt} onChange={closesAt => change({ closesAt })} />}
      </Field>
      {quiz && !guest && <ClashNote work={work} />}
      {quiz && (
        <>
          {guest ? null : <Templates courseId={work.courseId} settings={draft} onApply={change} />}
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Minutes">
              {props => (
                <NumberInput
                  {...props}
                  min={1}
                  max={1440}
                  value={draft.minutes}
                  onChange={value => change({ minutes: value })}
                  placeholder="No limit"
                />
              )}
            </Field>
            <Field label="Tries">
              {props => (
                <NumberInput
                  {...props}
                  min={1}
                  max={50}
                  value={draft.tries}
                  onChange={tries => change({ tries })}
                  placeholder="No limit"
                />
              )}
            </Field>
          </div>
          <Field label="Results come">
            {props => (
              <Choice
                id={props.id}
                value={draft.results}
                onChange={results => change({ results })}
                items={[
                  { value: 'after_close', label: 'When it closes' },
                  { value: 'at_once', label: 'Right after handing in' },
                  { value: 'by_hand', label: 'When I give them out' }
                ]}
              />
            )}
          </Field>
          <Field label="Allowed during the quiz">
            {props => (
              <Input
                {...props}
                value={draft.allowed}
                onChange={event => change({ allowed: event.target.value })}
                placeholder="A calculator"
              />
            )}
          </Field>
          <div>
            <Toggle
              label="Mix the questions"
              checked={draft.mixQuestions}
              onChange={mixQuestions => change({ mixQuestions })}
            />
            <Toggle
              label="Mix the answers"
              checked={draft.mixOptions}
              onChange={mixOptions => change({ mixOptions })}
            />
            <Toggle
              label="Show right answers"
              hint="Together with the result"
              checked={draft.showKey}
              onChange={showKey => change({ showKey })}
            />
          </div>
          <Field label="A wrong guess costs" hint="Only where somebody can guess">
            {props => (
              <Choice
                id={props.id}
                value={draft.penalty}
                onChange={penalty => change({ penalty })}
                items={
                  PENALTIES.some(item => item.value === draft.penalty)
                    ? PENALTIES
                    : [
                        ...PENALTIES,
                        { value: draft.penalty, label: `${Math.round(draft.penalty * 100)}% of the points` }
                      ]
                }
              />
            )}
          </Field>
        </>
      )}
      {work.worksheet && (
        <div>
          <Toggle
            label="Take late work"
            checked={draft.latePenalty !== null}
            onChange={on => change({ latePenalty: on ? 1 : null })}
          />
          {draft.latePenalty !== null && (
            <Field label="Points off for each day">
              {props => (
                <NumberInput
                  {...props}
                  min={0}
                  step={0.5}
                  value={draft.latePenalty}
                  onChange={value => change({ latePenalty: value ?? 0 })}
                />
              )}
            </Field>
          )}
        </div>
      )}
      {!guest && (
        <Field label="Week">
          {props => (
            <Choice
              id={props.id}
              value={draft.weekId}
              onChange={weekId => change({ weekId })}
              items={[
                { value: null, label: 'No week' },
                ...(course?.weeks.map(week => ({
                  value: week.id as number | null,
                  label: `${week.number}. ${week.title}`
                })) ?? [])
              ]}
            />
          )}
        </Field>
      )}
      {work.kind !== 'reading' && groups.length > 0 && (
        <Field label="Counts for">
          {props => (
            <Choice
              id={props.id}
              value={draft.gradeGroupId}
              onChange={gradeGroupId => change({ gradeGroupId })}
              items={[
                { value: null, label: 'Nothing' },
                ...groups.map(group => ({ value: group.id as number | null, label: `${group.name}, ${group.weight}%` }))
              ]}
            />
          )}
        </Field>
      )}
      {quiz && (
        <>
          {!guest && (
            <PanelSection title="More time" count={work.extraTime.length}>
              {work.extraTime.map(row => (
                <p key={row.userId} className="flex h-9 items-center text-soft md:h-7">
                  <span className="truncate">{row.name}</span>
                  <span className="ml-auto text-muted-foreground">{row.minutes} min</span>
                </p>
              ))}
              <Button variant="ghost" className="-ml-4 md:-ml-3.5" onClick={() => setMore(true)}>
                <Plus />
                Give somebody more time
              </Button>
            </PanelSection>
          )}
          <details className="border-t pt-3">
            <summary className="cursor-pointer font-semibold">Safe Exam Browser</summary>
            <div className="mt-2">
              <Field label="Config key" hint="With a key, the quiz opens in Safe Exam Browser only.">
                {props => (
                  <Input
                    {...props}
                    value={draft.sebKey ?? ''}
                    onChange={event => change({ sebKey: event.target.value.trim() || null })}
                    spellCheck={false}
                    className="font-mono"
                  />
                )}
              </Field>
            </div>
          </details>
        </>
      )}
      <Dialog open={more} onOpenChange={setMore}>
        <DialogContent className="gap-4">
          <DialogTitle className="text-[17px] font-semibold">More time in this quiz</DialogTitle>
          <DialogDescription>
            It is added to what somebody always has, and reaches those who are writing at once.
          </DialogDescription>
          <PeoplePicker role="student" picked={people} onChange={setPeople} />
          <div className="flex items-end gap-2">
            <Field label="Minutes" className="w-24">
              {props => <NumberInput {...props} min={1} max={600} value={minutes} onChange={setMinutes} />}
            </Field>
            <Button
              className="ml-auto md:h-9"
              disabled={!people.length || !minutes || extra.isPending}
              onClick={() => extra.mutate()}
            >
              Give {people.length || ''} {people.length === 1 ? 'person' : 'people'} more time
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ListRow({
  row,
  index,
  active,
  locked,
  onOpen,
  onRemove
}: {
  row: Row;
  index: number;
  active: boolean;
  locked: boolean;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const drag = useDragControls();
  const Icon = QUESTION_KIND[row.kind as QuestionKind].icon;
  return (
    <Reorder.Item
      as="li"
      value={row}
      dragListener={false}
      dragControls={drag}
      className={cn(
        'group relative flex h-12 items-center gap-2 rounded-md pr-1 pl-1 select-none md:h-[34px]',
        active ? 'bg-accent font-medium' : 'text-soft hover:bg-accent/60'
      )}
    >
      <span
        onPointerDown={event => {
          if (!locked) drag.start(event);
        }}
        className={cn(
          'relative grid w-5 shrink-0 place-items-center text-xs text-muted-foreground',
          !locked && 'cursor-grab touch-none active:cursor-grabbing'
        )}
      >
        <span className={cn(!locked && 'md:group-hover:opacity-0')}>{index + 1}</span>
        {!locked && <GripVertical className="absolute size-3.5 opacity-0 md:group-hover:opacity-100" />}
      </span>
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground md:size-3.5" />
      <button
        onClick={onOpen}
        aria-current={active ? 'true' : undefined}
        className="min-w-0 flex-1 truncate text-left outline-none after:absolute after:inset-y-0 after:right-8 after:left-6 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
      >
        <Inline>{row.prompt}</Inline>
      </button>
      <span className={cn('px-1.5 text-xs font-normal text-muted-foreground', !locked && 'md:group-hover:hidden')}>
        {points(row.points)}
      </span>
      {!locked && (
        <Button
          variant="ghost"
          size="icon"
          className="relative z-10 md:hidden md:size-6 md:group-hover:inline-flex"
          aria-label={`Take question ${index + 1} out`}
          onClick={onRemove}
        >
          <X />
        </Button>
      )}
    </Reorder.Item>
  );
}

function FromBank({
  courseId,
  used,
  open,
  onClose,
  onAdd
}: {
  courseId: number;
  used: number[];
  open: boolean;
  onClose: () => void;
  onAdd: (ids: number[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [ids, setIds] = useState<number[]>([]);
  const { data } = useQuery<QuestionList>({ queryKey: [`/courses/${courseId}/questions`], enabled: open });
  const text = fold(query);
  const list = (data?.items ?? []).filter(
    row => !used.includes(row.id) && fold(`${row.prompt} ${row.topic}`).includes(text)
  );
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="gap-3 sm:max-w-xl">
        <DialogTitle className="text-[17px] font-semibold">Questions from the bank</DialogTitle>
        <DialogDescription className="sr-only">Choose questions for this quiz.</DialogDescription>
        <Input
          autoFocus
          aria-label="Search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Search by text or topic"
        />
        <ul className="h-80 overflow-y-auto overscroll-contain">
          {list.map(row => {
            const Icon = QUESTION_KIND[row.kind as QuestionKind].icon;
            const on = ids.includes(row.id);
            return (
              <li key={row.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setIds(on ? ids.filter(id => id !== row.id) : [...ids, row.id])}
                  className={cn(
                    'flex min-h-12 w-full items-center gap-3 rounded-md px-2.5 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-10',
                    on ? 'bg-accent' : 'hover:bg-muted'
                  )}
                >
                  <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    <Inline>{row.prompt}</Inline>
                  </span>
                  <span className="hidden shrink-0 text-muted-foreground sm:block">{row.topic}</span>
                  {row.right !== null && (
                    <span className="w-9 shrink-0 text-right text-muted-foreground">{row.right}%</span>
                  )}
                </button>
              </li>
            );
          })}
          {data && !list.length && (
            <li className="py-12 text-center text-muted-foreground">
              {data.items.length ? 'Nothing else fits.' : 'The bank is empty.'}
            </li>
          )}
        </ul>
        {list.length > 2 && (
          <div className="flex items-center gap-2 text-muted-foreground">
            Or pick at random from these {list.length}:
            {[3, 5, 10]
              .filter(count => count < list.length)
              .map(count => (
                <Button
                  key={count}
                  variant="secondary"
                  onClick={() =>
                    setIds(
                      [...list]
                        .map(row => [Math.random(), row.id] as const)
                        .sort((a, b) => a[0] - b[0])
                        .slice(0, count)
                        .map(([, id]) => id)
                    )
                  }
                >
                  {count}
                </Button>
              ))}
          </div>
        )}
        <Button
          size="lg"
          className="ml-auto flex w-fit"
          disabled={!ids.length}
          onClick={() => {
            onAdd(ids);
            setIds([]);
            onClose();
          }}
        >
          Add {ids.length || ''} {ids.length === 1 ? 'question' : 'questions'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function QuizEdit({ work, course }: { work: Work; course?: Course }) {
  useCrowded();
  const phone = usePhone();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [bank, setBank] = useState(false);
  const [rows, setRows] = useState(work.questions);
  useEffect(() => {
    setRows(work.questions);
  }, [work.questions]);
  const wanted = Number(params.get('question')) || null;
  const at = rows.find(row => row.questionId === wanted) ?? (phone ? undefined : rows[0]);
  const { data: question } = useQuery<Question>({ queryKey: [`/questions/${at?.questionId}`], enabled: Boolean(at) });
  const guest = work.reach !== 'own';
  const { data: list } = useQuery<QuestionList>({ queryKey: [`/courses/${work.courseId}/questions`], enabled: !guest });
  const form = useDraft(settingsOf(work), async next => {
    const changes = changesOf(client.getQueryData<Work>([`/work/${work.id}`]) ?? work, next);
    keep(await api.patch<Work>(`/work/${work.id}`, changes));
  });
  const order = useMutation({
    mutationFn: (next: Row[]) =>
      api.put<Work>(`/work/${work.id}/questions`, {
        questions: next.map(row => ({ id: row.questionId, points: row.points }))
      }),
    onSuccess: keep,
    onError: error => {
      setRows(work.questions);
      fail(error);
    }
  });
  const apply = (next: Row[]) => {
    setRows(next);
    order.mutate(next);
  };
  const add = (ids: number[]) => {
    const added = (list?.items ?? [])
      .filter(row => ids.includes(row.id))
      .map(row => ({
        questionId: row.id,
        points: row.points,
        prompt: row.prompt,
        topic: row.topic,
        kind: row.kind,
        level: row.level
      }));
    apply([...rows, ...added]);
    if (added[0]) setParams({ question: String(added[0].questionId) }, { replace: true });
  };
  const open = (id: number | null) => setParams(id ? { question: String(id) } : {}, { replace: !phone });
  const locked = work.started;
  const total = Math.round(rows.reduce((sum, row) => sum + row.points, 0) * 100) / 100;
  const state = workState(work);

  const names = (
    <>
      <Reorder.Group
        as="ul"
        axis="y"
        values={rows}
        onReorder={setRows}
        onPointerUp={() => {
          if (rows.some((row, index) => row !== work.questions[index])) order.mutate(rows);
        }}
        className="px-1"
      >
        {rows.map((row, index) => (
          <ListRow
            key={row.questionId}
            row={row}
            index={index}
            active={row === at}
            locked={locked}
            onOpen={() => open(row.questionId)}
            onRemove={() => apply(rows.filter(other => other !== row))}
          />
        ))}
      </Reorder.Group>
      {!locked && !guest && (
        <div className="mt-1.5 px-1">
          <Button variant="ghost" className="w-full justify-start" asChild>
            <Link to={`/courses/${work.courseId}/questions/new?quiz=${work.id}`}>
              <Plus />
              Write a question
            </Link>
          </Button>
          <Button variant="ghost" className="w-full justify-start" onClick={() => setBank(true)}>
            <Library />
            From the bank
          </Button>
        </div>
      )}
      <p className="mx-3 mt-3 flex border-t pt-3 text-muted-foreground">
        <span>
          {rows.length} {rows.length === 1 ? 'question' : 'questions'}
        </span>
        <span className="ml-auto">{points(total)} points</span>
      </p>
      {!locked && rows.length > 0 && total !== 100 && (
        <div className="px-1 pt-1">
          <Button
            variant="ghost"
            className="w-full justify-start"
            title="Every question keeps its share"
            disabled={order.isPending}
            onClick={() => {
              const next = spread(
                rows.map(row => row.points),
                100
              );
              apply(rows.map((row, index) => ({ ...row, points: next[index]! })));
            }}
          >
            <Scale />
            Make it 100 points
          </Button>
        </div>
      )}
      {locked && <p className="mx-3 mt-2 text-muted-foreground">Students have started, so the list is fixed.</p>}
    </>
  );
  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      {!phone && (
        <div className="flex w-[212px] shrink-0 flex-col pt-1 pr-2">
          <h2 className="flex h-12 shrink-0 items-center px-3 text-[14px] font-semibold">Questions</h2>
          <ScrollArea className="min-h-0 flex-1">{names}</ScrollArea>
        </div>
      )}
      <Page
        title={phone && at ? `Question ${rows.indexOf(at) + 1}` : work.title}
        note={<span className="md:hidden">{phone && at ? work.title : state.label}</span>}
        back={
          phone && at
            ? `/work/${work.id}`
            : guest
              ? '/shared'
              : work.weekId
                ? `/weeks/${work.weekId}`
                : `/courses/${work.courseId}`
        }
        place={{ courseId: work.courseId, weekId: work.weekId ?? undefined }}
        crumbs={[
          {
            label: work.course.title,
            to: guest ? '/shared' : `/courses/${work.courseId}`,
            icon: <CourseIcon course={work.course} />
          },
          { label: form.draft.title || work.title }
        ]}
        actions={
          <>
            {at && <ViewSwitch view={view} onChange={setView} />}
            {!(phone && at) && (
              <>
                {work.publishedAt && !guest && (
                  <Button variant="secondary" asChild>
                    <Link to={state.label === 'Closed' ? `/work/${work.id}/results` : `/work/${work.id}/live`}>
                      {state.label === 'Closed' ? (
                        'Results'
                      ) : (
                        <>
                          <Radio />
                          Live
                        </>
                      )}
                    </Link>
                  </Button>
                )}
                {!guest && <WorkActions work={work} />}
              </>
            )}
          </>
        }
        panel={
          phone && at
            ? undefined
            : {
                title: 'Quiz',
                content: (
                  <>
                    <div className="mb-3">
                      <DraftState status={form.status} />
                    </div>
                    <SettingsForm work={work} draft={form.draft} change={form.change} course={course} />
                  </>
                )
              }
        }
      >
        {!at && (
          <div className="px-5 pt-5 md:hidden">
            <Quiet
              aria-label="Title"
              value={form.draft.title}
              onChange={event => form.change({ title: event.target.value })}
              className="text-[25px] leading-[31px] font-semibold tracking-[-0.02em]"
            />
            <Textarea
              aria-label="For students"
              value={form.draft.body}
              onChange={event => form.change({ body: event.target.value })}
              placeholder="What students read before they start"
              className="mt-3 min-h-16"
            />
            <div className="-mx-1 mt-4 pb-10">{names}</div>
          </div>
        )}
        {!phone && !rows.length && (
          <Empty
            title="This quiz has no questions yet"
            action={
              !guest && (
                <div className="flex gap-1.5">
                  <Button asChild>
                    <Link to={`/courses/${work.courseId}/questions/new?quiz=${work.id}`}>Write a question</Link>
                  </Button>
                  <Button variant="secondary" onClick={() => setBank(true)}>
                    From the bank
                  </Button>
                </div>
              )
            }
          >
            Write new ones, or take them from the bank of this course.
          </Empty>
        )}
        {!phone && at === rows[0] && rows.length > 0 && (
          <div className="mx-auto max-w-[740px] border-b px-6 pt-8 pb-5">
            <Quiet
              aria-label="Title of the quiz"
              value={form.draft.title}
              onChange={event => form.change({ title: event.target.value })}
              className="text-[23px] leading-8 font-semibold tracking-[-0.02em]"
            />
            <Quiet
              aria-label="For students"
              value={form.draft.body}
              onChange={event => form.change({ body: event.target.value })}
              placeholder="What students read before they start"
              className="mt-1 text-[14.5px] leading-[22px] text-soft"
            />
          </div>
        )}
        {at &&
          (question ? (
            <QuestionEditor
              key={question.id}
              question={question}
              topics={list?.topics.map(row => row.topic) ?? []}
              view={view}
              inQuiz={{
                points: at.points,
                locked,
                onPoints: value => apply(rows.map(row => (row === at ? { ...row, points: value } : row)))
              }}
            />
          ) : (
            <Loading />
          ))}
      </Page>
      <FromBank
        courseId={work.courseId}
        used={rows.map(row => row.questionId)}
        open={bank}
        onClose={() => setBank(false)}
        onAdd={add}
      />
    </div>
  );
}

function PlainEdit({ work, course }: { work: Work; course?: Course }) {
  const form = useDraft(settingsOf(work), async next => {
    const changes = changesOf(client.getQueryData<Work>([`/work/${work.id}`]) ?? work, next);
    keep(await api.patch<Work>(`/work/${work.id}`, changes));
  });
  const [writing, setWriting] = useState(!work.body);
  const { draft, change } = form;
  return (
    <Page
      title={KIND[work.kind].label}
      note={<span className="md:hidden">{workState(work).label}</span>}
      back={work.weekId ? `/weeks/${work.weekId}` : `/courses/${work.courseId}`}
      place={{ courseId: work.courseId, weekId: work.weekId ?? undefined }}
      crumbs={[
        { label: work.course.title, to: `/courses/${work.courseId}`, icon: <CourseIcon course={work.course} /> },
        { label: draft.title || work.title }
      ]}
      actions={
        <>
          {work.kind === 'worksheet' && work.publishedAt && (
            <Button variant="secondary" asChild>
              <Link to={`/grade/${work.id}`}>Hand-ins</Link>
            </Button>
          )}
          <WorkActions work={work} />
        </>
      }
      panel={{
        title: KIND[work.kind].label,
        content: <SettingsForm work={work} draft={draft} change={change} course={course} />
      }}
    >
      <article className="mx-auto max-w-[740px] px-5 pt-5 pb-14 md:px-6 md:pt-8">
        <div className="mb-3">
          <DraftState status={form.status} />
        </div>
        <Quiet
          aria-label="Title"
          value={draft.title}
          onChange={event => change({ title: event.target.value })}
          placeholder="Title"
          className="text-[24px] leading-[30px] font-semibold tracking-[-0.02em]"
        />
        <div className="mt-5">
          {writing ? (
            <PictureTextarea
              aria-label="Text"
              autoFocus={Boolean(draft.body)}
              value={draft.body}
              onChange={event => change({ body: event.target.value })}
              onBlur={() => {
                if (draft.body.trim()) setWriting(false);
              }}
              placeholder={'What is to do? Lists, **bold** and formulas such as $x^2$ work.'}
              className="min-h-64 md:text-[14.5px] md:leading-6"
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
              <Prose className="text-[16px] text-foreground md:text-[14.5px]">{draft.body}</Prose>
            </div>
          )}
        </div>
      </article>
    </Page>
  );
}

export function WorkEdit({ work }: { work: Work }) {
  const { data: course } = useQuery<Course>({ queryKey: [`/courses/${work.courseId}`], enabled: work.reach === 'own' });
  return useMemo(
    () =>
      work.kind === 'quiz' ? (
        <QuizEdit key={work.id} work={work} course={course} />
      ) : (
        <PlainEdit key={work.id} work={work} course={course} />
      ),
    [work, course]
  );
}
