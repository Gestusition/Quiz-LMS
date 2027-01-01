import { useMutation, useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, ApiError, client, messageOf, refresh } from '@/lib/api';
import { ago } from '@/lib/time';
import type { Shares } from '@/lib/types';
import { Choice } from './controls';
import { Field } from './field';
import { Avatar } from './glyphs';
import { Loading } from './state';

type Row = Shares['items'][number];
/** What is shared. Without a question or a quiz it is the bank, or one topic of it. */
export type ShareTarget = { questionId: number } | { workId: number } | { topics: string[] };
const nameOf = (row: Pick<Row, 'topic' | 'question' | 'work'>) =>
  row.work ?? row.question ?? (row.topic === null ? 'All questions' : row.topic || 'Questions without a topic');

export function ShareDialog({
  courseId,
  target,
  onClose
}: {
  courseId: number;
  target: ShareTarget;
  onClose: () => void;
}) {
  const path = `/courses/${courseId}/shares`;
  const { data } = useQuery<Shares>({ queryKey: [path] });
  const [who, setWho] = useState('');
  const [topic, setTopic] = useState<string | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const bank = 'topics' in target;
  const what =
    'workId' in target
      ? { workId: target.workId }
      : 'questionId' in target
        ? { questionId: target.questionId }
        : { topic };
  const keep = (next: Shares) => {
    client.setQueryData([path], next);
    void refresh('/activity', '/my/shares');
  };
  const give = useMutation({
    mutationFn: (body: object) => api.post<Shares>(path, body),
    onSuccess: (next, body) => {
      keep(next);
      if ('who' in body && body.who === who) setWho('');
    }
  });
  const take = useMutation({
    mutationFn: (id: number) => api.delete(`/shares/${id}`),
    onSuccess: () => refresh(path, '/activity'),
    onError: error => toast.error(messageOf(error))
  });
  const rows =
    data?.items.filter(row =>
      'workId' in target
        ? row.workId === target.workId
        : 'questionId' in target
          ? row.questionId === target.questionId
          : row.workId === null && row.questionId === null
    ) ?? [];
  const error = give.error instanceof ApiError ? (give.error.fields.who ?? give.error.message) : undefined;
  const rights = [
    { value: 'read', label: 'Can read' },
    { value: 'edit', label: 'Can edit' }
  ];
  return (
    <Dialog
      open
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="gap-4 sm:max-w-xl">
        <DialogTitle className="text-[17px] font-semibold">Share with a teacher</DialogTitle>
        <DialogDescription>
          {'workId' in target
            ? 'They see the questions and settings of this quiz and can copy it.'
            : 'They see the questions and can copy them into their own courses.'}{' '}
          Students, answers and grades stay with you.
        </DialogDescription>
        <form
          className="grid items-start gap-3 md:grid-cols-[1fr_130px]"
          onSubmit={event => {
            event.preventDefault();
            give.mutate({ who, canEdit, ...what });
          }}
        >
          {bank && (
            <Field label="What" className="md:col-span-2">
              {props => (
                <Choice
                  id={props.id}
                  value={topic}
                  onChange={setTopic}
                  items={[
                    { value: null, label: 'All questions of this course' },
                    ...target.topics.filter(Boolean).map(name => ({ value: name as string | null, label: name }))
                  ]}
                />
              )}
            </Field>
          )}
          <Field label="Number or email" error={error}>
            {props => (
              <Input
                {...props}
                autoFocus
                required
                autoCapitalize="none"
                value={who}
                onChange={event => {
                  setWho(event.target.value);
                  give.reset();
                }}
              />
            )}
          </Field>
          <Field label="They">
            {props => (
              <Choice
                id={props.id}
                value={canEdit ? 'edit' : 'read'}
                onChange={next => setCanEdit(next === 'edit')}
                items={rights}
              />
            )}
          </Field>
          <Button
            type="submit"
            size="lg"
            className="ml-auto flex w-fit md:col-span-2"
            disabled={!who.trim() || give.isPending}
          >
            Share
          </Button>
        </form>
        {!data ? (
          <Loading rows={2} className="p-0" />
        ) : (
          rows.length > 0 && (
            <ul className="max-h-60 overflow-y-auto border-t pt-2">
              {rows.map(row => (
                <li key={row.id} className="flex min-h-12 items-center gap-3 md:min-h-10">
                  <Avatar name={row.name} picture={row.picture} className="md:size-6 md:text-[9.5px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{row.name}</span>
                    {bank && (
                      <span className="block truncate text-[13px] text-muted-foreground md:text-xs">{nameOf(row)}</span>
                    )}
                  </span>
                  <Choice
                    label={`What ${row.name} can do`}
                    value={row.canEdit ? 'edit' : 'read'}
                    onChange={next =>
                      give.mutate({
                        who: row.email ?? row.number,
                        canEdit: next === 'edit',
                        topic: row.topic,
                        questionId: row.questionId,
                        workId: row.workId
                      })
                    }
                    items={rights}
                    className="w-[116px] shrink-0"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Take it back from ${row.name}`}
                    disabled={take.isPending}
                    onClick={() => take.mutate(row.id)}
                  >
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
          )
        )}
        {data && data.history.length > 0 && (
          <details className="border-t pt-3 text-muted-foreground">
            <summary className="w-fit cursor-pointer">What was shared before</summary>
            <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto">
              {data.history.map(row => {
                const detail = { ...(row.before as object | null), ...(row.after as object | null) } as {
                  with?: string;
                  topic?: string;
                  canEdit?: boolean;
                };
                return (
                  <li key={row.id} className="flex gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="text-foreground">{row.actor ?? 'Somebody who left'}</span> {row.action}:{' '}
                      {[detail.with, detail.topic, detail.canEdit ? 'to edit' : 'to read'].filter(Boolean).join(', ')}
                    </span>
                    <span>{ago(row.at)}</span>
                  </li>
                );
              })}
            </ul>
          </details>
        )}
      </DialogContent>
    </Dialog>
  );
}
