import { useMutation, useQuery } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import type { QuizSettings, QuizTemplate } from '../../../../shared/quiz';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, messageOf, refresh } from '@/lib/api';
import { Choice, Toggle } from './controls';
import { Field } from './field';

const fail = (error: unknown) => {
  toast.error(messageOf(error));
};
export const useTemplates = (courseId: number, enabled = true) =>
  useQuery<QuizTemplate[]>({ queryKey: [`/courses/${courseId}/quiz-templates`], staleTime: 60_000, enabled });
const KEYS = ['minutes', 'tries', 'mixQuestions', 'mixOptions', 'penalty', 'results', 'showKey', 'allowed'] as const;
const only = (source: QuizSettings) =>
  Object.fromEntries(KEYS.map(key => [key, source[key]])) as unknown as QuizSettings;

/** Takes the settings of a template into a quiz, or keeps those of the quiz as a new one. */
export function Templates({
  courseId,
  settings,
  onApply
}: {
  courseId: number;
  settings: QuizSettings;
  onApply: (settings: QuizSettings) => void;
}) {
  const { data = [] } = useTemplates(courseId);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', forCourse: false });
  const reload = () => refresh(`/courses/${courseId}/quiz-templates`);
  const now = JSON.stringify(only(settings));
  const same = data.find(template => JSON.stringify(only(template.settings)) === now);
  const save = useMutation({
    mutationFn: () => api.post(`/courses/${courseId}/quiz-templates`, { ...form, settings: only(settings) }),
    onSuccess: () => {
      void reload();
      setSaving(false);
      setForm({ name: '', forCourse: false });
      toast.success('Saved as a template.');
    },
    onError: fail
  });
  const change = useMutation({
    mutationFn: (template: QuizTemplate) =>
      api.put(`/quiz-templates/${template.id}`, {
        name: template.name,
        description: template.description,
        settings: only(settings)
      }),
    onSuccess: () => {
      void reload();
      setSaving(false);
      toast.success('The template has the new settings.');
    },
    onError: fail
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/quiz-templates/${id}`),
    onSuccess: reload,
    onError: fail
  });
  const own = data.filter(template => template.mine);
  return (
    <div>
      <Field label="Settings from a template">
        {props => (
          <Choice
            id={props.id}
            value={same?.id ?? null}
            onChange={id => {
              const found = data.find(template => template.id === id);
              if (found) onApply(only(found.settings));
            }}
            items={[
              ...(same ? [] : [{ value: null as number | null, label: 'Own settings' }]),
              ...data.map(template => ({ value: template.id as number | null, label: template.name }))
            ]}
          />
        )}
      </Field>
      <Button variant="ghost" className="mt-1 -ml-4 md:-ml-3.5" onClick={() => setSaving(true)}>
        <Plus />
        Keep these as a template
      </Button>
      <Dialog open={saving} onOpenChange={setSaving}>
        <DialogContent className="gap-4">
          <DialogTitle className="text-[17px] font-semibold">Keep the settings as a template</DialogTitle>
          <DialogDescription>
            Dates and questions are not part of it. Quizzes that started from a template stay as they are when it
            changes.
          </DialogDescription>
          <form
            className="space-y-3"
            onSubmit={event => {
              event.preventDefault();
              save.mutate();
            }}
          >
            <Field label="Name">
              {props => (
                <Input
                  {...props}
                  autoFocus
                  required
                  maxLength={80}
                  value={form.name}
                  onChange={event => setForm({ ...form, name: event.target.value })}
                  placeholder="Weekly quiz"
                />
              )}
            </Field>
            <Toggle
              label="For every teacher of this course"
              hint="Otherwise it is yours, in all your courses"
              checked={form.forCourse}
              onChange={forCourse => setForm({ ...form, forCourse })}
            />
            <Button
              type="submit"
              size="lg"
              className="ml-auto flex w-fit"
              disabled={!form.name.trim() || save.isPending}
            >
              Keep
            </Button>
          </form>
          {own.length > 0 && (
            <ul className="max-h-56 overflow-y-auto border-t pt-2">
              {own.map(template => (
                <li key={template.id} className="flex min-h-12 items-center gap-2 md:min-h-9">
                  <span className="min-w-0 flex-1 truncate">
                    {template.name}
                    {template.courseId !== null && <span className="text-muted-foreground">, this course</span>}
                  </span>
                  <Button variant="secondary" disabled={change.isPending} onClick={() => change.mutate(template)}>
                    Replace
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${template.name}`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(template.id)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
