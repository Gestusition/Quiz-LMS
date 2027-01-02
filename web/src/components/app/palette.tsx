import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  CircleDashed,
  FileInput,
  House,
  Inbox,
  Library,
  MessageSquareText,
  PanelRight,
  PenLine,
  Plus,
  Search,
  Settings2,
  UserRound,
  Users,
  type LucideIcon
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Dialog as Radix } from 'radix-ui';
import { createContext, useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from '@/lib/router';
import { fold } from '../../../../shared/text';
import { Button } from '@/components/ui/button';
import { useSize } from '@/hooks/use-size';
import { useAssistant } from '@/lib/assistant';
import { useUser } from '@/lib/session';
import { due } from '@/lib/time';
import type { CourseList, Found } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Avatar, CourseIcon, Key, ModKey } from './glyphs';
import { Inline } from './prose';
import { Talk } from './talk';
import { KIND } from './work-row';

interface Row {
  id: string;
  group: string;
  title: React.ReactNode;
  aside?: React.ReactNode;
  icon: React.ReactNode;
  to?: string;
  run?: () => void;
}
type Mode = 'search' | 'ask';
const OpenContext = createContext<(mode?: Mode) => void>(() => undefined);
export const usePalette = () => useContext(OpenContext);
const EASE = { duration: 0.28, ease: [0.32, 0.72, 0, 1] } as const;

const PAGES: { to: string; label: string; icon: LucideIcon; words?: string; for: string }[] = [
  { to: '/', label: 'Home', icon: House, words: 'dashboard start', for: 'student' },
  { to: '/work', label: 'My work', icon: CircleDashed, for: 'student' },
  { to: '/', label: 'Today', icon: House, words: 'dashboard home', for: 'teacher' },
  { to: '/', label: 'Overview', icon: House, words: 'dashboard home', for: 'admin' },
  { to: '/inbox', label: 'Inbox', icon: Inbox, words: 'messages news', for: 'student teacher admin' },
  { to: '/calendar', label: 'Calendar', icon: Calendar, for: 'student teacher' },
  { to: '/grades', label: 'Grades', icon: Library, for: 'student' },
  { to: '/to-grade', label: 'To grade', icon: PenLine, for: 'teacher' },
  { to: '/courses', label: 'Courses', icon: Library, for: 'student teacher admin' },
  { to: '/people', label: 'People', icon: Users, words: 'students teachers', for: 'admin' },
  { to: '/school', label: 'School', icon: Library, words: 'terms classes', for: 'admin' },
  { to: '/import', label: 'Read in a table', icon: FileInput, words: 'import csv excel', for: 'admin' },
  { to: '/activity', label: 'Activity', icon: Library, for: 'admin' },
  { to: '/settings', label: 'Settings', icon: Settings2, for: 'admin' },
  {
    to: '/account',
    label: 'Your account',
    icon: UserRound,
    words: 'password picture email devices',
    for: 'student teacher admin'
  }
];
const ROW = 'size-[18px] shrink-0 text-muted-foreground md:size-4';

function useRows(
  query: string,
  go: (mode: Mode, text?: string) => void,
  courses: CourseList
): { rows: Row[]; busy: boolean } {
  const user = useUser();
  const { staff, scene } = useAssistant();
  const q = useDeferredValue(query.trim());
  const { data: found, isFetching } = useQuery<Found>({
    queryKey: [`/search?q=${encodeURIComponent(q)}`],
    enabled: q.length > 1,
    placeholderData: old => old,
    staleTime: 20_000
  });
  const rows = useMemo(() => {
    const list: Row[] = [];
    const fits = (...texts: (string | undefined)[]) => {
      const all = fold(texts.filter(Boolean).join(' '));
      return fold(query)
        .split(/\s+/)
        .every(word => all.includes(word));
    };
    const page = (item: (typeof PAGES)[number], group: string) =>
      list.push({
        id: `p${item.to}`,
        group,
        title: item.label,
        to: item.to,
        icon: <item.icon aria-hidden className={ROW} strokeWidth={1.8} />
      });
    const pages = PAGES.filter(item => item.for.split(' ').includes(user.role));
    const course = (row: { id: number; title: string; icon: string; color: string }, aside?: string) =>
      list.push({
        id: `c${row.id}`,
        group: 'Courses',
        title: row.title,
        aside,
        to: `/courses/${row.id}`,
        icon: <CourseIcon course={row} className="size-[18px] md:size-4" />
      });
    const here = courses.find(row => row.id === scene.courseId);
    const teachesHere = here && (user.role === 'admin' || here.role === 'teacher');
    const actions: Row[] = teachesHere
      ? [
          {
            id: 'a1',
            group: 'Do',
            title: `New question in ${here.title}`,
            to: `/courses/${here.id}/questions/new`,
            icon: <Plus aria-hidden className={ROW} />
          },
          {
            id: 'a2',
            group: 'Do',
            title: `Question bank of ${here.title}`,
            to: `/courses/${here.id}/questions`,
            icon: <Library aria-hidden className={ROW} />
          }
        ]
      : [];
    if (!query.trim()) {
      list.push(...actions);
      for (const row of courses.filter(item => item.current && item.role).slice(0, 6)) course(row);
      pages.slice(0, 6).forEach(item => page(item, 'Go to'));
    } else {
      // As long as the server looks, rows of an older search that no longer fit are left out.
      for (const row of found?.courses ?? courses.filter(item => fits(item.title, item.code)).slice(0, 6))
        if (fits(row.title, row.code)) course(row, row.code);
      for (const row of found?.work ?? [])
        if (fits(row.title)) {
          const Icon = KIND[row.kind].icon;
          list.push({
            id: `w${row.id}`,
            group: 'Work',
            title: row.title,
            aside: [row.course.title, due(row.closesAt)].filter(Boolean).join(', '),
            to: `/work/${row.id}`,
            icon: <Icon aria-hidden className={ROW} strokeWidth={1.8} />
          });
        }
      for (const row of found?.weeks ?? [])
        list.push({
          id: `k${row.id}`,
          group: 'Weeks',
          title: row.title,
          aside: `${row.course.title}, week ${row.number}`,
          to: `/weeks/${row.id}`,
          icon: <Calendar aria-hidden className={ROW} strokeWidth={1.8} />
        });
      for (const row of found?.people ?? [])
        if (fits(row.name, row.number))
          list.push({
            id: `u${row.id}`,
            group: 'People',
            title: row.name,
            aside: row.number,
            to: `/people/${row.id}`,
            icon: (
              <Avatar
                name={row.name}
                picture={row.picture}
                className="size-[22px] text-[9px] md:size-5 md:text-[8.5px]"
              />
            )
          });
      for (const row of found?.questions ?? [])
        if (fits(row.prompt, row.topic))
          list.push({
            id: `q${row.id}`,
            group: 'Questions',
            title: <Inline>{row.prompt}</Inline>,
            aside: row.course.title,
            to: `/questions/${row.id}`,
            icon: <PenLine aria-hidden className={ROW} strokeWidth={1.8} />
          });
      for (const row of found?.messages ?? [])
        list.push({
          id: `m${row.id}`,
          group: 'Messages',
          title: row.title,
          aside: row.course ?? 'School',
          to: `/inbox/${row.id}`,
          icon: <Inbox aria-hidden className={ROW} strokeWidth={1.8} />
        });
      pages.filter(item => fits(item.label, item.words)).forEach(item => page(item, 'Go to'));
      list.push(...actions.filter(row => fits(String(row.title))));
    }
    if (staff)
      list.push({
        id: 'ask',
        group: 'Assistant',
        title: query.trim() ? (
          <>
            Ask: <span className="text-foreground">{query.trim()}</span>
          </>
        ) : (
          'Ask the assistant'
        ),
        run: () => go('ask', query.trim()),
        icon: <MessageSquareText aria-hidden className={ROW} strokeWidth={1.8} />,
        aside: (
          <span className="flex gap-1 max-md:hidden">
            <ModKey />
            <Key>/</Key>
          </span>
        )
      });
    return list;
  }, [query, found, courses, scene.courseId, user.role, staff, go]);
  return { rows, busy: isFetching };
}

function Searching({
  query,
  setQuery,
  go,
  close
}: {
  query: string;
  setQuery: (query: string) => void;
  go: (mode: Mode, text?: string) => void;
  close: () => void;
}) {
  const navigate = useNavigate();
  const { data: courses = [] } = useQuery<CourseList>({ queryKey: ['/courses'], staleTime: 60_000 });
  const { staff } = useAssistant();
  const { rows, busy } = useRows(query, go, courses);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const index = Math.min(at, rows.length - 1);
  const choose = (row: Row | undefined) => {
    if (!row) return;
    if (row.run) row.run();
    else {
      close();
      void navigate(row.to!);
    }
  };
  const move = (to: number) => {
    setAt(to);
    box.current?.querySelector(`[data-row="${to}"]`)?.scrollIntoView({ block: to === 0 ? 'end' : 'nearest' });
  };
  return (
    <>
      <div className="flex h-14 items-center gap-3 border-b px-4 md:h-[52px]">
        <Search
          aria-hidden
          className={cn('size-[18px] shrink-0 text-muted-foreground transition-opacity', busy && 'animate-pulse')}
        />
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="found"
          aria-activedescendant={rows[index] && `found-${rows[index].id}`}
          aria-label="Search"
          value={query}
          placeholder="Search everything"
          autoComplete="off"
          spellCheck={false}
          className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted-foreground md:text-[15px]"
          onChange={event => {
            const text = event.target.value;
            setAt(0);
            if (staff && /^\/ai\s$/i.test(text)) {
              setQuery('');
              go('ask');
            } else setQuery(text);
          }}
          onKeyDown={event => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              move((index + 1) % rows.length);
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              move((index - 1 + rows.length) % rows.length);
            } else if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (staff && /^\/ai$/i.test(query.trim())) {
                setQuery('');
                go('ask');
              } else choose(rows[index]);
            }
          }}
        />
      </div>
      <div
        ref={box}
        id="found"
        role="listbox"
        aria-label="Found"
        className="max-h-[min(430px,58dvh)] overflow-y-auto overscroll-contain p-2 [scrollbar-color:var(--thumb)_transparent] [scrollbar-width:thin]"
      >
        {rows.map((row, position) => (
          <div key={row.id}>
            {row.group !== rows[position - 1]?.group && (
              <p
                aria-hidden
                className={cn(
                  'px-2.5 pb-1 text-[13px] text-muted-foreground md:text-xs',
                  position === 0 ? 'pt-1' : 'pt-3'
                )}
              >
                {row.group}
              </p>
            )}
            <div
              id={`found-${row.id}`}
              data-row={position}
              role="option"
              aria-selected={position === index}
              onPointerMove={() => {
                if (position !== index) setAt(position);
              }}
              onClick={() => choose(row)}
              className={cn(
                'relative flex h-12 cursor-pointer items-center gap-3 rounded-md px-2.5 md:h-[38px]',
                position !== index && 'text-soft'
              )}
            >
              {position === index && (
                <motion.span
                  layoutId="found"
                  transition={{ duration: 0.12 }}
                  className="absolute inset-0 -z-10 rounded-md bg-accent"
                />
              )}
              {row.icon}
              <span className="min-w-0 flex-1 truncate">{row.title}</span>
              {row.aside && (
                <span className="max-w-[45%] shrink-0 truncate text-[13px] text-muted-foreground md:text-xs">
                  {row.aside}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
      <footer className="hidden h-10 items-center gap-4 border-t px-4 text-xs text-muted-foreground md:flex">
        <span className="flex items-center gap-1">
          <Key>↑</Key>
          <Key>↓</Key>choose
        </span>
        <span className="flex items-center gap-1">
          <Key>Enter</Key>open
        </span>
        <span className="flex items-center gap-1">
          <Key>Esc</Key>close
        </span>
        {staff && (
          <span className="ml-auto">
            Type <b className="font-medium text-soft">/ai</b> to ask
          </span>
        )}
      </footer>
    </>
  );
}

/** One window for finding and for asking. It changes its size between the two instead of opening a second one. */
export function PaletteProvider({ children }: { children: React.ReactNode }) {
  const assistant = useAssistant();
  const { staff, say, setOpen: setPanel, answer, title, fresh, talk } = assistant;
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>('search');
  const [query, setQuery] = useState('');
  const [inner, { height }] = useSize<HTMLDivElement>();
  const show = useCallback(
    (next: Mode = 'search') => {
      setMode(next === 'ask' && staff ? 'ask' : 'search');
      setQuery('');
      setOpen(true);
    },
    [staff]
  );
  const go = useCallback(
    (next: Mode, text?: string) => {
      setMode(next);
      if (text) void say(text);
    },
    [say]
  );
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'k') {
        event.preventDefault();
        if (open && mode === 'search') setOpen(false);
        else show('search');
      }
      // On many keyboards the slash needs Shift, so the place of the key counts as well.
      else if (staff && (key === '/' || event.code === 'Slash' || (key === '7' && event.shiftKey))) {
        event.preventDefault();
        if (open && mode === 'ask') setOpen(false);
        else show('ask');
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open, mode, show, staff]);
  return (
    <OpenContext value={show}>
      {children}
      <Radix.Root open={open} onOpenChange={setOpen}>
        <Radix.Portal>
          <Radix.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px] duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
          <Radix.Content
            aria-describedby={undefined}
            onEscapeKeyDown={event => {
              if (mode === 'ask' && !answer) {
                event.preventDefault();
                setMode('search');
              }
            }}
            className={cn(
              'fixed top-[max(1rem,env(safe-area-inset-top))] left-1/2 isolate z-50 w-[calc(100%-1.5rem)] -translate-x-1/2 overflow-hidden rounded-2xl bg-popover shadow-pop transition-[max-width] duration-300 ease-panel outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-97 data-closed:animate-out data-closed:duration-150 data-closed:fade-out-0 data-closed:zoom-out-97 motion-reduce:transition-none md:top-[13dvh]',
              mode === 'ask' ? 'max-w-[720px]' : 'max-w-[600px]'
            )}
          >
            <Radix.Title className="sr-only">{mode === 'ask' ? 'Ask the assistant' : 'Search'}</Radix.Title>
            <motion.div initial={false} animate={{ height: height || 'auto' }} transition={EASE}>
              <div ref={inner}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {mode === 'search' ? (
                    <motion.div
                      key="search"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <Searching query={query} setQuery={setQuery} go={go} close={() => setOpen(false)} />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="ask"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className={cn('flex flex-col', (talk.length > 0 || answer) && 'h-[min(640px,76dvh)]')}
                    >
                      <header className="flex h-12 shrink-0 items-center gap-1 border-b pr-2 pl-2">
                        <Button variant="ghost" onClick={() => setMode('search')}>
                          <ArrowLeft />
                          Search
                        </Button>
                        <p className="min-w-0 flex-1 truncate text-center font-medium">{title || 'Assistant'}</p>
                        <Button variant="ghost" size="icon" aria-label="New talk" title="New talk" onClick={fresh}>
                          <Plus />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Move it to the side"
                          title="Move it to the side"
                          onClick={() => {
                            setOpen(false);
                            setPanel(true);
                          }}
                        >
                          <PanelRight />
                        </Button>
                      </header>
                      <Talk wide autoFocus />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </Radix.Content>
        </Radix.Portal>
      </Radix.Root>
    </OpenContext>
  );
}
