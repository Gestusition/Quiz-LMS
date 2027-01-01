import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from '@/lib/router';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, ApiError, messageOf, refresh } from '@/lib/api';
import type { Work, WorkItem } from '@/lib/types';
import { Choice, WhenInput } from './controls';
import { Field, Pills } from './field';
import { useTemplates } from './quiz-templates';
import { KIND } from './work-row';

/** Starts a quiz, a worksheet or a reading as a draft. Everything else is set on its own page. */
export function NewWork({
  courseId,
  weekId,
  open,
  onClose
}: {
  courseId: number;
  weekId: number | null;
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [kind, setKind] = useState<WorkItem['kind']>('quiz');
  const [title, setTitle] = useState('');
  const [closesAt, setClosesAt] = useState<string | null>(null);
  const [template, setTemplate] = useState<number | null>(null);
  const { data: templates = [] } = useTemplates(courseId, open && kind === 'quiz');
  const make = useMutation({
    mutationFn: () =>
      api.post<Work>(`/courses/${courseId}/work`, {
        kind,
        title,
        weekId,
        closesAt,
        ...(kind === 'quiz' && template !== null && { templateId: template })
      }),
    onSuccess: async work => {
      await refresh(`/courses/${courseId}`, '/my/');
      onClose();
      setTitle('');
      void navigate(`/work/${work.id}`);
    }
  });
  const fields = make.error instanceof ApiError ? make.error.fields : {};
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="gap-4">
        <DialogTitle className="text-[17px] font-semibold">New work</DialogTitle>
        <DialogDescription className="sr-only">Choose a kind, a title and an end.</DialogDescription>
        <Pills
          label="Kind"
          value={kind}
          onChange={setKind}
          items={(['quiz', 'worksheet', 'reading'] as const).map(value => {
            const Icon = KIND[value].icon;
            return {
              value,
              label: (
                <>
                  <Icon className="size-4 md:size-3.5" />
                  {KIND[value].label}
                </>
              )
            };
          })}
          className="-mx-1"
        />
        <form
          className="space-y-4"
          onSubmit={event => {
            event.preventDefault();
            make.mutate();
          }}
        >
          <Field label="Title" error={fields.title}>
            {props => (
              <Input
                {...props}
                autoFocus
                value={title}
                onChange={event => setTitle(event.target.value)}
                required
                maxLength={160}
              />
            )}
          </Field>
          <Field
            label={kind === 'quiz' ? 'Closes' : 'Due'}
            hint="You can leave this empty for now."
            error={fields.closesAt}
          >
            {props => <WhenInput {...props} value={closesAt} onChange={setClosesAt} />}
          </Field>
          {kind === 'quiz' && (
            <Field
              label="Settings"
              hint={templates.find(row => row.id === template)?.description || 'You can change every setting later.'}
            >
              {props => (
                <Choice
                  id={props.id}
                  value={template}
                  onChange={setTemplate}
                  items={[
                    { value: null, label: 'The usual ones' },
                    ...templates.map(row => ({ value: row.id as number | null, label: row.name }))
                  ]}
                />
              )}
            </Field>
          )}
          {make.error && !Object.keys(fields).length && (
            <p role="alert" className="text-destructive">
              {messageOf(make.error)}
            </p>
          )}
          <Button type="submit" size="lg" className="ml-auto flex w-fit" disabled={make.isPending}>
            Make a draft
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
