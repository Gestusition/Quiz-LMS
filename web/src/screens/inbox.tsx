'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Archive,
  ArchiveRestore,
  CheckCheck,
  KeyRound,
  Lock,
  LockOpen,
  Megaphone,
  PenLine,
  Trash2,
  UserRound
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from '@/lib/router';
import { toast } from 'sonner';
import { CodesDialog } from '@/components/app/codes';
import { Choice, Toggle } from '@/components/app/controls';
import { Field, Pills } from '@/components/app/field';
import { Avatar, CourseIcon, Key, ModKey } from '@/components/app/glyphs';
import { Facts, Page, useCrowded } from '@/components/app/page';
import { PeoplePicker } from '@/components/app/people-picker';
import { Prose } from '@/components/app/prose';
import { AccountButton } from '@/components/app/shell';
import { Empty, Failed, Loading } from '@/components/app/state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { PictureTextarea } from '@/components/app/picture';
import { usePhone } from '@/hooks/use-media';
import { api, client, messageOf, refresh } from '@/lib/api';
import { useUser } from '@/lib/session';
import { ago, moment } from '@/lib/time';
import type { CourseList, Inbox, Picked, SignInCodes, Thread } from '@/lib/types';
import { cn } from '@/lib/utils';

const fail = (error: unknown) => {
  toast.error(messageOf(error));
};
type Row = Inbox['items'][number];
/** Who reads it, in the words of the person who looks. */
const audience = (row: Pick<Row, 'kind' | 'courseId' | 'course' | 'personId' | 'person' | 'leads'>, me: number) =>
  row.kind === 'help'
    ? 'Administrators'
    : row.courseId === null
      ? 'The whole school'
      : row.personId === null
        ? (row.course ?? '')
        : row.personId === me
          ? 'You and the teachers'
          : `${row.person} and the teachers`;
const from = (row: Row) =>
  row.kind === 'help' ? (row.person ?? 'Somebody') : (row.lastAuthor ?? row.author ?? 'Somebody who left');
/** Markdown in one line reads badly, so its signs go away. */
const flat = (text: string) =>
  text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' Picture ')
    .replace(/```[\s\S]*?```|[*_`#>~$\\]|^\s*[-+]\s/gm, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

function ThreadRow({ row, active, onRow }: { row: Row; active: boolean; onRow?: string }) {
  const user = useUser();
  return (
    <Link
      to={`/inbox/${row.id}${onRow ?? ''}`}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'relative mx-2 block rounded-lg px-3 py-3 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring md:py-2',
        active ? 'bg-card shadow-panel' : 'hover:bg-accent/60'
      )}
    >
      <span className="flex items-center gap-2">
        <Avatar name={from(row)} picture={row.picture} className="md:size-5 md:text-[8.5px]" />
        <span className={cn('truncate', row.unread && 'font-semibold')}>{from(row)}</span>
        {row.kind === 'news' && <Megaphone aria-label="News" className="size-3.5 shrink-0 text-muted-foreground" />}
        {row.personId !== null && row.kind === 'question' && (
          <Lock aria-label="Private" className="size-3 shrink-0 text-muted-foreground" />
        )}
        <span className="ml-auto shrink-0 text-[13px] text-muted-foreground md:text-xs">{ago(row.lastAt)}</span>
        {row.unread && <i aria-label="Unread" className="size-2 shrink-0 rounded-full bg-brand" />}
      </span>
      <span className={cn('mt-1 block truncate max-md:pl-10', row.unread ? 'font-medium' : 'text-soft')}>
        {row.title}
      </span>
      <span className="block truncate text-[13px] text-muted-foreground max-md:pl-10 md:text-xs">
        {row.course && `${row.course}. `}
        {flat(row.excerpt) || audience(row, user.id)}
      </span>
    </Link>
  );
}

/** Ctrl and Enter sends. What was typed stays until it has arrived. */
function Composer({
  label,
  busy,
  onSend,
  start = '',
  cancel
}: {
  label: string;
  busy: boolean;
  onSend: (text: string, done: () => void) => void;
  start?: string;
  cancel?: () => void;
}) {
  const [text, setText] = useState(start);
  const send = () => {
    if (text.trim() && !busy) onSend(text, () => setText(''));
  };
  return (
    <div className="rounded-xl bg-card p-3 shadow-pop">
      <PictureTextarea
        aria-label={label}
        placeholder={label}
        value={text}
        autoFocus={Boolean(cancel)}
        onChange={event => setText(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            send();
          }
          if (event.key === 'Escape') cancel?.();
        }}
        className="max-h-56 min-h-11 bg-transparent px-1 py-0.5 shadow-none focus-visible:shadow-none md:px-1 md:text-[14px]"
        tools={button => (
          <div className="mt-1.5 flex items-center gap-2">
            {button}
            <span className="text-xs text-muted-foreground max-md:hidden">Markdown and $formulas$ work here</span>
            <span className="ml-auto flex gap-1 max-md:hidden">
              <ModKey />
              <Key>Enter</Key>
            </span>
            {cancel && (
              <Button variant="ghost" onClick={cancel}>
                Cancel
              </Button>
            )}
            <Button className="max-md:flex-1" disabled={!text.trim() || busy} onClick={send}>
              {cancel ? 'Save' : 'Send'}
            </Button>
          </div>
        )}
      />
    </div>
  );
}

function ThreadView({ id, back }: { id: number; back: string }) {
  const user = useUser();
  const navigate = useNavigate();
  const key = [`/threads/${id}`];
  const { data: thread, error, refetch } = useQuery<Thread>({ queryKey: key, refetchInterval: 20_000 });
  const [editing, setEditing] = useState<number | null>(null);
  const [codes, setCodes] = useState<SignInCodes | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const keep = (next: Thread) => {
    client.setQueryData(key, next);
    void refresh('/inbox');
  };
  const count = thread?.posts.length ?? 0;
  const unread = thread?.unread ?? false;
  useEffect(() => {
    if (unread)
      void api
        .post(`/threads/${id}/read`)
        .then(() => refresh('/inbox', `/threads/${id}`))
        .catch(() => undefined);
  }, [id, unread]);
  const before = useRef(0);
  useEffect(() => {
    if (before.current && count > before.current) end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
    before.current = count;
  }, [count]);
  const send = useMutation({
    mutationFn: (body: string) => api.post<Thread>(`/threads/${id}/posts`, { body }),
    onSuccess: keep,
    onError: fail
  });
  const edit = useMutation({
    mutationFn: ({ post, body }: { post: number; body: string }) => api.patch<Thread>(`/posts/${post}`, { body }),
    onSuccess: next => {
      keep(next);
      setEditing(null);
    },
    onError: fail
  });
  const remove = useMutation({
    mutationFn: (post: number) => api.delete<Thread>(`/posts/${post}`),
    onSuccess: keep,
    onError: fail
  });
  const change = useMutation({
    mutationFn: (patch: { open?: boolean; archived?: boolean }) => api.patch<Thread>(`/threads/${id}`, patch),
    onSuccess: keep,
    onError: fail
  });
  const erase = useMutation({
    mutationFn: () => api.delete(`/threads/${id}`),
    onSuccess: () => {
      void refresh('/inbox');
      void navigate(back, { replace: true });
    },
    onError: fail
  });
  const code = useMutation({
    mutationFn: () => api.post<SignInCodes>('/people/codes', { ids: [thread!.personId], days: 1 }),
    onSuccess: made => {
      setCodes(made);
      void refresh('/inbox', '/threads/', '/people', '/overview');
    },
    onError: fail
  });
  if (error)
    return (
      <Page title="Message" back={back}>
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (!thread)
    return (
      <Page title="Message" back={back}>
        <Loading rows={5} />
      </Page>
    );
  const may = !thread.archivedAt && (thread.open || thread.leads) && thread.kind !== 'help';
  return (
    <Page
      title={thread.title}
      back={back}
      plain
      foot
      note={<span className="md:hidden">{audience(thread, user.id)}</span>}
      place={{ courseId: thread.courseId ?? undefined }}
      actions={
        thread.leads ? (
          <>
            <Button
              variant="ghost"
              size="icon"
              title={thread.archivedAt ? 'Take out of the archive' : 'Archive'}
              aria-label={thread.archivedAt ? 'Take out of the archive' : 'Archive'}
              onClick={() => change.mutate({ archived: !thread.archivedAt })}
            >
              {thread.archivedAt ? <ArchiveRestore /> : <Archive />}
            </Button>
            {thread.kind !== 'help' && (
              <Button
                variant="ghost"
                size="icon"
                title={thread.open ? 'Close for answers' : 'Open for answers'}
                aria-label={thread.open ? 'Close for answers' : 'Open for answers'}
                onClick={() => change.mutate({ open: !thread.open })}
              >
                {thread.open ? <LockOpen /> : <Lock />}
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              title="Delete"
              aria-label="Delete"
              onClick={() => {
                if (confirm('Delete this with every answer?')) erase.mutate();
              }}
            >
              <Trash2 />
            </Button>
          </>
        ) : undefined
      }
      panel={{
        title: 'About',
        content: (
          <>
            <Facts
              items={[
                ['Read by', audience(thread, user.id)],
                ['Started by', thread.author ?? 'Somebody who left'],
                ['Started', moment(thread.posts[0]!.createdAt)],
                [
                  'Answers',
                  thread.archivedAt
                    ? 'In the archive'
                    : thread.kind === 'help'
                      ? 'With a code'
                      : thread.open
                        ? 'Everybody who reads it'
                        : 'Only teachers'
                ]
              ]}
            />
            {thread.course && thread.courseId && (
              <Link
                to={`/courses/${thread.courseId}`}
                className="mt-3 flex min-h-9 items-center gap-2 text-soft hover:text-foreground"
              >
                <CourseIcon course={{ icon: thread.icon!, color: thread.color! }} />
                {thread.course}
              </Link>
            )}
            {thread.kind === 'help' && (
              <Link
                to={`/people/${thread.personId}`}
                className="mt-3 flex min-h-9 items-center gap-2 text-soft hover:text-foreground"
              >
                <UserRound className="size-4" />
                {thread.person}
              </Link>
            )}
          </>
        )
      }}
    >
      <ScrollArea className="min-h-0 flex-1 bg-card animate-swap motion-reduce:animate-none">
        <div className="mx-auto max-w-[720px] px-5 pt-5 pb-8 md:px-8 md:pt-7">
          <h2 className="mb-5 text-[21px] leading-7 font-medium tracking-[-0.02em]">{thread.title}</h2>
          <ol className="space-y-7">
            {thread.posts.map(post => (
              <li key={post.id} className="group flex gap-3">
                <Avatar name={post.author ?? '?'} picture={post.picture} className="md:size-7 md:text-[10.5px]" />
                <div className="min-w-0 flex-1">
                  <p className="flex min-h-7 flex-wrap items-center gap-x-2">
                    <span className="font-medium">
                      {[post.title, post.author ?? 'Somebody who left'].filter(Boolean).join(' ')}
                    </span>
                    {post.leads && thread.courseId !== null && <span className="text-muted-foreground">Teacher</span>}
                    <time dateTime={post.createdAt} title={moment(post.createdAt)} className="text-muted-foreground">
                      {ago(post.createdAt)}
                    </time>
                    {post.editedAt && !post.deletedAt && <span className="text-muted-foreground">changed</span>}
                    {!post.deletedAt && editing !== post.id && thread.kind !== 'help' && (
                      <span className="ml-auto flex md:opacity-0 md:transition-opacity md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                        {post.authorId === user.id && (
                          <Button variant="ghost" size="icon" aria-label="Change" onClick={() => setEditing(post.id)}>
                            <PenLine />
                          </Button>
                        )}
                        {(post.authorId === user.id || thread.leads) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Delete this message"
                            onClick={() => remove.mutate(post.id)}
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </span>
                    )}
                  </p>
                  {editing === post.id ? (
                    <div className="mt-1.5">
                      <Composer
                        label="Change your message"
                        start={post.body}
                        busy={edit.isPending}
                        onSend={body => edit.mutate({ post: post.id, body })}
                        cancel={() => setEditing(null)}
                      />
                    </div>
                  ) : post.deletedAt ? (
                    <p className="text-muted-foreground italic">This message was deleted.</p>
                  ) : (
                    <Prose className="text-[15px] text-foreground/90">{post.body}</Prose>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {thread.kind === 'help' && !thread.archivedAt && (
            <Button size="lg" className="mt-7" disabled={code.isPending} onClick={() => code.mutate()}>
              <KeyRound />
              Make a sign-in code
            </Button>
          )}
          <div ref={end} />
        </div>
      </ScrollArea>
      {may ? (
        <div className="mx-auto w-full max-w-[720px] shrink-0 bg-card px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-8 md:pb-5">
          <Composer
            key={id}
            label="Write an answer"
            busy={send.isPending}
            onSend={(body, done) => send.mutate(body, { onSuccess: done })}
          />
        </div>
      ) : (
        thread.kind !== 'help' && (
          <p className="shrink-0 border-t bg-card px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] text-center text-muted-foreground">
            {thread.archivedAt ? 'This is in the archive.' : 'Only teachers can answer here.'}
          </p>
        )
      )}
      {codes && <CodesDialog made={codes} onClose={() => setCodes(null)} />}
    </Page>
  );
}

export function NewMessage({
  open,
  onClose,
  courseId: fixed
}: {
  open: boolean;
  onClose: () => void;
  courseId?: number;
}) {
  const user = useUser();
  const navigate = useNavigate();
  const { data: courses = [] } = useQuery<CourseList>({ queryKey: ['/courses'], enabled: open });
  const mine = courses.filter(course => course.role && (course.current || course.id === fixed));
  const admin = user.role === 'admin' && !fixed;
  const [courseId, setCourseId] = useState<number | null>(null);
  const at = fixed ?? courseId ?? (admin ? null : (mine[0]?.id ?? null));
  const teaches = user.role === 'admin' || mine.find(course => course.id === at)?.role === 'teacher';
  const [to, setTo] = useState<'all' | 'one' | 'teachers'>('all');
  const [people, setPeople] = useState<Picked[]>([]);
  const [form, setForm] = useState({ title: '', body: '', open: true });
  const send = useMutation({
    mutationFn: () =>
      api.post<Thread>(
        '/threads',
        teaches && to === 'all'
          ? { kind: 'news', courseId: at, ...form }
          : {
              kind: 'question',
              courseId: at,
              title: form.title,
              body: form.body,
              private: to === 'teachers',
              personId: to === 'one' ? (people[0]?.id ?? null) : null
            }
      ),
    onSuccess: thread => {
      void refresh('/inbox');
      setForm({ title: '', body: '', open: true });
      setPeople([]);
      onClose();
      void navigate(`/inbox/${thread.id}`);
    },
    onError: fail
  });
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="gap-4 sm:max-w-xl">
        <DialogTitle className="text-[17px] font-semibold">New message</DialogTitle>
        <DialogDescription className="sr-only">Choose who reads it, and write.</DialogDescription>
        {!admin && !fixed && !mine.length ? (
          <p className="text-muted-foreground">You are not in a course of this term yet.</p>
        ) : (
          <>
            {admin ? (
              <p className="text-soft">Everybody in the school can read this.</p>
            ) : (
              !fixed && (
                <Choice
                  label="Course"
                  value={at}
                  onChange={next => {
                    setCourseId(next);
                    setPeople([]);
                  }}
                  items={mine.map(course => ({ value: course.id as number | null, label: course.title }))}
                />
              )
            )}
            {at !== null && (
              <Pills
                label="Who reads it"
                value={to}
                onChange={setTo}
                className="-mx-1"
                items={
                  teaches
                    ? [
                        { value: 'all', label: 'The whole course' },
                        { value: 'one', label: 'One student' }
                      ]
                    : [
                        { value: 'all', label: 'Everybody in the course' },
                        { value: 'teachers', label: 'Only the teachers' }
                      ]
                }
              />
            )}
            {teaches &&
              to === 'one' &&
              (people[0] ? (
                <p className="flex h-11 items-center gap-2.5 rounded-md bg-muted px-3 md:h-9">
                  <Avatar name={people[0].name} picture={people[0].picture} />
                  {people[0].name}
                  <Button variant="ghost" className="ml-auto" onClick={() => setPeople([])}>
                    Change
                  </Button>
                </p>
              ) : (
                <PeoplePicker role="student" picked={people} onChange={next => setPeople(next.slice(-1))} />
              ))}
            <Field label="Title">
              {props => (
                <Input
                  {...props}
                  value={form.title}
                  maxLength={160}
                  onChange={event => setForm({ ...form, title: event.target.value })}
                />
              )}
            </Field>
            <Field label="Message" hint="Markdown and formulas between dollar signs work here.">
              {props => (
                <PictureTextarea
                  {...props}
                  className="max-h-[36dvh] min-h-32"
                  value={form.body}
                  onChange={event => setForm({ ...form, body: event.target.value })}
                />
              )}
            </Field>
            {teaches && to === 'all' && (
              <Toggle
                label={admin ? 'Everybody can answer' : 'Students can answer'}
                checked={form.open}
                onChange={next => setForm({ ...form, open: next })}
              />
            )}
            <Button
              size="lg"
              className="ml-auto flex w-fit"
              disabled={
                !form.title.trim() || !form.body.trim() || send.isPending || (to === 'one' && teaches && !people.length)
              }
              onClick={() => send.mutate()}
            >
              Send
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function InboxPage() {
  useCrowded();
  const phone = usePhone();
  const user = useUser();
  const id = Number(useParams().id) || null;
  const [params, setParams] = useSearchParams();
  const show = params.get('show') === 'archived' ? ('archived' as const) : ('open' as const);
  const [writing, setWriting] = useState(false);
  const { data, error, refetch } = useQuery<Inbox>({ queryKey: [`/inbox?show=${show}`], refetchInterval: 30_000 });
  const [older, setOlder] = useState<Row[]>([]);
  const all = data ? [...data.items, ...older.filter(row => !data.items.some(other => other.id === row.id))] : [];
  const more = useMutation({
    mutationFn: () => api.get<Inbox>(`/inbox?show=${show}&before=${encodeURIComponent(all.at(-1)!.lastAt)}`),
    onSuccess: page => setOlder(old => [...old, ...page.items]),
    onError: fail
  });
  const readAll = useMutation({
    mutationFn: () => api.post('/inbox/read'),
    onSuccess: () => refresh('/inbox', '/threads/'),
    onError: fail
  });
  const suffix = show === 'archived' ? '?show=archived' : '';
  const first = !phone && !id ? (all[0]?.id ?? null) : null;
  const at = id ?? first;
  const tabs = (
    <Pills
      label="Show"
      value={show}
      onChange={next => {
        setOlder([]);
        setParams(next === 'archived' ? { show: 'archived' } : {}, { replace: true });
      }}
      items={[
        { value: 'open', label: 'Inbox' },
        { value: 'archived', label: 'Archive' }
      ]}
    />
  );
  const buttons = (
    <>
      {all.some(row => row.unread) && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Mark everything as read"
          title="Mark everything as read"
          onClick={() => readAll.mutate()}
        >
          <CheckCheck />
        </Button>
      )}
      <Button variant="ghost" size="icon" aria-label="New message" title="New message" onClick={() => setWriting(true)}>
        <PenLine />
      </Button>
    </>
  );
  const empty = (
    <Empty
      title={show === 'archived' ? 'The archive is empty' : 'Nothing here yet'}
      action={show === 'open' && <Button onClick={() => setWriting(true)}>Write something</Button>}
    >
      {show === 'open' &&
        (user.role === 'student'
          ? 'News from your teachers and answers to your questions come here.'
          : user.role === 'teacher'
            ? 'Questions from students come here.'
            : 'People who cannot sign in, and news for the whole school.')}
    </Empty>
  );
  const list = error ? (
    <Failed error={error} retry={refetch} />
  ) : !data ? (
    <Loading />
  ) : !all.length ? (
    empty
  ) : (
    <div className="space-y-0.5 pb-6">
      {all.map(row => (
        <ThreadRow key={row.id} row={row} active={!phone && row.id === at} onRow={suffix} />
      ))}
      {(more.data?.more ?? data.more) && (
        <div className="px-5 pt-2">
          <Button variant="ghost" disabled={more.isPending} onClick={() => more.mutate()}>
            Show older ones
          </Button>
        </div>
      )}
    </div>
  );
  const dialog = <NewMessage open={writing} onClose={() => setWriting(false)} />;
  if (phone)
    return id ? (
      <ThreadView key={id} id={id} back={`/inbox${suffix}`} />
    ) : (
      <Page
        title="Inbox"
        actions={
          <>
            {buttons}
            <AccountButton />
          </>
        }
        toolbar={tabs}
      >
        {list}
        {dialog}
      </Page>
    );
  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <div className="flex w-[286px] shrink-0 flex-col pt-1">
        <div className="flex h-12 shrink-0 items-center pr-3 pl-5">
          <h1 className="text-[14px] font-semibold">Inbox</h1>
          <span className="ml-auto flex">{buttons}</span>
        </div>
        <div className="px-3 pb-2">{tabs}</div>
        <ScrollArea className="min-h-0 flex-1">{list}</ScrollArea>
      </div>
      {at ? (
        <ThreadView key={at} id={at} back="/inbox" />
      ) : (
        <Page title="Inbox">
          <Empty title="Nothing is open">Choose a message on the left, or write one.</Empty>
        </Page>
      )}
      {dialog}
    </div>
  );
}

/** The messages of one course, on its page. */
export function CourseMessages({ courseId, teaches }: { courseId: number; teaches: boolean }) {
  const [writing, setWriting] = useState(false);
  const { data } = useQuery<Inbox>({ queryKey: [`/inbox?courseId=${courseId}`], refetchInterval: 60_000 });
  if (!data) return <Loading className="px-0" />;
  return (
    <>
      <div className="mb-1 flex">
        <Button variant="ghost" className="-ml-4 md:-ml-3.5" onClick={() => setWriting(true)}>
          <PenLine />
          {teaches ? 'Write to the course' : 'Ask something'}
        </Button>
      </div>
      {data.items.length ? (
        <div className="-mx-3 space-y-0.5">
          {data.items.map(row => (
            <ThreadRow key={row.id} row={row} active={false} />
          ))}
        </div>
      ) : (
        <Empty title="Nobody has written yet">
          {teaches ? 'News and questions of this course show up here.' : 'Ask the whole course, or only the teachers.'}
        </Empty>
      )}
      <NewMessage open={writing} onClose={() => setWriting(false)} courseId={courseId} />
    </>
  );
}
