import { useState } from 'react';
import { planText, planTotal, type QuestionPlan } from '../../../../shared/plan';
import type { QuestionKind } from '../../../../shared/questions';
import { QUESTION_KIND } from '@/components/exam/question-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAssistant } from '@/lib/assistant';
import { Choice, NumberInput } from './controls';
import { Field } from './field';

const LEVELS = [
  { value: 'mixed', label: 'Mixed' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' }
] as const;
const START: QuestionPlan = {
  topic: '',
  counts: { choice: 5 },
  level: 'mixed',
  language: '',
  minutes: null,
  wishes: ''
};
const MOST = 20;

/** For teachers who know exactly what they want. The assistant has to keep to these numbers. */
export function QuestionPlanForm({ onDone }: { onDone: () => void }) {
  const { say, courseId } = useAssistant();
  const [plan, setPlan] = useState(START);
  const set = (patch: Partial<QuestionPlan>) => setPlan(old => ({ ...old, ...patch }));
  const total = planTotal(plan);
  return (
    <form
      className="space-y-4 py-3"
      onSubmit={event => {
        event.preventDefault();
        onDone();
        void say(planText(plan), plan);
      }}
    >
      <Field label="About">
        {props => (
          <Input
            {...props}
            maxLength={300}
            placeholder="The whole course"
            value={plan.topic}
            onChange={event => set({ topic: event.target.value })}
          />
        )}
      </Field>
      <fieldset>
        <legend className="mb-1 flex w-full justify-between">
          <span>How many</span>
          <span className={total > MOST ? 'text-destructive' : 'text-muted-foreground'}>
            {total} of at most {MOST}
          </span>
        </legend>
        <ul>
          {(Object.entries(QUESTION_KIND) as [QuestionKind, (typeof QUESTION_KIND)[QuestionKind]][]).map(
            ([kind, { label, icon: Icon }]) => (
              <li key={kind} className="flex min-h-11 items-center gap-2 border-b last:border-0 md:min-h-9">
                <Icon aria-hidden className="size-4 text-muted-foreground" />
                <label htmlFor={`plan-${kind}`} className="flex-1">
                  {label}
                </label>
                <NumberInput
                  id={`plan-${kind}`}
                  min={0}
                  max={MOST}
                  step={1}
                  className="w-16 text-right md:h-7"
                  value={plan.counts[kind] ?? 0}
                  onChange={count => set({ counts: { ...plan.counts, [kind]: Math.max(0, Math.round(count ?? 0)) } })}
                />
              </li>
            )
          )}
        </ul>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Level">
          {props => <Choice id={props.id} value={plan.level} onChange={level => set({ level })} items={[...LEVELS]} />}
        </Field>
        <Field label="Minutes for the quiz">
          {props => (
            <NumberInput
              {...props}
              min={1}
              max={600}
              step={1}
              placeholder="No limit"
              value={plan.minutes}
              onChange={minutes => set({ minutes })}
            />
          )}
        </Field>
      </div>
      <Field label="Language">
        {props => (
          <Input
            {...props}
            maxLength={40}
            placeholder="That of the course"
            value={plan.language}
            onChange={event => set({ language: event.target.value })}
          />
        )}
      </Field>
      <Field label="Anything else">
        {props => (
          <Textarea
            {...props}
            maxLength={2000}
            className="min-h-16"
            value={plan.wishes}
            onChange={event => set({ wishes: event.target.value })}
          />
        )}
      </Field>
      <div className="flex justify-end gap-1.5">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!courseId || total < 1 || total > MOST}>
          Write {total === 1 ? '1 question' : `${total} questions`}
        </Button>
      </div>
    </form>
  );
}
