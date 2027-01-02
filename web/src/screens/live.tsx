'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Download, MessageSquareText, Timer } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from '@/lib/router';
import { toast } from 'sonner';
import { NumberInput } from '@/components/app/controls';
import { DotBar, ScoreDots } from '@/components/app/dots';
import { Field, Pills } from '@/components/app/field';
import { Avatar, CourseIcon, Ring, type RingState } from '@/components/app/glyphs';
import { Facts, GroupHead, Page, PanelSection } from '@/components/app/page';
import { PeoplePicker } from '@/components/app/people-picker';
import { Inline } from '@/components/app/prose';
import { Empty, Failed, Loading } from '@/components/app/state';
import { points } from '@/components/app/work-row';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { api, messageOf, refresh } from '@/lib/api';
import { useAssistant } from '@/lib/assistant';
import { downloadCsv } from '@/lib/csv';
import { clock, left, moment } from '@/lib/time';
import type { Live, Picked, Results, Work } from '@/lib/types';
import { cn } from '@/lib/utils';

const fail = (error: unknown) => {
  toast.error(messageOf(error));
};
const HARD = 30;
type Person = Live['people'][number];
const GROUPS: { state: Person['state']; title: string; ring: RingState }[] = [
  { state: 'lost', title: 'Lost connection', ring: 'bad' },
  { state: 'writing', title: 'Writing', ring: 'half' },
  { state: 'handed_in', title: 'Handed in', ring: 'sent' },
  { state: 'not_started', title: 'Not started', ring: 'todo' }
];

function MoreTime({ work, open, onClose }: { work: Work; open: boolean; onClose: () => void }) {
  const [who, setWho] = useState<'all' | 'some'>('all');
  const [people, setPeople] = useState<Picked[]>([]);
  const [minutes, setMinutes] = useState<number | null>(10);
  const give = useMutation({
    mutationFn: () =>
      api.post(`/work/${work.id}/extra-time`, {
        userIds: who === 'all' ? null : people.map(person => person.id),
        minutes
      }),
    onSuccess: () => {
      void refresh(`/work/${work.id}`);
      onClose();
      setPeople([]);
      toast.success(
        `${minutes} more minutes for ${who === 'all' ? 'everybody' : people.length === 1 ? people[0]!.name : `${people.length} people`}.`
      );
    },
    onError: fail
  });
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="gap-4">
        <DialogTitle className="text-[17px] font-semibold">More time</DialogTitle>
        <DialogDescription>The clocks of those who are writing change within a few seconds.</DialogDescription>
        <Pills
          label="Who"
          value={who}
          onChange={setWho}
          items={[
            { value: 'all', label: 'Everybody' },
            { value: 'some', label: 'Some people' }
          ]}
          className="-mx-1"
        />
        {who === 'some' && <PeoplePicker role="student" picked={people} onChange={setPeople} />}
        <div className="flex items-end gap-2">
          <Field label="Minutes" className="w-28">
            {props => <NumberInput {...props} min={1} max={600} value={minutes} onChange={setMinutes} />}
          </Field>
          <Button
            className="ml-auto md:h-9"
            disabled={!minutes || (who === 'some' && !people.length) || give.isPending}
            onClick={() => give.mutate()}
          >
            Give more time
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const Tabs = ({ id, at }: { id: number; at: 'live' | 'results' }) => (
  <nav aria-label="Parts" className="flex gap-1">
    {(
      [
        ['live', 'Progress'],
        ['results', 'Results']
      ] as const
    ).map(([key, label]) => (
      <Link
        key={key}
        to={`/work/${id}/${key}`}
        aria-current={key === at ? 'page' : undefined}
        className={cn(
          'flex h-9 items-center rounded-md px-3.5 text-[14px] font-medium md:h-7 md:px-2.5 md:text-[12.5px]',
          key === at ? 'bg-accent' : 'text-muted-foreground hover:text-foreground'
        )}
      >
        {label}
      </Link>
    ))}
  </nav>
);
const frameOf = (work: Work, label: string) => ({
  back: `/work/${work.id}`,
  place: { courseId: work.courseId, weekId: work.weekId ?? undefined },
  crumbs: [
    { label: work.course.title, to: `/courses/${work.courseId}`, icon: <CourseIcon course={work.course} /> },
    { label: work.title, to: `/work/${work.id}` },
    { label }
  ]
});

function PersonRow({ person, total, ring, now }: { person: Person; total: number; ring: RingState; now: string }) {
  const lost = person.state === 'lost';
  const aside =
    person.state === 'writing'
      ? person.endsAt
        ? `${left(person.endsAt, Date.parse(now))} left`
        : 'No limit'
      : lost
        ? `${left(now, Date.parse(person.lastSeenAt!))} ago, answers saved`
        : person.state === 'handed_in'
          ? clock(person.submittedAt!)
          : '';
  const name =
    person.attemptId && person.state === 'handed_in' ? (
      <Link
        to={`/attempts/${person.attemptId}`}
        className="outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
      >
        {person.name}
      </Link>
    ) : (
      person.name
    );
  return (
    <div
      className={cn(
        'relative mx-2 flex h-[62px] items-center gap-3 rounded-md px-3 md:h-[37px]',
        person.state === 'handed_in' && 'hover:bg-muted'
      )}
    >
      <Ring state={ring} className="max-md:hidden" />
      <Avatar name={person.name} picture={person.picture} className="md:size-5 md:text-[8.5px]" />
      <div className="min-w-0 flex-1 md:flex md:items-center md:gap-3">
        <p className="flex md:w-[150px] md:shrink-0">
          <span className="truncate font-medium">{name}</span>
          <span
            className={cn(
              'ml-auto pl-2 text-[13px] whitespace-nowrap md:hidden',
              lost ? 'text-destructive' : 'text-muted-foreground'
            )}
          >
            {aside}
          </span>
        </p>
        {person.state !== 'not_started' && (
          <div
            role="img"
            aria-label={`${person.answered} of ${total} answered`}
            className="flex gap-[3px] max-md:mt-2 md:max-w-[300px] md:flex-1"
          >
            {Array.from({ length: total }, (_, index) => (
              <i
                key={index}
                className={cn(
                  'h-1.5 flex-1 rounded-[2px] transition-colors duration-500 md:h-2.5',
                  index < person.answered
                    ? lost
                      ? 'bg-now/70'
                      : person.state === 'handed_in'
                        ? 'bg-thumb'
                        : 'bg-foreground'
                    : 'bg-accent'
                )}
              />
            ))}
          </div>
        )}
        {person.state !== 'not_started' && (
          <span className="hidden w-16 text-muted-foreground md:block">
            {person.answered} of {total}
          </span>
        )}
      </div>
      <span className={cn('hidden shrink-0 md:block', lost ? 'font-medium text-destructive' : 'text-muted-foreground')}>
        {aside}
      </span>
    </div>
  );
}

export function LivePage() {
  const id = Number(useParams().id);
  const [giving, setGiving] = useState(false);
  const { data: work, error } = useQuery<Work>({ queryKey: [`/work/${id}`] });
  const { data: live } = useQuery<Live>({ queryKey: [`/work/${id}/live`], refetchInterval: 5000 });
  if (error)
    return (
      <Page title="Live" back="/">
        <Failed error={error} />
      </Page>
    );
  if (!work || !live)
    return (
      <Page title="Live" back={`/work/${id}`}>
        <Loading rows={10} />
      </Page>
    );
  const of = (state: Person['state']) => live.people.filter(person => person.state === state);
  const [writing, done, missing] = [
    of('writing').length + of('lost').length,
    of('handed_in').length,
    of('not_started').length
  ];
  const closed = work.closesAt !== null && Date.parse(work.closesAt) <= Date.now();
  const first = of('handed_in').sort((a, b) => a.submittedAt!.localeCompare(b.submittedAt!))[0];
  return (
    <Page
      {...frameOf(work, 'Progress')}
      title={work.title}
      note={
        writing > 0 ? (
          <span className="inline-flex items-center gap-1.5 ">
            <i className="size-1.5 animate-pulse rounded-full bg-now motion-reduce:animate-none" />
            Live
          </span>
        ) : undefined
      }
      actions={
        !closed || writing ? (
          <Button variant="secondary" onClick={() => setGiving(true)}>
            <Timer />
            More time
          </Button>
        ) : undefined
      }
      toolbar={
        <>
          <Tabs id={id} at="live" />
          <span className="ml-auto hidden text-muted-foreground md:block">You see progress, not answers</span>
        </>
      }
      panel={{
        title: 'Quiz',
        content: (
          <>
            <p className="flex items-baseline gap-2">
              <span className="text-[30px] leading-8 font-semibold tracking-[-0.03em]">{writing}</span>
              <span className="text-muted-foreground">writing, {live.people.length} in the class</span>
            </p>
            <div aria-hidden className="mt-3 flex h-2 gap-[3px]">
              {[
                [done, 'bg-thumb'],
                [writing, 'bg-foreground'],
                [missing, 'bg-accent']
              ].map(
                ([count, color]) =>
                  Number(count) > 0 && (
                    <i
                      key={String(color)}
                      className={cn('rounded-[2px] transition-[flex-grow] duration-500 ease-panel', color)}
                      style={{ flexGrow: Number(count) }}
                    />
                  )
              )}
            </div>
            <p className="mt-1.5 flex text-[13px] text-muted-foreground md:text-xs">
              <span>{done} handed in</span>
              <span className="ml-auto">{missing} not started</span>
            </p>
            <div className="mt-3">
              <Facts
                items={[
                  work.closesAt && ['Closes', moment(work.closesAt)],
                  ['Time', work.quiz?.minutes ? `${work.quiz.minutes} minutes` : 'No limit'],
                  ['Questions', live.questions],
                  first && ['First in', `${first.name}, ${left(first.submittedAt!, Date.parse(first.startedAt!))}`]
                ]}
              />
            </div>
            {work.extraTime.length > 0 && (
              <PanelSection title="More time" count={work.extraTime.length}>
                {work.extraTime.slice(0, 8).map(row => (
                  <p key={row.userId} className="flex h-9 items-center text-soft md:h-7">
                    <span className="truncate">{row.name}</span>
                    <span className="ml-auto text-muted-foreground">{row.minutes} min</span>
                  </p>
                ))}
              </PanelSection>
            )}
          </>
        )
      }}
    >
      <p className="flex items-baseline gap-2 px-5 pt-2 lg:hidden">
        <span className="text-[32px] leading-9 font-semibold tracking-[-0.03em]">{writing}</span>
        <span className="text-muted-foreground">
          writing, {done} of {live.people.length} handed in
        </span>
      </p>
      <div className="pb-8">
        {GROUPS.map(({ state, title, ring }) => {
          const people = of(state);
          return (
            people.length > 0 && (
              <section key={state}>
                <GroupHead title={title} count={people.length} now={state === 'lost'} />
                {people.map(person => (
                  <PersonRow key={person.userId} person={person} total={live.questions} ring={ring} now={live.now} />
                ))}
              </section>
            )
          );
        })}
        {!live.people.length && <Empty title="No students in this course yet" />}
      </div>
      <MoreTime work={work} open={giving} onClose={() => setGiving(false)} />
    </Page>
  );
}

export function ResultsPage() {
  const { ask, staff } = useAssistant();
  const id = Number(useParams().id);
  const [view, setView] = useState<'questions' | 'students'>('questions');
  const { data: work, error } = useQuery<Work>({ queryKey: [`/work/${id}`] });
  const { data: results } = useQuery<Results>({ queryKey: [`/work/${id}/results`], refetchInterval: 30_000 });
  const release = useMutation({
    mutationFn: (released: boolean) => api.post(`/work/${id}/release`, { released }),
    onSuccess: (_, released) => {
      void refresh(`/work/${id}`, '/courses/');
      toast(released ? 'Students see their results now.' : 'The results are hidden again.');
    },
    onError: fail
  });
  if (error)
    return (
      <Page title="Results" back="/">
        <Failed error={error} />
      </Page>
    );
  if (!work || !results)
    return (
      <Page title="Results" back={`/work/${id}`}>
        <Loading rows={10} />
      </Page>
    );
  // Somebody with several tries counts once, with the best one.
  const best = [
    ...results.attempts
      .reduce((map, attempt) => {
        const old = map.get(attempt.userId);
        if (!old || (attempt.score ?? -1) > (old.score ?? -1)) map.set(attempt.userId, attempt);
        return map;
      }, new Map<number, Results['attempts'][number]>())
      .values()
  ];
  const graded = best.filter(attempt => attempt.score !== null);
  const percents = graded.map(attempt => (100 * attempt.score!) / attempt.maxScore);
  const sorted = graded.map(attempt => attempt.score!).sort((a, b) => a - b);
  const mean = sorted.length ? sorted.reduce((sum, score) => sum + score, 0) / sorted.length : null;
  const median = sorted.length
    ? (sorted[Math.floor((sorted.length - 1) / 2)]! + sorted[Math.ceil((sorted.length - 1) / 2)]!) / 2
    : null;
  const waiting = results.questions.reduce((sum, question) => sum + question.waiting, 0);
  const out =
    results.results === 'by_hand'
      ? results.releasedAt !== null
      : results.results === 'at_once' ||
        (results.work.closesAt !== null && Date.parse(results.work.closesAt) <= Date.now());
  const hard = results.questions.filter(question => question.right !== null && question.right < HARD);
  const numbers = new Map(work.questions.map((question, index) => [question.questionId, index + 1]));
  const list = [...results.questions].sort(
    (a, b) => (numbers.get(a.questionId) ?? 999) - (numbers.get(b.questionId) ?? 999)
  );
  const save = () =>
    downloadCsv(`${work.title} results`, [
      ['Number', 'Name', 'Try', 'Points', 'Of', 'Started', 'Handed in'],
      ...results.attempts.map(row => [
        row.number,
        row.name,
        row.attempt,
        row.score,
        row.maxScore,
        row.startedAt,
        row.submittedAt
      ])
    ]);
  return (
    <Page
      {...frameOf(work, 'Results')}
      title={work.title}
      note={<span className="md:hidden">{best.length} handed in</span>}
      actions={
        <>
          {staff && best.length > 2 && (
            <Button
              variant="ghost"
              className="max-md:hidden"
              onClick={() => ask('What did the class find hard in this quiz, and what should I go through again?')}
            >
              <MessageSquareText />
              Explain
            </Button>
          )}
          <Button variant="secondary" className="max-md:hidden" disabled={!results.attempts.length} onClick={save}>
            <Download />
            Export
          </Button>
          {results.results === 'by_hand' && (
            <Button
              variant={out ? 'secondary' : 'default'}
              disabled={release.isPending || (!out && !best.length)}
              onClick={() => release.mutate(!out)}
            >
              {out ? 'Take back' : 'Give out'}
            </Button>
          )}
        </>
      }
      toolbar={
        <>
          <Tabs id={id} at="results" />
          <span className="ml-auto hidden text-muted-foreground md:block">
            {best.length} handed in{waiting > 0 && `, ${waiting} ${waiting === 1 ? 'answer' : 'answers'} to grade`}
          </span>
        </>
      }
      panel={{
        title: 'Summary',
        content: (
          <>
            <Facts
              items={[
                ['Average', mean === null ? 'None yet' : `${points(mean)} of ${points(work.points)}`],
                median !== null && ['Middle', points(median)],
                sorted.length > 0 && ['Highest', points(sorted.at(-1)!)],
                sorted.length > 0 && ['Lowest', points(sorted[0]!)],
                [
                  'Students',
                  out
                    ? 'See their results'
                    : results.results === 'after_close'
                      ? 'See them when it closes'
                      : 'See nothing yet'
                ]
              ]}
            />
            {waiting > 0 && (
              <PanelSection title="Waits for points" count={waiting}>
                {results.questions
                  .filter(question => question.waiting > 0)
                  .map(question => (
                    <Link
                      key={question.questionId}
                      to={`/grade/${id}?question=${question.questionId}`}
                      className="flex min-h-11 items-center gap-2 py-1 text-soft hover:text-foreground md:min-h-8"
                    >
                      <span className="line-clamp-2">
                        <Inline>{question.prompt}</Inline>
                      </span>
                      <span className="ml-auto font-medium">{question.waiting}</span>
                    </Link>
                  ))}
              </PanelSection>
            )}
            {hard.length > 0 && (
              <PanelSection title="Talk about in class" count={hard.length}>
                {hard.map(question => (
                  <Link
                    key={question.questionId}
                    to={`/questions/${question.questionId}`}
                    className="block py-1.5 text-soft hover:text-foreground"
                  >
                    <Inline>{question.prompt}</Inline>
                    <span className="mt-0.5 block text-destructive">
                      {question.right}% of the points{question.empty > 0 && `, ${question.empty} left it empty`}
                    </span>
                  </Link>
                ))}
              </PanelSection>
            )}
          </>
        )
      }}
    >
      {!best.length ? (
        <Empty title="Nobody has handed in yet">The results grow here while students hand in.</Empty>
      ) : (
        <div className="px-5 pb-10">
          <p className="flex items-baseline gap-2 pt-2 lg:hidden">
            <span className="text-[32px] leading-9 font-semibold tracking-[-0.03em]">
              {mean === null ? '–' : points(mean)}
            </span>
            <span className="text-muted-foreground">average of {points(work.points)}</span>
          </p>
          {graded.length > 0 && (
            <section className="mt-1 border-t border-input pt-3.5">
              <h2 className="mb-3 flex items-baseline font-medium">
                Scores
                <span className="ml-3 hidden font-normal text-muted-foreground md:inline">
                  Every row of dots is a student
                </span>
                <span className="ml-auto font-normal text-destructive max-lg:hidden">Average {points(mean!)}</span>
              </h2>
              <ScoreDots percents={percents} average={(mean! / work.points) * 100} />
            </section>
          )}
          <section className="mt-6 border-t border-input pt-3">
            <Pills
              label="Show"
              value={view}
              onChange={setView}
              items={[
                { value: 'questions', label: 'Questions' },
                { value: 'students', label: 'Students', count: best.length }
              ]}
              className="-ml-2.5"
            />
            {view === 'questions' ? (
              <ol className="mt-2 gap-x-12 xl:columns-2">
                {list.map(question => {
                  const bad = question.right !== null && question.right < HARD;
                  return (
                    <li
                      key={question.questionId}
                      className="relative flex min-h-12 break-inside-avoid items-center gap-3 rounded-md hover:bg-muted max-md:py-1.5 md:h-9 md:min-h-0"
                    >
                      <span className="w-5 shrink-0 text-right font-mono text-xs text-muted-foreground">
                        {numbers.get(question.questionId) ?? ''}
                      </span>
                      <Link
                        to={`/questions/${question.questionId}`}
                        className="w-1/2 outline-none max-md:line-clamp-2 md:w-[42%] md:truncate after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring"
                      >
                        <Inline>{question.prompt}</Inline>
                      </Link>
                      {question.right === null ? (
                        <span className="flex-1 text-muted-foreground">Waits for points</span>
                      ) : (
                        <DotBar percent={question.right} bad={bad} className="flex-1" />
                      )}
                      <span className={cn('w-10 pr-2 text-right', bad ? 'font-medium text-destructive' : 'text-soft')}>
                        {question.right === null ? '' : `${question.right}%`}
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <ul className="mt-2">
                {results.attempts.map(row => (
                  <li
                    key={row.attemptId}
                    className="relative -mx-3 flex h-14 items-center gap-3 rounded-md px-3 hover:bg-muted md:h-10"
                  >
                    <Ring state={row.score === null ? 'sent' : 'ok'} />
                    <Avatar name={row.name} picture={row.picture} className="md:size-5 md:text-[8.5px]" />
                    <Link
                      to={`/attempts/${row.attemptId}`}
                      className="truncate font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
                    >
                      {row.name}
                    </Link>
                    {row.attempt > 1 && <span className="text-muted-foreground">Try {row.attempt}</span>}
                    <span className="ml-auto font-medium">
                      {row.held ? 'Check by hand' : row.score === null ? 'Waits' : points(row.score)}
                    </span>
                    <span className="hidden w-32 text-right text-muted-foreground md:block">
                      {left(row.submittedAt!, Date.parse(row.startedAt))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Page>
  );
}
