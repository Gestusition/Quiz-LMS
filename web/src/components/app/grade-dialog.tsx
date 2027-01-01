import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from '@/lib/router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, ApiError, messageOf, refresh } from '@/lib/api';
import type { Gradebook } from '@/lib/types';
import { NumberInput } from './controls';
import { Field } from './field';
import { Loading } from './state';
import { points } from './work-row';

interface Target {
  courseId: number;
  userId: number;
  /** Null is the grade of the course. */ workId: number | null;
}

/** Sets a grade by hand. What the answers add up to stays visible, and is one click away. */
export function GradeDialog({ target, onClose }: { target: Target; onClose: () => void }) {
  const { data } = useQuery<Gradebook>({ queryKey: [`/courses/${target.courseId}/gradebook`] });
  const student = data?.students.find(row => row.id === target.userId);
  const at = data?.work.findIndex(item => item.id === target.workId) ?? -1;
  const item = data?.work[at];
  return (
    <Dialog
      open
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="gap-4">
        <DialogTitle className="text-[17px] font-semibold">{student?.name ?? 'Grade'}</DialogTitle>
        <DialogDescription>{item?.title ?? 'Grade of the course'}</DialogDescription>
        {!student || (target.workId !== null && !item) ? (
          data ? (
            <p className="text-muted-foreground">There is no grade for this.</p>
          ) : (
            <Loading rows={2} className="p-0" />
          )
        ) : (
          <Form
            target={target}
            onClose={onClose}
            most={item?.points ?? 100}
            now={
              item
                ? student.cells[at]!
                : { given: student.percent, was: student.was, note: student.note, attemptId: null }
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Form({
  target,
  now,
  most,
  onClose
}: {
  target: Target;
  now: { given: number | null; was: number | null; note: string | null; attemptId: number | null };
  most: number;
  onClose: () => void;
}) {
  const [value, setValue] = useState(now.given);
  const [note, setNote] = useState(now.note ?? '');
  const changed = now.note !== null;
  const counted = changed ? now.was : now.given;
  const unit = target.workId === null ? '%' : '';
  const save = useMutation({
    mutationFn: (next: number | null) =>
      api.put(`/courses/${target.courseId}/grades/${target.userId}`, { workId: target.workId, points: next, note }),
    onSuccess: (_, next) => {
      void refresh('/courses/', '/attempts/', '/work/', '/activity', '/my/');
      toast(next === null ? 'The calculated grade is back.' : 'The grade is set.');
      onClose();
    }
  });
  const fields = save.error instanceof ApiError ? save.error.fields : {};
  return (
    <form
      className="space-y-4"
      onSubmit={event => {
        event.preventDefault();
        if (value !== null) save.mutate(value);
      }}
    >
      <div className="flex items-end gap-2.5">
        <Field label={unit ? 'Percent' : 'Points'} error={fields.points} className="w-28">
          {props => (
            <NumberInput
              {...props}
              autoFocus
              required
              min={0}
              max={most}
              step="any"
              value={value}
              onChange={setValue}
            />
          )}
        </Field>
        <span className="flex h-11 items-center text-muted-foreground md:h-9">{unit ? '%' : `of ${points(most)}`}</span>
        <span className="ml-auto flex h-11 items-center text-muted-foreground md:h-9">
          {counted === null ? 'No points yet' : `Calculated: ${points(counted)}${unit}`}
        </span>
      </div>
      <Field label="Why" hint="The student reads it too. You may leave it empty.">
        {props => <Input {...props} maxLength={500} value={note} onChange={event => setNote(event.target.value)} />}
      </Field>
      {save.error && !Object.keys(fields).length && (
        <p role="alert" className="text-destructive">
          {messageOf(save.error)}
        </p>
      )}
      <div className="flex items-center gap-1.5">
        {now.attemptId !== null && (
          <Button variant="ghost" className="-ml-4 md:-ml-3.5" asChild>
            <Link to={`/attempts/${now.attemptId}`}>See the answers</Link>
          </Button>
        )}
        <span className="ml-auto" />
        {changed && (
          <Button type="button" variant="ghost" disabled={save.isPending} onClick={() => save.mutate(null)}>
            Use the calculated one
          </Button>
        )}
        <Button
          type="submit"
          size="lg"
          disabled={save.isPending || value === null || (value === now.given && note === (now.note ?? ''))}
        >
          Save
        </Button>
      </div>
    </form>
  );
}
