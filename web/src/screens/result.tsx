'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, PenLine } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from '@/lib/router';
import { toast } from 'sonner';
import { NumberInput } from '@/components/app/controls';
import { GradeDialog } from '@/components/app/grade-dialog';
import { Figure } from '@/components/app/figure';
import { CourseIcon, Ring, type RingState } from '@/components/app/glyphs';
import { Facts, Page } from '@/components/app/page';
import { Prose } from '@/components/app/prose';
import { Empty, Failed, Loading } from '@/components/app/state';
import { points } from '@/components/app/work-row';
import { AnswerReview } from '@/components/exam/answer';
import { Button } from '@/components/ui/button';
import { api, messageOf, refresh } from '@/lib/api';
import { left, moment } from '@/lib/time';
import type { Attempt, AttemptItem } from '@/lib/types';
import { cn } from '@/lib/utils';

const ringOf = (item: AttemptItem): RingState =>
  item.result?.given == null
    ? 'sent'
    : item.result.given >= item.points
      ? 'ok'
      : item.result.given > 0
        ? 'half'
        : 'bad';

/** The points of one answer, for a teacher. A click turns them into a field. */
function PointsEdit({ attemptId, item }: { attemptId: number; item: AttemptItem }) {
  const given = item.result?.given ?? null;
  const [value, setValue] = useState<number | null>(given);
  const [open, setOpen] = useState(false);
  const save = useMutation({
    // The comment and the lines that were ticked stay as they are.
    mutationFn: () =>
      api.put(`/attempts/${attemptId}/items/${item.position}/points`, {
        given: value,
        comment: item.result?.comment ?? '',
        rubric: item.result?.rubric.filter(line => line.met).map(line => line.id) ?? []
      }),
    onSuccess: async () => {
      await refresh(`/attempts/${attemptId}`);
      setOpen(false);
      void refresh('/to-grade', '/work/', '/courses/', '/my/');
    },
    onError: failure => {
      toast.error(messageOf(failure));
    }
  });
  if (!open)
    return (
      <button
        onClick={() => {
          setValue(given);
          setOpen(true);
        }}
        aria-label={`Change the points of question ${item.position}`}
        className="-mr-2 ml-auto flex h-10 items-center gap-2 rounded-md px-2 font-medium text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:h-7"
      >
        {given === null ? 'Waits for points' : `${points(given)} of ${points(item.points)}`}
        <PenLine aria-hidden className="size-3.5 text-muted-foreground" />
      </button>
    );
  return (
    <form
      className="ml-auto flex items-center gap-1.5"
      onSubmit={event => {
        event.preventDefault();
        if (value !== null) save.mutate();
      }}
      onKeyDown={event => {
        if (event.key === 'Escape') setOpen(false);
      }}
    >
      <NumberInput
        autoFocus
        aria-label="Points"
        min={0}
        max={item.points}
        step="any"
        required
        value={value}
        onChange={setValue}
        className="h-10 w-20 text-right md:h-7"
      />
      <span>of {points(item.points)}</span>
      <Button type="submit" disabled={value === null || save.isPending}>
        Save
      </Button>
    </form>
  );
}

export function Result() {
  const id = Number(useParams().id);
  const { data: attempt, error, refetch } = useQuery<Attempt>({ queryKey: [`/attempts/${id}`] });
  const [grading, setGrading] = useState(false);
  const approve = useMutation({
    mutationFn: () => api.post(`/attempts/${id}/approve`),
    onSuccess: () => {
      toast('The result counts now.');
      void refresh('/attempts/', '/to-grade', '/work/', '/courses/', '/my/');
    },
    onError: failure => {
      toast.error(messageOf(failure));
    }
  });
  if (error)
    return (
      <Page title="Result" back="/">
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (!attempt)
    return (
      <Page title="Result" back="/">
        <Loading shape="text" />
      </Page>
    );
  const frame = {
    title: attempt.work.title,
    back: `/work/${attempt.work.id}`,
    place: { courseId: attempt.work.courseId, weekId: attempt.work.weekId ?? undefined },
    crumbs: [
      {
        label: attempt.course.title,
        to: `/courses/${attempt.course.id}`,
        icon: <CourseIcon course={attempt.course} />
      },
      { label: attempt.work.title, to: `/work/${attempt.work.id}` },
      { label: attempt.person?.name ?? 'Result' }
    ]
  };
  if (!attempt.submittedAt)
    return (
      <Page {...frame}>
        <Empty
          title={attempt.person ? 'Still writing' : 'This quiz is still open'}
          action={
            !attempt.person && (
              <Button asChild>
                <Link to={`/exam/${id}`}>
                  Go on
                  <ArrowRight />
                </Link>
              </Button>
            )
          }
        />
      </Page>
    );
  if (!attempt.visible) {
    const { results, closesAt, checking } = attempt.releasedLater!;
    return (
      <Page {...frame}>
        <Empty title="Handed in">
          {checking
            ? 'Your teacher looks at your answers before the result comes.'
            : results === 'after_close' && closesAt
              ? `The result comes when the quiz closes: ${moment(closesAt)}.`
              : 'Your teacher gives out the results.'}
        </Empty>
      </Page>
    );
  }
  const waiting = attempt.items.filter(item => item.result?.given == null).length;
  const teacher = attempt.person !== null;
  return (
    <Page
      {...frame}
      panel={{
        title: 'Result',
        content: (
          <>
            <p className="flex items-baseline gap-2">
              <span className="text-[34px] leading-9 font-semibold tracking-[-0.03em]">
                {attempt.score === null ? '–' : points(attempt.score)}
              </span>
              <span className="text-muted-foreground">of {points(attempt.maxScore)}</span>
            </p>
            {attempt.change && (
              <p className="mt-2 text-soft">
                The grade is{' '}
                <b className="font-medium text-foreground">
                  {points(attempt.change.points)} of {points(attempt.change.of)}
                </b>
                , set by hand{attempt.change.note ? `: ${attempt.change.note}` : '.'}
              </p>
            )}
            {teacher && (
              <Button variant="secondary" className="mt-3" onClick={() => setGrading(true)}>
                <PenLine />
                Set the grade
              </Button>
            )}
            {waiting > 0 && (
              <p className="mt-2 text-soft">
                {waiting === 1 ? 'One answer waits' : `${waiting} answers wait`}{' '}
                {teacher ? 'for points' : 'for your teacher'}.
              </p>
            )}
            <div className="mt-3">
              <Facts
                items={[
                  ['Handed in', moment(attempt.submittedAt)],
                  ['Time', left(attempt.submittedAt, Date.parse(attempt.startedAt))],
                  attempt.number > 1 && ['Try', attempt.number]
                ]}
              />
            </div>
            <ol className="mt-3 border-t pt-3">
              {attempt.items.map(item => (
                <li key={item.position}>
                  <a
                    href={`#q${item.position}`}
                    className="flex h-11 items-center gap-2.5 rounded-md text-soft hover:text-foreground md:h-[30px]"
                  >
                    <Ring state={ringOf(item)} label="" />
                    Question {item.position}
                    <span
                      className={cn(
                        'ml-auto',
                        item.result?.given != null && item.result.given < item.points && 'font-medium text-foreground'
                      )}
                    >
                      {item.result?.given == null ? 'waits' : `${points(item.result.given)} of ${points(item.points)}`}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </>
        )
      }}
    >
      <div className="mx-auto max-w-[740px] px-5 pb-16 md:px-6">
        <div className="flex items-baseline gap-2 pt-5 lg:hidden">
          <span className="text-[40px] leading-[44px] font-semibold tracking-[-0.035em]">
            {attempt.score === null ? '–' : points(attempt.score)}
          </span>
          <span className="text-muted-foreground">
            of {points(attempt.maxScore)}
            {waiting > 0 && `, ${waiting} still to grade`}
          </span>
        </div>
        {attempt.change && (
          <p className="mt-1 text-soft lg:hidden">
            Your grade is{' '}
            <b className="font-medium text-foreground">
              {points(attempt.change.points)} of {points(attempt.change.of)}
            </b>
            , set by hand{attempt.change.note ? `: ${attempt.change.note}` : '.'}
          </p>
        )}
        {attempt.heldFor !== null && (
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg bg-muted px-4 py-3">
            <div className="min-w-0 flex-1 basis-60">
              <p className="font-medium">Check this one by hand</p>
              <p className="text-soft">
                {attempt.heldFor}. {attempt.person?.name} sees the result when you let it count, and you can change
                points before.
              </p>
            </div>
            <Button disabled={approve.isPending} onClick={() => approve.mutate()}>
              Let it count
            </Button>
          </div>
        )}
        {attempt.items.map(item => (
          <section key={item.position} id={`q${item.position}`} className="scroll-mt-4 border-b py-7 last:border-0">
            <h2 className="mb-2 flex items-center gap-2 text-muted-foreground">
              <Ring state={ringOf(item)} label="" />
              Question {item.position}
              {teacher ? (
                <PointsEdit attemptId={attempt.id} item={item} />
              ) : (
                <span className="ml-auto font-medium text-foreground">
                  {item.result?.given == null
                    ? 'Waits for your teacher'
                    : `${points(item.result.given)} of ${points(item.points)}`}
                </span>
              )}
            </h2>
            <Prose className="text-[16px] font-medium text-foreground">{item.prompt}</Prose>
            {item.figure && <Figure figure={item.figure} className="mt-4" />}
            <div className="mt-4">
              <AnswerReview
                teacher={teacher}
                content={item.content}
                answer={item.answer ?? null}
                answerKey={item.key}
                full={item.result?.given == null ? null : item.result.given >= item.points}
              />
            </div>
            {item.result && item.result.rubric.length > 0 && item.result.gradedAt && (
              <ul className="mt-4 space-y-1.5">
                {item.result.rubric.map(line => (
                  <li key={line.id} className={cn('flex items-center gap-2.5', !line.met && 'text-muted-foreground')}>
                    <span
                      className={cn(
                        'grid size-4 place-items-center rounded-sm',
                        line.met ? 'bg-primary text-primary-foreground' : 'shadow-[inset_0_0_0_1.5px_var(--faint)]'
                      )}
                    >
                      {line.met && <Check aria-label="Met" className="size-3" />}
                    </span>
                    {line.label}
                    <span className="ml-auto text-muted-foreground">{points(line.points)}</span>
                  </li>
                ))}
              </ul>
            )}
            {item.result?.comment && (
              <div className="mt-4 rounded-lg bg-muted px-4 py-3">
                <Prose className="text-foreground">{item.result.comment}</Prose>
              </div>
            )}
            {item.explanation && (
              <details className="mt-4" open={item.result?.given != null && item.result.given < item.points}>
                <summary className="w-fit cursor-pointer font-medium">Explanation</summary>
                <Prose className="mt-1.5">{item.explanation}</Prose>
              </details>
            )}
          </section>
        ))}
      </div>
      {grading && (
        <GradeDialog
          target={{ courseId: attempt.work.courseId, userId: attempt.person!.id, workId: attempt.work.id }}
          onClose={() => setGrading(false)}
        />
      )}
    </Page>
  );
}
