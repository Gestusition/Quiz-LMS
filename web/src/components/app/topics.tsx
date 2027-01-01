import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, messageOf, refresh } from '@/lib/api';
import type { QuestionList } from '@/lib/types';

/** Renames the topics of a question bank. Two with the same name become one. */
export function Topics({
  courseId,
  topics,
  onClose
}: {
  courseId: number;
  topics: QuestionList['topics'];
  onClose: () => void;
}) {
  const [names, setNames] = useState<Record<string, string>>({});
  const changed = topics.filter(({ topic }) => names[topic] !== undefined && names[topic].trim() !== topic);
  const save = useMutation({
    // Names may swap places, so every topic moves out of the way first.
    mutationFn: async () => {
      const path = `/courses/${courseId}/topics`;
      for (const [index, { topic }] of changed.entries()) await api.patch(path, { from: topic, to: `~${index}~` });
      for (const [index, { topic }] of changed.entries())
        await api.patch(path, { from: `~${index}~`, to: names[topic]!.trim() });
    },
    onSuccess: onClose,
    onError: error => toast.error(messageOf(error)),
    onSettled: () => refresh(`/courses/${courseId}/questions`, '/questions/')
  });
  return (
    <Dialog
      open
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="gap-4">
        <DialogTitle className="text-[17px] font-semibold">Topics</DialogTitle>
        <DialogDescription>
          Change a name for all its questions. Give two topics the same name, and they become one.
        </DialogDescription>
        <ul className="-mx-1 max-h-[50dvh] space-y-2 overflow-y-auto px-1 py-1">
          {topics.map(({ topic, count }) => (
            <li key={topic} className="flex items-center gap-3">
              <Input
                aria-label={`New name for ${topic || 'questions without a topic'}`}
                maxLength={60}
                placeholder="No topic"
                value={names[topic] ?? topic}
                onChange={event => setNames({ ...names, [topic]: event.target.value })}
              />
              <span className="w-8 shrink-0 text-right text-muted-foreground">{count}</span>
            </li>
          ))}
        </ul>
        <Button
          size="lg"
          className="ml-auto flex w-fit"
          disabled={!changed.length || save.isPending}
          onClick={() => save.mutate()}
        >
          Save
        </Button>
      </DialogContent>
    </Dialog>
  );
}
