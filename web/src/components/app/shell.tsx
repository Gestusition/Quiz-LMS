'use client';

import { DropdownMenu as DropdownMenuPrimitive } from 'radix-ui';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronsUpDown,
  Activity,
  BookOpen,
  Building2,
  Calendar,
  ChartNoAxesColumn,
  CircleDashed,
  House,
  Inbox as InboxIcon,
  LogOut,
  MessageSquareText,
  Monitor,
  Moon,
  PanelLeft,
  PenLine,
  Search,
  Settings2,
  Sun,
  UserRound,
  Users,
  type LucideIcon
} from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from '@/lib/router';
import { Broken } from './broken';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useMedia, usePhone } from '@/hooks/use-media';
import { useStored } from '@/hooks/use-stored';
import { api, messageOf } from '@/lib/api';
import { restart, useUser } from '@/lib/session';
import { daysFromNow, readDay } from '@/lib/time';
import type { Course, CourseList, User } from '@/lib/types';
import { useMod } from '@/lib/keys';
import { cn } from '@/lib/utils';
import { AssistantProvider, useAssistant } from '@/lib/assistant';
import { AssistantPanel } from './assistant-panel';
import { Glass } from './glass';
import { Avatar, CourseIcon, Key, ModKey, Logo, Ring } from './glyphs';
import { PaletteProvider, usePalette } from './palette';
import { CrowdedContext, PlaceContext, TabsContext, type Place } from './page';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  tab?: string;
}
const NAV: Record<User['role'], NavItem[]> = {
  student: [
    { to: '/', label: 'Home', icon: House, tab: 'Home' },
    { to: '/work', label: 'My work', icon: CircleDashed, tab: 'Work' },
    { to: '/inbox', label: 'Inbox', icon: InboxIcon, tab: 'Inbox' },
    { to: '/calendar', label: 'Calendar', icon: Calendar, tab: 'Calendar' },
    // On a phone there is room for five. Home leads to the grades.
    { to: '/grades', label: 'Grades', icon: ChartNoAxesColumn }
  ],
  teacher: [
    { to: '/', label: 'Today', icon: House, tab: 'Today' },
    { to: '/to-grade', label: 'To grade', icon: PenLine, tab: 'Grade' },
    { to: '/inbox', label: 'Inbox', icon: InboxIcon, tab: 'Inbox' },
    { to: '/calendar', label: 'Calendar', icon: Calendar, tab: 'Calendar' }
  ],
  admin: [
    { to: '/', label: 'Overview', icon: House, tab: 'Overview' },
    { to: '/inbox', label: 'Inbox', icon: InboxIcon, tab: 'Inbox' },
    { to: '/courses', label: 'Courses', icon: BookOpen },
    { to: '/people', label: 'People', icon: Users, tab: 'People' },
    { to: '/school', label: 'School', icon: Building2, tab: 'School' },
    { to: '/activity', label: 'Activity', icon: Activity, tab: 'Activity' },
    { to: '/settings', label: 'Settings', icon: Settings2 }
  ]
};
const SLIDE = { duration: 0.3, ease: [0.32, 0.72, 0, 1] } as const;
const isAt = (path: string, to: string) =>
  to === '/' || to === '/work' ? path === to : path === to || path.startsWith(`${to}/`);

const readTheme = () => {
  try {
    return localStorage.getItem('theme') ?? 'system';
  } catch {
    return 'system';
  }
};
function AccountMenu({ children, side }: { children: React.ReactNode; side: 'top' | 'bottom' | 'right' }) {
  const user = useUser();
  const phone = usePhone();
  const [theme, setTheme] = useState(readTheme);
  const choose = (value: string) => {
    setTheme(value);
    if (value === 'system') localStorage.removeItem('theme');
    else localStorage.setItem('theme', value);
    dispatchEvent(new Event('themechange'));
  };
  const signOut = () =>
    api
      .post('/auth/sign-out')
      .then(restart)
      .catch(error => toast.error(messageOf(error)));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent side={side} align="start" collisionPadding={8} className="w-60">
        <DropdownMenuLabel>
          <span className="block text-foreground">{user.name}</span>
          <span className="font-normal text-muted-foreground">{user.number}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="pb-1 font-normal text-muted-foreground">Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={choose} className="grid grid-cols-3 gap-1 px-1 pb-1">
          {(
            [
              ['system', 'System', Monitor],
              ['dark', 'Dark', Moon],
              ['light', 'Light', Sun]
            ] as const
          ).map(([value, label, Icon]) => (
            <DropdownMenuPrimitive.RadioItem
              key={value}
              value={value}
              onSelect={event => event.preventDefault()}
              className="grid cursor-default justify-items-center gap-1 rounded-md py-2 text-[13px] text-muted-foreground outline-none select-none data-highlighted:bg-accent data-highlighted:text-foreground data-[state=checked]:text-foreground data-[state=checked]:shadow-[inset_0_0_0_1.5px_var(--foreground)] md:text-xs"
            >
              <Icon className="size-4" />
              {label}
            </DropdownMenuPrimitive.RadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/account">
            <UserRound />
            Your account
          </Link>
        </DropdownMenuItem>
        {phone && user.role === 'admin' && (
          <>
            <DropdownMenuItem asChild>
              <Link to="/courses">
                <BookOpen />
                Courses
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/settings">
                <Settings2 />
                Settings
              </Link>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem onSelect={signOut}>
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One row of the menu. The grey field behind it slides to the page that opens, and the icon gives a small jump. */
function NavRow({
  to,
  icon,
  label,
  small,
  active,
  aside
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  small: boolean;
  active: boolean;
  aside?: React.ReactNode;
}) {
  const row = (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      aria-label={small ? (aside ? `${label}, ${aside} new` : label) : undefined}
      className={cn(
        'group relative flex h-[30px] items-center gap-2.5 rounded-md px-2 outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active ? 'font-medium' : 'text-soft hover:text-foreground',
        small && 'mx-auto h-[34px] w-[34px] justify-center px-0'
      )}
    >
      {active && (
        <motion.span layoutId="nav" transition={SLIDE} className="absolute inset-0 -z-10 rounded-md bg-accent" />
      )}
      <span key={String(active)} className={cn('shrink-0', active && 'animate-pop motion-reduce:animate-none')}>
        {icon}
      </span>
      {!small && (
        <>
          <span className="animate-in truncate duration-300 fade-in-0 motion-reduce:animate-none">{label}</span>
          {aside && <span className="ml-auto text-xs font-normal text-muted-foreground">{aside}</span>}
        </>
      )}
      {small && aside && (
        <i aria-hidden className="absolute top-1 right-1 size-2 rounded-full bg-brand ring-2 ring-background" />
      )}
    </Link>
  );
  if (!small) return row;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{row}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

export const weekState = (week: { open: boolean; startsOn: string; endsOn: string }) =>
  daysFromNow(readDay(week.endsOn)) < 0
    ? ('ok' as const)
    : daysFromNow(readDay(week.startsOn)) > 0 || !week.open
      ? ('soon' as const)
      : ('half' as const);

function WeekTree({ courseId, weekId }: { courseId: number; weekId?: number }) {
  const { data } = useQuery<Course>({ queryKey: [`/courses/${courseId}`] });
  if (!data?.weeks.length) return null;
  return (
    <motion.ul
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={SLIDE}
      className="ml-[15px] overflow-hidden"
    >
      {data.weeks.map(week => {
        const active = week.id === weekId;
        const content = (
          <>
            {active && (
              <motion.span
                layoutId="week"
                transition={SLIDE}
                className="absolute inset-y-0 right-0 left-2 -z-10 rounded-md bg-accent"
              />
            )}
            <i aria-hidden className="absolute top-1/2 left-0 h-px w-2 bg-input" />
            <Ring state={weekState(week)} className="md:size-3.5" />
            <span className="truncate">{week.title}</span>
            <span className="ml-auto pr-2 font-mono text-[11.5px] font-normal text-muted-foreground">
              {week.number}
            </span>
          </>
        );
        const look = cn(
          'relative flex h-[30px] items-center gap-2 border-l border-input pl-3.5',
          active ? 'font-medium' : 'text-soft'
        );
        return (
          <li key={week.id}>
            {week.open || data.teaches ? (
              <Link
                to={`/weeks/${week.id}`}
                aria-current={active ? 'page' : undefined}
                className={cn(look, 'hover:text-foreground')}
              >
                {content}
              </Link>
            ) : (
              <span className={cn(look, 'text-muted-foreground')}>{content}</span>
            )}
          </li>
        );
      })}
    </motion.ul>
  );
}

/** How many messages are new. Asked for now and then, so that the number comes by itself. */
const useUnread = () =>
  useQuery<{ count: number }>({ queryKey: ['/inbox/unread'], refetchInterval: 45_000 }).data?.count ?? 0;

function Tools({ small }: { small: boolean }) {
  const show = usePalette();
  const { staff, open, setOpen } = useAssistant();
  const mod = useMod();
  const look = cn(
    'flex h-[30px] w-full items-center gap-2.5 rounded-md px-2 text-soft outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
    small && 'mx-auto h-[34px] w-[34px] justify-center px-0'
  );
  const icon = cn('shrink-0', small ? 'size-[17px]' : 'size-4');
  return (
    <>
      <button
        className={look}
        title={`${mod} K`}
        aria-label={small ? 'Search' : undefined}
        onClick={() => show('search')}
      >
        <Search className={icon} strokeWidth={1.8} />
        {!small && (
          <>
            Search
            <span aria-hidden className="ml-auto flex gap-1">
              <ModKey />
              <Key>K</Key>
            </span>
          </>
        )}
      </button>
      {staff && (
        <button
          className={cn(look, open && 'text-foreground')}
          title={`${mod} /`}
          aria-label={small ? 'Assistant' : undefined}
          aria-pressed={open}
          onClick={() => setOpen(!open)}
        >
          <MessageSquareText className={icon} strokeWidth={1.8} />
          {!small && (
            <>
              Assistant
              <span aria-hidden className="ml-auto flex gap-1">
                <ModKey />
                <Key>/</Key>
              </span>
            </>
          )}
        </button>
      )}
    </>
  );
}

function Sidebar({ place, courses, crowded }: { place: Place; courses: CourseList; crowded: boolean }) {
  const user = useUser();
  const { pathname } = useLocation();
  const unread = useUnread();
  const narrow = useMedia('(max-width: 1023px)');
  const [closed, setClosed] = useStored<boolean>('menu-closed', false);
  // On a crowded page the choice counts only until somebody leaves it.
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (!crowded) setOpened(false);
  }, [crowded]);
  const small = narrow || (crowded ? !opened : closed);
  const current = courses.filter(course => course.current && course.role);
  const toggle = !narrow && (
    <Button
      variant="ghost"
      size="icon"
      aria-label={small ? 'Open the menu' : 'Close the menu'}
      aria-expanded={!small}
      className="aria-expanded:bg-transparent aria-expanded:text-soft aria-expanded:hover:bg-accent"
      onClick={() => (crowded ? setOpened(!opened) : setClosed(!closed))}
    >
      <PanelLeft />
    </Button>
  );
  return (
    <div
      className={cn(
        'shrink-0 overflow-hidden transition-[width] duration-300 ease-panel motion-reduce:transition-none',
        small ? 'w-[52px]' : 'w-[206px]'
      )}
    >
      <div className={cn('flex h-full flex-col px-2 pt-1 pb-2', small ? 'w-[52px]' : 'w-[206px]')}>
        <div className={cn('flex shrink-0 items-center', small ? 'flex-col gap-1 pt-2.5 pb-1' : 'h-12 pl-2')}>
          <Link to="/" aria-label="Quiz LMS">
            <Logo />
          </Link>
          <span className={cn(!small && 'ml-auto')}>{toggle}</span>
        </div>
        <ScrollArea className="-mx-2 min-h-0 flex-1 px-2">
          <div className="mb-2">
            <Tools small={small} />
          </div>
          <nav aria-label="Menu">
            {NAV[user.role].map(({ to, label, icon: Icon }) => (
              <NavRow
                key={to}
                to={to}
                label={label}
                small={small}
                active={isAt(pathname, to)}
                aside={to === '/inbox' && unread > 0 ? unread : undefined}
                icon={<Icon className={small ? 'size-[17px]' : 'size-4'} strokeWidth={1.8} />}
              />
            ))}
            {(current.length > 0 || user.role !== 'admin') &&
              (small ? (
                <i aria-hidden className="mx-auto my-2 block h-px w-5 bg-input" />
              ) : (
                <h2 className="mt-3.5 flex h-7 items-center px-2 text-xs text-muted-foreground">
                  {user.role === 'student' ? 'Courses' : 'Teaching'}
                  {user.role !== 'admin' && (
                    <Link
                      to="/courses"
                      aria-label="All courses, also those of earlier terms"
                      className="ml-auto rounded-sm px-1 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      All
                    </Link>
                  )}
                </h2>
              ))}
            {current.map(course => (
              <div key={course.id}>
                <NavRow
                  to={`/courses/${course.id}`}
                  label={course.title}
                  small={small}
                  icon={<CourseIcon course={course} className={small ? 'size-[17px]' : undefined} />}
                  active={pathname.startsWith(`/courses/${course.id}`) || (small && place.courseId === course.id)}
                />
                <AnimatePresence initial={false}>
                  {!small && place.courseId === course.id && (
                    <WeekTree key="weeks" courseId={course.id} weekId={place.weekId} />
                  )}
                </AnimatePresence>
              </div>
            ))}
          </nav>
        </ScrollArea>
        <AccountMenu side="top">
          <button
            aria-label="Your account"
            className={cn(
              'flex h-9 shrink-0 items-center gap-2.5 rounded-md px-1.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
              small && 'mx-auto w-9 justify-center px-0'
            )}
          >
            <Avatar name={user.name} picture={user.picture} className="md:size-6 md:text-[9.5px]" />
            {!small && (
              <>
                <span className="truncate font-medium">{user.name}</span>
                <ChevronsUpDown aria-hidden className="ml-auto size-3.5 shrink-0 text-muted-foreground" />
              </>
            )}
          </button>
        </AccountMenu>
      </div>
    </div>
  );
}

/** The height of the bar with what is around it. What scrolls behind it gets this much room at its end. */
const BAR = 'calc(5.25rem + max(0.625rem, env(safe-area-inset-bottom)))';
/** A few of our links bend under a lens that goes from one to the next. It comes later, and only to phones. */
const GlassLens = lazy(async () => {
  // The page goes first. Then the glass is made ready, so that the first tap does not have to wait for it.
  await new Promise(done => setTimeout(done, 1200));
  const [lens, { warmGlass }] = await Promise.all([
    import('@/components/liquid-glass/glass-lens'),
    import('@/components/liquid-glass/engine')
  ]);
  await warmGlass();
  return lens;
});

/** The menu of a phone: glass that floats over the page. A finger can tap a place, or pull the lens to it. */
function TabBar() {
  const user = useUser();
  const unread = useUnread();
  const show = usePalette();
  const { pathname } = useLocation();
  const items: (NavItem & { tab?: string })[] = [
    ...NAV[user.role].filter(item => item.tab),
    ...(user.role === 'admin' ? [] : [{ to: '/courses', label: 'Courses', icon: BookOpen, tab: 'Courses' }])
  ];
  const here = items.find(item => isAt(pathname, item.to))?.to ?? null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center gap-2 px-3 pt-8 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
      <Glass className="pointer-events-auto min-w-0 max-w-[460px] flex-1">
        <nav
          aria-label="Menu"
          data-glass-host
          // Holding a link would open the menu of the browser over the lens.
          onContextMenu={event => event.preventDefault()}
          className="relative isolate grid auto-cols-fr grid-flow-col p-1 select-none [-webkit-touch-callout:none]"
        >
          <Suspense>
            <GlassLens value={here} />
          </Suspense>
          {items.map(({ to, tab, icon: Icon }) => {
            const active = to === here;
            return (
              <Link
                key={to}
                to={to}
                data-glass-option
                draggable={false}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex h-[54px] flex-col items-center justify-center gap-1 rounded-full text-[10.5px] leading-3 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring max-[359px]:text-[9.5px]',
                  active ? 'text-foreground' : 'text-soft'
                )}
              >
                {active && (
                  <span
                    aria-hidden
                    data-glass-highlight
                    className="absolute inset-0 rounded-full bg-[#e3e6ea] dark:bg-[#3b3b44] [[data-glass-moving]_&]:opacity-0"
                  />
                )}
                <span className="relative z-20">
                  <Icon className="size-[22px]" strokeWidth={1.9} />
                  {to === '/inbox' && unread > 0 && (
                    <i
                      aria-label={`${unread} new`}
                      className="absolute -top-1 left-3 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] leading-none font-semibold text-white not-italic dark:text-background"
                    >
                      {unread > 99 ? '99+' : unread}
                    </i>
                  )}
                </span>
                <span className="relative z-20">{tab}</span>
              </Link>
            );
          })}
        </nav>
      </Glass>
      <Glass className="pointer-events-auto size-[62px] shrink-0 transition-transform duration-200 ease-panel active:scale-[1.06]">
        <button
          aria-label="Search"
          onClick={() => show('search')}
          className="grid size-full place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Search className="size-[22px]" strokeWidth={1.9} />
        </button>
      </Glass>
    </div>
  );
}

/** The round button with the initials, for the top of the main pages on a phone. */
export function AccountButton() {
  const user = useUser();
  const { staff, setOpen } = useAssistant();
  return usePhone() ? (
    <>
      {staff && (
        <Button variant="ghost" size="icon" aria-label="Assistant" onClick={() => setOpen(true)}>
          <MessageSquareText />
        </Button>
      )}
      <AccountMenu side="bottom">
        <button
          aria-label="Your account"
          className="grid size-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Avatar name={user.name} picture={user.picture} />
        </button>
      </AccountMenu>
    </>
  ) : null;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const phone = usePhone();
  const [place, setPlace] = useState<Place>({});
  const [tabsHidden, hideTabs] = useState(false);
  const [crowded, setCrowded] = useState(false);
  const { data: courses = [] } = useQuery<CourseList>({ queryKey: ['/courses'], staleTime: 60_000 });
  const { pathname } = useLocation();
  const workId = Number(/^\/(?:work|grade)\/(\d+)/.exec(pathname)?.[1]) || undefined;
  const scene = useMemo(
    () => ({ courseId: place.courseId, weekId: /^\/weeks\//.test(pathname) ? place.weekId : undefined, workId }),
    [place, pathname, workId]
  );
  const keep = useMemo(
    () => (next: Place) => setPlace(old => (old.courseId === next.courseId && old.weekId === next.weekId ? old : next)),
    []
  );
  return (
    <MotionConfig reducedMotion="user">
      <PlaceContext value={keep}>
        <AssistantProvider scene={scene}>
          <PaletteProvider>
            <TabsContext value={hideTabs}>
              <CrowdedContext value={setCrowded}>
                <div
                  className="relative flex h-dvh flex-col pt-[env(safe-area-inset-top)] md:flex-row"
                  style={{ '--bar': phone && !tabsHidden ? BAR : '0px' } as React.CSSProperties}
                >
                  {!phone && <Sidebar place={place} courses={courses} crowded={crowded} />}
                  <Broken at={pathname}>{children}</Broken>
                  <AssistantPanel />
                  {phone && !tabsHidden && <TabBar />}
                </div>
              </CrowdedContext>
            </TabsContext>
          </PaletteProvider>
        </AssistantProvider>
      </PlaceContext>
    </MotionConfig>
  );
}
