import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  FileText,
  FileUp,
  History,
  Library,
  MessageSquareText,
  Plus,
  TextCursorInput,
  Trash2,
  X
} from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { useMedia } from '@/hooks/use-media';
import { api, client, messageOf, refresh } from '@/lib/api';
import { useAssistant } from '@/lib/assistant';
import { ago } from '@/lib/time';
import type { ChatList, SourceList } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Pills } from './field';
import { Empty, Failed, Loading } from './state';
import { Talk } from './talk';

const fail = (error: unknown) => {
  toast.error(messageOf(error));
};

function Past() {
  const { load, chatId, fresh } = useAssistant();
  const [q, setQ] = useState('');
  const { data } = useQuery<ChatList>({ queryKey: [`/chats?q=${encodeURIComponent(q)}`], placeholderData: old => old });
  const open = useMutation({ mutationFn: load, onError: fail });
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/chats/${id}`),
    onSuccess: (_, id) => {
      if (id === chatId) fresh();
      void refresh('/chats');
    },
    onError: fail
  });
  return (
    <ScrollArea className="min-h-0 flex-1 px-4">
      <Input
        aria-label="Search your talks"
        placeholder="Search"
        value={q}
        onChange={event => setQ(event.target.value)}
        className="my-2"
      />
      {!data ? (
        <Loading className="p-0" />
      ) : !data.length ? (
        <Empty title={q ? 'Nothing fits' : 'No talks yet'}>Only you can read them.</Empty>
      ) : (
        <ul>
          {data.map(chat => (
            <li key={chat.id} className="group relative flex min-h-12 items-center gap-2 border-b md:min-h-11">
              <button
                onClick={() => open.mutate(chat.id)}
                className="min-w-0 flex-1 text-left outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                <span className="block truncate">{chat.title}</span>
                <span className="block truncate text-[13px] text-muted-foreground md:text-xs">
                  {chat.course ?? 'A course that is gone'}, {ago(chat.lastAt)}
                </span>
              </button>
              <Button
                variant="ghost"
                size="icon"
                className="relative z-10 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                aria-label={`Delete ${chat.title}`}
                onClick={() => remove.mutate(chat.id)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </ScrollArea>
  );
}

/** What the assistant may read: weeks and their files by themselves, and documents that are added here. */
function Documents() {
  const { courseId, sourceIds, setSourceIds, knowledge, setKnowledge } = useAssistant();
  const key = [`/courses/${courseId}/sources`];
  const { data, error, refetch } = useQuery<SourceList>({ queryKey: key, enabled: courseId !== null });
  const [note, setNote] = useState<{ title: string; text: string } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const keep = (next: SourceList) => client.setQueryData(key, next);
  const upload = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return api.post<SourceList>(`/courses/${courseId}/sources/file`, form);
    },
    onSuccess: keep,
    onError: fail
  });
  const paste = useMutation({
    mutationFn: () => api.post<SourceList>(`/courses/${courseId}/sources`, note),
    onSuccess: next => {
      keep(next);
      setNote(null);
    },
    onError: fail
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/sources/${id}`),
    onSuccess: (_, id) => {
      setSourceIds(sourceIds.filter(other => other !== id));
      void refetch();
    },
    onError: fail
  });
  if (error) return <Failed error={error} retry={refetch} />;
  return (
    <ScrollArea className="min-h-0 flex-1 px-4">
      <p className="pt-3 pb-2 text-muted-foreground">
        The assistant reads the weeks of the course and their files. Choose some, and it keeps to them.
      </p>
      <Pills
        label="What it may use"
        value={knowledge}
        onChange={setKnowledge}
        className="-mx-1 mb-2"
        items={[
          { value: 'both', label: 'Also what it knows' },
          { value: 'course', label: 'Only the course' }
        ]}
      />
      <div className="mb-2 flex gap-1.5">
        <input
          ref={picker}
          type="file"
          hidden
          accept=".pdf,.docx,.pptx,.txt,.md,.csv,.tex"
          onChange={event => {
            const file = event.target.files?.[0];
            if (file) upload.mutate(file);
            event.target.value = '';
          }}
        />
        <Button variant="secondary" disabled={upload.isPending} onClick={() => picker.current?.click()}>
          <FileUp />
          {upload.isPending ? 'Reading' : 'File'}
        </Button>
        <Button variant="secondary" onClick={() => setNote({ title: '', text: '' })}>
          <TextCursorInput />
          Text
        </Button>
      </div>
      {note && (
        <form
          className="mb-3 space-y-2"
          onSubmit={event => {
            event.preventDefault();
            paste.mutate();
          }}
        >
          <Input
            aria-label="Title"
            placeholder="Title"
            required
            maxLength={160}
            value={note.title}
            onChange={event => setNote({ ...note, title: event.target.value })}
          />
          <Textarea
            aria-label="Text"
            placeholder="Paste your notes"
            required
            value={note.text}
            onChange={event => setNote({ ...note, text: event.target.value })}
            className="max-h-56 min-h-28"
          />
          <div className="flex gap-1.5">
            <Button type="submit" disabled={paste.isPending}>
              Add
            </Button>
            <Button type="button" variant="ghost" onClick={() => setNote(null)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {!data ? (
        <Loading className="p-0" />
      ) : !data.length ? (
        <Empty title="Nothing to read yet">Write into a week, add files to it, or add a document here.</Empty>
      ) : (
        <ul className="border-t pb-4">
          {data.map(source => {
            const on = sourceIds.includes(source.id);
            return (
              <li
                key={source.id}
                className={cn(
                  'group flex min-h-12 items-center gap-2.5 border-b py-1.5 md:min-h-10',
                  on && 'bg-accent/70'
                )}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  disabled={!source.passages}
                  onClick={() =>
                    setSourceIds(on ? sourceIds.filter(id => id !== source.id) : [...sourceIds, source.id])
                  }
                  className="flex min-w-0 flex-1 items-center gap-2.5 px-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <FileText
                    aria-hidden
                    className={cn('size-4 shrink-0', on ? 'text-foreground' : 'text-muted-foreground')}
                  />
                  <span className="min-w-0">
                    <span className="block truncate">{source.title}</span>
                    {source.problem && (
                      <span className="block text-[13px] text-destructive md:text-xs">{source.problem}</span>
                    )}
                  </span>
                </button>
                {source.own && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${source.title}`}
                    onClick={() => remove.mutate(source.id)}
                  >
                    <Trash2 />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {sourceIds.length > 0 && (
        <Button variant="ghost" className="mb-4 -ml-4 md:-ml-3.5" onClick={() => setSourceIds([])}>
          Read everything again
        </Button>
      )}
    </ScrollArea>
  );
}

function Inside({ close }: { close: React.ReactNode }) {
  const { view, setView, title, fresh, sourceIds } = useAssistant();
  const tab = (name: 'history' | 'documents', label: string, icon: React.ReactNode, mark?: boolean) => (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      aria-pressed={view === name}
      className={cn('relative', view === name && 'bg-accent text-foreground')}
      onClick={() => setView(view === name ? 'talk' : name)}
    >
      {icon}
      {mark && <i aria-hidden className="absolute top-1 right-1 size-1.5 rounded-full bg-brand" />}
    </Button>
  );
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex h-12 shrink-0 items-center gap-0.5 pr-2 pl-4 max-md:h-14">
        {view === 'talk' ? (
          <MessageSquareText aria-hidden className="mr-2 size-4 text-muted-foreground" />
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="-ml-2"
            aria-label="Back to the talk"
            onClick={() => setView('talk')}
          >
            <ChevronLeft />
          </Button>
        )}
        <h2 className="min-w-0 flex-1 truncate font-medium">
          {view === 'history' ? 'Your talks' : view === 'documents' ? 'Documents' : title || 'Assistant'}
        </h2>
        {tab('documents', 'Documents', <Library />, sourceIds.length > 0)}
        {tab('history', 'Your talks', <History />)}
        <Button variant="ghost" size="icon" aria-label="New talk" title="New talk" onClick={fresh}>
          <Plus />
        </Button>
        {close}
      </header>
      {view === 'talk' ? <Talk /> : view === 'history' ? <Past /> : <Documents />}
    </div>
  );
}

/** Stands next to the page on a wide screen, and over it on a small one. */
export function AssistantPanel() {
  const { open, setOpen, staff } = useAssistant();
  const narrow = useMedia('(max-width: 1023px)');
  if (!staff) return null;
  const close = (
    <Button variant="ghost" size="icon" aria-label="Close the assistant" onClick={() => setOpen(false)}>
      <X />
    </Button>
  );
  if (narrow)
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          showCloseButton={false}
          aria-describedby={undefined}
          className="gap-0 bg-background data-[side=right]:w-full data-[side=right]:sm:max-w-[440px]"
        >
          <SheetTitle className="sr-only">Assistant</SheetTitle>
          {open && <Inside close={close} />}
        </SheetContent>
      </Sheet>
    );
  return (
    <aside
      aria-label="Assistant"
      aria-hidden={!open}
      inert={!open}
      className={cn(
        'shrink-0 overflow-hidden transition-[width,opacity] duration-300 ease-panel motion-reduce:transition-none',
        open ? 'w-[388px] opacity-100' : 'w-0 opacity-0'
      )}
    >
      <div className="h-full w-[388px] py-2 pr-2">
        <div className="h-full overflow-hidden rounded-lg bg-background shadow-panel">
          {open && <Inside close={close} />}
        </div>
      </div>
    </aside>
  );
}
