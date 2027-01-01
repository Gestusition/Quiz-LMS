import { useMutation } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, ApiError, messageOf, refresh } from '@/lib/api';
import type { Work, WorkItem } from '@/lib/types';
import { WhenInput } from './controls';
import { Field, Pills } from './field';
import { KIND } from './work-row';

/** Starts a quiz, a worksheet or a reading as a draft. Everything else is set on its own page. */
export function NewWork({ courseId, weekId, open, onClose }: { courseId: number; weekId: number | null; open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [kind, setKind] = useState<WorkItem['kind']>('quiz');
  const [title, setTitle] = useState('');
  const [closesAt, setClosesAt] = useState<string | null>(null);
  const make = useMutation({
    mutationFn: () => api.post<Work>(`/courses/${courseId}/work`, { kind, title, weekId, closesAt }),
    onSuccess: async work => { await refresh(`/courses/${courseId}`, '/my/'); onClose(); setTitle(''); void navigate(`/work/${work.id}`); }
  });
  const fields = make.error instanceof ApiError ? make.error.fields : {};
  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent className="gap-4">
        <DialogTitle className="text-[17px] font-semibold">New work</DialogTitle>
        <DialogDescription className="sr-only">Choose a kind, a title and an end.</DialogDescription>
        <Pills label="Kind" value={kind} onChange={setKind} items={(['quiz', 'worksheet', 'reading'] as const).map(value => { const Icon = KIND[value].icon; return { value, label: <><Icon className="size-4 md:size-3.5" />{KIND[value].label}</> }; })} className="-mx-1" />
        <form className="space-y-4" onSubmit={event => { event.preventDefault(); make.mutate(); }}>
          <Field label="Title" error={fields.title}>{props => <Input {...props} autoFocus value={title} onChange={event => setTitle(event.target.value)} required maxLength={160} />}</Field>
          <Field label={kind === 'quiz' ? 'Closes' : 'Due'} hint="You can leave this empty for now." error={fields.closesAt}>{props => <WhenInput {...props} value={closesAt} onChange={setClosesAt} />}</Field>
          {make.error && !Object.keys(fields).length && <p role="alert" className="text-destructive">{messageOf(make.error)}</p>}
          <Button type="submit" size="lg" className="w-full justify-between" disabled={make.isPending}>Make a draft<ArrowRight className="size-4" /></Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
