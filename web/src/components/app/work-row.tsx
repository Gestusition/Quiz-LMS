import { useMutation } from '@tanstack/react-query';
import { ListChecks, NotebookPen, BookOpenText, type LucideIcon } from 'lucide-react';
import { useNavigate } from '@/lib/router';
import { toast } from 'sonner';
import { api, client, messageOf } from '@/lib/api';
import type { WorkItem, WorkState } from '@/lib/types';
import type { RingState } from './glyphs';

export const KIND: Record<WorkItem['kind'], { label: string; icon: LucideIcon }> = {
  quiz: { label: 'Quiz', icon: ListChecks },
  worksheet: { label: 'Worksheet', icon: NotebookPen },
  reading: { label: 'Reading', icon: BookOpenText }
};
export const RING: Record<WorkState, RingState> = {
  soon: 'soon',
  todo: 'todo',
  started: 'half',
  handed_in: 'sent',
  graded: 'ok',
  done: 'ok',
  missed: 'bad',
  returned: 'half'
};
export const STATE: Record<WorkState, string> = {
  soon: 'Not open yet',
  todo: 'Not started',
  started: 'Started',
  handed_in: 'Handed in',
  graded: 'Graded',
  done: 'Read',
  missed: 'Missed',
  returned: 'Given back'
};

export const points = (value: number) => String(Math.round(value * 100) / 100);

/** Starts a quiz or goes on with the open attempt, and opens the exam. */
export function useStart() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (workId: number) => api.post<{ id: number }>(`/work/${workId}/attempts`),
    onSuccess: ({ id }) => {
      client.removeQueries({ queryKey: [`/attempts/${id}`] });
      void navigate(`/exam/${id}`);
    },
    onError: error => toast.error(messageOf(error))
  });
}
