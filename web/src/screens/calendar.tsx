'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from '@/lib/router';
import { SWAP } from '@/components/app/motion';
import { Pills } from '@/components/app/field';
import { Ring } from '@/components/app/glyphs';
import { Page } from '@/components/app/page';
import { AccountButton } from '@/components/app/shell';
import { RING, STATE } from '@/components/app/work-row';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { usePhone } from '@/hooks/use-media';
import { addDays, clock, due, mondayOf, month, span, writeDay } from '@/lib/time';
import type { CalendarPage } from '@/lib/types';
import { cn } from '@/lib/utils';

const HOUR = 46;
const [FIRST, LAST] = [7, 23];
const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours! * 60 + minutes!;
};
const top = (minutes: number) => Math.max(0, (minutes / 60 - FIRST) * HOUR);

interface Block {
  id: string;
  to: string;
  title: string;
  text: string;
  note: string;
  color: string;
  from: number;
  until: number;
  soft: boolean;
}
type Data = CalendarPage;

const TINT: Record<string, string> = {
  teal: 'var(--teal)',
  orange: 'var(--orange)',
  violet: 'var(--violet)',
  green: 'var(--green)',
  blue: 'var(--blue)',
  pink: 'var(--pink)',
  amber: 'var(--amber)',
  slate: 'var(--slate)'
};

/** What happens on one day: lectures, and quizzes that open and close on that day. The rest is due at some time of it. */
function dayOf(data: Data | undefined, date: Date) {
  const day = writeDay(date);
  const course = (id: number) => data?.courses.find(row => row.id === id);
  const blocks: Block[] = (data?.lectures ?? [])
    .filter(lecture => lecture.date === day)
    .map(lecture => ({
      id: lecture.id,
      to: lecture.week ? `/weeks/${lecture.week.id}` : `/courses/${lecture.course.id}`,
      title: lecture.kind === 'lab' ? 'Lab' : 'Lecture',
      text: lecture.course.title,
      note: lecture.room,
      color: TINT[lecture.course.color] ?? 'var(--teal)',
      from: minutesOf(lecture.startsAt),
      until: minutesOf(lecture.endsAt),
      soft: false
    }));
  const dueToday: Data['work'] = [];
  for (const item of data?.work ?? []) {
    if (!item.closesAt || writeDay(new Date(item.closesAt)) !== day) continue;
    if (item.kind === 'quiz' && item.opensAt && writeDay(new Date(item.opensAt)) === day) {
      blocks.unshift({
        id: `w${item.id}`,
        to: `/work/${item.id}`,
        title: item.title,
        text: `${clock(item.opensAt)} to ${clock(item.closesAt)}`,
        note: '',
        color: TINT[course(item.courseId)?.color ?? 'teal']!,
        from: minutesOf(clock(item.opensAt)),
        until: minutesOf(clock(item.closesAt)),
        soft: true
      });
    } else dueToday.push(item);
  }
  return { blocks, due: dueToday };
}

/** Lectures that overlap stand side by side. A long quiz lies behind them. */
function DayColumn({ blocks, today }: { blocks: Block[]; today: boolean }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const solid = blocks.filter(block => !block.soft);
  return (
    <>
      {Array.from({ length: LAST - FIRST }, (_, index) => (
        <i key={index} aria-hidden className="absolute inset-x-0 h-px bg-border" style={{ top: (index + 1) * HOUR }} />
      ))}
      {blocks.map(block => {
        const same = solid.filter(other => other.from < block.until && other.until > block.from);
        const lane = block.soft ? 0 : same.indexOf(block);
        const behind =
          !block.soft && blocks.some(other => other.soft && other.from < block.until && other.until > block.from);
        const [start, width] = block.soft
          ? [0, 100]
          : behind
            ? [34, 66]
            : [(lane * 100) / same.length, 100 / same.length];
        const height = Math.max(22, ((block.until - block.from) / 60) * HOUR - 3);
        return (
          <Link
            key={block.id}
            to={block.to}
            className="absolute overflow-hidden rounded-md px-2 py-1.5 text-[13.5px] leading-[18px] outline-none transition-[filter] hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring md:text-xs md:leading-4 dark:hover:brightness-125"
            style={{
              top: top(block.from) + 1,
              height,
              left: `calc(${start}% + 3px)`,
              width: `calc(${width}% - 6px)`,
              background: `color-mix(in srgb, ${block.color} ${block.soft ? 9 : 15}%, var(--card))`,
              boxShadow: `${behind ? '0 0 0 2px var(--card), ' : ''}inset 2.5px 0 0 ${block.color}${block.soft ? `, inset 0 0 0 1px color-mix(in srgb, ${block.color} 35%, transparent)` : ''}`
            }}
          >
            <span
              className="block truncate font-medium"
              style={{ color: `color-mix(in srgb, ${block.color} 75%, var(--foreground))` }}
            >
              {block.title}
            </span>
            {height > 36 && <span className="block truncate text-soft">{block.text}</span>}
            {height > 54 && <span className="block truncate text-soft">{block.note}</span>}
          </Link>
        );
      })}
      {today && (
        <i
          aria-hidden
          className="pointer-events-none absolute inset-x-0 z-10 h-[1.5px] bg-now before:absolute before:-top-[3px] before:-left-1 before:size-2 before:rounded-full before:bg-now"
          style={{ top: top(now.getHours() * 60 + now.getMinutes()) }}
        />
      )}
    </>
  );
}

const Hours = () => (
  <div className="w-[54px] shrink-0">
    {Array.from({ length: LAST - FIRST }, (_, index) => (
      <div key={index} className="relative" style={{ height: HOUR }}>
        {index > 0 && (
          <span className="absolute -top-2 right-2.5 text-[11px] leading-4 text-muted-foreground">
            {String(FIRST + index).padStart(2, '0')}:00
          </span>
        )}
      </div>
    ))}
  </div>
);

function MonthView({ start, data, selected }: { start: Date; data?: Data; selected: Date }) {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="grid grid-cols-7">
        {Array.from({ length: 42 }, (_, index) => addDays(start, index)).map(date => {
          const { blocks, due: items } = dayOf(data, date);
          const quizzes = blocks.filter(block => block.soft);
          const today = writeDay(date) === writeDay(new Date());
          return (
            <div
              key={writeDay(date)}
              className={cn(
                'min-h-[112px] border-r border-b p-1.5 [&:nth-child(7n)]:border-r-0',
                date.getMonth() !== selected.getMonth() && 'bg-muted/60 text-muted-foreground'
              )}
            >
              <span
                className={cn(
                  'grid size-6 place-items-center rounded-full',
                  today && 'bg-primary font-semibold text-primary-foreground'
                )}
              >
                {date.getDate()}
              </span>
              {[
                ...quizzes.map(block => ({ key: block.id, to: block.to, title: block.title, state: null })),
                ...items.map(item => ({
                  key: String(item.id),
                  to: `/work/${item.id}`,
                  title: item.title,
                  state: item.state
                }))
              ]
                .slice(0, 4)
                .map(row => (
                  <Link
                    key={row.key}
                    to={row.to}
                    className="mt-0.5 flex h-5 items-center gap-1.5 rounded-sm px-1 text-xs hover:bg-accent"
                  >
                    {row.state && <Ring state={RING[row.state]} label={STATE[row.state]} className="md:size-3" />}
                    <span className="truncate">{row.title}</span>
                  </Link>
                ))}
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
}

export function CalendarPageView() {
  const phone = usePhone();
  const [view, setView] = useState<'week' | 'month'>('week');
  const [date, setDate] = useState(() => new Date());
  const scroller = useRef<HTMLDivElement>(null);
  const monday = mondayOf(date);
  const monthStart = mondayOf(new Date(date.getFullYear(), date.getMonth(), 1));
  const [from, to] = view === 'week' || phone ? [monday, addDays(monday, 6)] : [monthStart, addDays(monthStart, 41)];
  const { data } = useQuery<Data>({
    queryKey: [`/my/calendar?from=${writeDay(from)}&to=${writeDay(to)}`],
    placeholderData: old => old
  });
  useEffect(() => {
    // On a phone the work of the day stands above the hours, and has to be seen first.
    scroller.current?.scrollTo({ top: phone ? 0 : HOUR * 1.5 });
  }, [view, phone]);
  const days = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  const today = writeDay(new Date());
  const move = (by: number) =>
    setDate(view === 'week' || phone ? addDays(date, 7 * by) : new Date(date.getFullYear(), date.getMonth() + by, 1));
  const arrows = (
    <>
      <Button variant="secondary" onClick={() => setDate(new Date())}>
        Today
      </Button>
      <Button variant="ghost" size="icon" aria-label="Before" onClick={() => move(-1)}>
        <ChevronLeft />
      </Button>
      <Button variant="ghost" size="icon" aria-label="After" onClick={() => move(1)}>
        <ChevronRight />
      </Button>
    </>
  );

  if (phone) {
    const { blocks, due: items } = dayOf(data, date);
    // The way back is only there for somebody who has gone somewhere.
    const away = writeDay(date) !== today;
    return (
      <Page
        title={away ? date.toLocaleDateString('en-GB', { month: 'short' }) : month(date).split(' ')[0]!}
        plain
        actions={
          <>
            {away && (
              <Button variant="secondary" onClick={() => setDate(new Date())}>
                Today
              </Button>
            )}
            <AccountButton />
          </>
        }
      >
        <div className="flex shrink-0 items-end border-b px-1 pb-1">
          <Button variant="ghost" size="icon" className="w-8 shrink-0" aria-label="Before" onClick={() => move(-1)}>
            <ChevronLeft />
          </Button>
          <div className="grid min-w-0 flex-1 grid-cols-7">
            {days.map(day => {
              const marks = dayOf(data, day);
              const on = writeDay(day) === writeDay(date);
              return (
                <button
                  key={writeDay(day)}
                  aria-pressed={on}
                  onClick={() => setDate(day)}
                  className="flex flex-col items-center gap-1.5 pb-2"
                >
                  <span className="text-xs text-muted-foreground">{'MTWTFSS'[(day.getDay() || 7) - 1]}</span>
                  <span
                    className={cn(
                      'grid size-9 place-items-center rounded-full text-base max-[359px]:size-8 font-medium',
                      on ? 'bg-primary text-primary-foreground' : writeDay(day) === today && 'text-now'
                    )}
                  >
                    {day.getDate()}
                  </span>
                  <span className="flex h-1 gap-[3px]">
                    {Array.from({ length: Math.min(3, marks.blocks.length + marks.due.length) }, (_, index) => (
                      <i key={index} className="size-1 rounded-full bg-muted-foreground" />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <Button variant="ghost" size="icon" className="w-8 shrink-0" aria-label="After" onClick={() => move(1)}>
            <ChevronRight />
          </Button>
        </div>
        <ScrollArea viewportRef={scroller} className="min-h-0 flex-1 bg-card">
          {items.map(item => (
            <Link key={item.id} to={`/work/${item.id}`} className="flex h-[54px] items-center gap-3 border-b px-5">
              <Ring state={item.state ? RING[item.state] : 'todo'} />
              <span className="truncate font-medium">{item.title}</span>
              <span className="ml-auto text-[14px] text-muted-foreground">{clock(item.closesAt!)}</span>
            </Link>
          ))}
          <div className="flex pr-4">
            <Hours />
            <div className="relative flex-1">
              <DayColumn blocks={blocks} today={writeDay(date) === today} />
            </div>
          </div>
        </ScrollArea>
      </Page>
    );
  }
  return (
    <Page
      title={view === 'week' ? span(writeDay(monday), writeDay(addDays(monday, 6))) : month(date)}
      plain
      actions={
        <>
          {arrows}
          <Pills
            label="View"
            value={view}
            onChange={setView}
            items={[
              { value: 'week', label: 'Week' },
              { value: 'month', label: 'Month' }
            ]}
            className="ml-2"
          />
        </>
      }
    >
      <div key={view} className={cn('flex min-h-0 flex-1 flex-col', SWAP)}>
        {view === 'month' ? (
          <MonthView start={monthStart} data={data} selected={date} />
        ) : (
          <>
            <div className="grid shrink-0 grid-cols-[54px_repeat(7,minmax(0,1fr))] border-b">
              <span />
              {days.map(day => (
                <div
                  key={writeDay(day)}
                  className={cn(
                    'flex h-10 items-center gap-1.5 border-l px-2.5',
                    writeDay(day) === today ? 'font-semibold' : 'text-muted-foreground'
                  )}
                >
                  {day.toLocaleDateString('en-GB', { weekday: 'short' })}
                  <span
                    className={cn(
                      writeDay(day) === today &&
                        'grid size-6 place-items-center rounded-full bg-primary text-primary-foreground'
                    )}
                  >
                    {day.getDate()}
                  </span>
                </div>
              ))}
              <span className="border-t pt-2.5 pl-3 text-[11.5px] text-muted-foreground">Due</span>
              {days.map(day => (
                <div key={writeDay(day)} className="min-h-10 min-w-0 space-y-1 border-t border-l p-1.5">
                  {dayOf(data, day).due.map(item => (
                    <Link
                      key={item.id}
                      to={`/work/${item.id}`}
                      title={`${item.title}, ${due(item.closesAt)}`}
                      className="flex h-6 items-center gap-1.5 rounded-md px-1.5 text-xs shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted"
                    >
                      <Ring state={item.state ? RING[item.state] : 'todo'} className="md:size-3" />
                      <span className="truncate">{item.title}</span>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
            <ScrollArea viewportRef={scroller} className="min-h-0 flex-1">
              <div className="flex">
                <Hours />
                <div className="grid flex-1 grid-cols-7">
                  {days.map((day, index) => (
                    <div
                      key={writeDay(day)}
                      className={cn('relative border-l', index > 4 && 'bg-muted/50')}
                      style={{ height: (LAST - FIRST) * HOUR }}
                    >
                      <DayColumn blocks={dayOf(data, day).blocks} today={writeDay(day) === today} />
                    </div>
                  ))}
                </div>
              </div>
            </ScrollArea>
          </>
        )}
      </div>
    </Page>
  );
}
