import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { Figure } from '@/components/app/figure';
import { CourseIcon, Ring, type RingState } from '@/components/app/glyphs';
import { Facts, Page } from '@/components/app/page';
import { Prose } from '@/components/app/prose';
import { Empty, Failed, Loading } from '@/components/app/state';
import { points } from '@/components/app/work-row';
import { AnswerReview } from '@/components/exam/answer';
import { Button } from '@/components/ui/button';
import { left, moment } from '@/lib/time';
import type { Attempt, AttemptItem } from '@/lib/types';
import { cn } from '@/lib/utils';

const ringOf = (item: AttemptItem): RingState => item.result?.given == null ? 'sent' : item.result.given >= item.points ? 'ok' : item.result.given > 0 ? 'half' : 'bad';

export function Result() {
  const id = Number(useParams().id);
  const { data: attempt, error, refetch } = useQuery<Attempt>({ queryKey: [`/attempts/${id}`] });
  if (error) return <Page title="Result" back="/"><Failed error={error} retry={refetch} /></Page>;
  if (!attempt) return <Page title="Result" back="/"><Loading /></Page>;
  const frame = { title: attempt.work.title, back: `/work/${attempt.work.id}`, place: { courseId: attempt.work.courseId, weekId: attempt.work.weekId ?? undefined }, crumbs: [{ label: attempt.course.title, to: `/courses/${attempt.course.id}`, icon: <CourseIcon course={attempt.course} /> }, { label: attempt.work.title, to: `/work/${attempt.work.id}` }, { label: attempt.person?.name ?? 'Result' }] };
  if (!attempt.submittedAt) return <Page {...frame}><Empty title={attempt.person ? 'Still writing' : 'This quiz is still open'} action={!attempt.person && <Button asChild><Link to={`/exam/${id}`}>Go on<ArrowRight /></Link></Button>} /></Page>;
  if (!attempt.visible) {
    const { results, closesAt } = attempt.releasedLater!;
    return <Page {...frame}><Empty title="Handed in">{results === 'after_close' && closesAt ? `The result comes when the quiz closes: ${moment(closesAt)}.` : 'Your teacher gives out the results.'}</Empty></Page>;
  }
  const waiting = attempt.items.filter(item => item.result?.given == null).length;
  return (
    <Page {...frame} panel={{
      title: 'Result', content: (
        <>
          <p className="flex items-baseline gap-2"><span className="text-[34px] leading-9 font-semibold tracking-[-0.03em]">{attempt.score === null ? '–' : points(attempt.score)}</span><span className="text-muted-foreground">of {points(attempt.maxScore)}</span></p>
          {waiting > 0 && <p className="mt-2 text-soft">{waiting === 1 ? 'One answer waits' : `${waiting} answers wait`} for your teacher.</p>}
          <div className="mt-3"><Facts items={[['Handed in', moment(attempt.submittedAt)], ['Time', left(attempt.submittedAt, Date.parse(attempt.startedAt))], attempt.number > 1 && ['Try', attempt.number]]} /></div>
          <ol className="mt-3 border-t pt-3">
            {attempt.items.map(item => <li key={item.position}><a href={`#q${item.position}`} className="flex h-11 items-center gap-2.5 rounded-md text-soft hover:text-foreground md:h-[30px]"><Ring state={ringOf(item)} label="" />Question {item.position}<span className={cn('ml-auto', item.result?.given != null && item.result.given < item.points && 'font-medium text-foreground')}>{item.result?.given == null ? 'waits' : `${points(item.result.given)} of ${points(item.points)}`}</span></a></li>)}
          </ol>
        </>
      )
    }}>
      <div className="mx-auto max-w-[740px] px-5 pb-16 md:px-6">
        <div className="flex items-baseline gap-2 pt-5 lg:hidden"><span className="text-[40px] leading-[44px] font-semibold tracking-[-0.035em]">{attempt.score === null ? '–' : points(attempt.score)}</span><span className="text-muted-foreground">of {points(attempt.maxScore)}{waiting > 0 && `, ${waiting} still to grade`}</span></div>
        {attempt.items.map(item => (
          <section key={item.position} id={`q${item.position}`} className="scroll-mt-4 border-b py-7 last:border-0">
            <h2 className="mb-2 flex items-center gap-2 text-muted-foreground"><Ring state={ringOf(item)} label="" />Question {item.position}<span className="ml-auto font-medium text-foreground">{item.result?.given == null ? 'Waits for your teacher' : `${points(item.result.given)} of ${points(item.points)}`}</span></h2>
            <Prose className="text-[16px] font-medium text-foreground">{item.prompt}</Prose>
            {item.figure && <Figure figure={item.figure} className="mt-4" />}
            <div className="mt-4"><AnswerReview content={item.content} answer={item.answer ?? null} answerKey={item.key} full={item.result?.given == null ? null : item.result.given >= item.points} /></div>
            {item.result && item.result.rubric.length > 0 && item.result.gradedAt && (
              <ul className="mt-4 space-y-1.5">{item.result.rubric.map(line => <li key={line.id} className={cn('flex items-center gap-2.5', !line.met && 'text-muted-foreground')}><span className={cn('grid size-4 place-items-center rounded-sm', line.met ? 'bg-primary text-primary-foreground' : 'shadow-[inset_0_0_0_1.5px_var(--faint)]')}>{line.met && <Check aria-label="Met" className="size-3" />}</span>{line.label}<span className="ml-auto text-muted-foreground">{points(line.points)}</span></li>)}</ul>
            )}
            {item.result?.comment && <div className="mt-4 rounded-lg bg-brand-soft px-4 py-3"><Prose className="text-foreground">{item.result.comment}</Prose></div>}
            {item.explanation && <details className="mt-4" open={item.result?.given != null && item.result.given < item.points}><summary className="w-fit cursor-pointer font-medium">Explanation</summary><Prose className="mt-1.5">{item.explanation}</Prose></details>}
          </section>
        ))}
      </div>
    </Page>
  );
}
