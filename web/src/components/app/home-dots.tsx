import { useState } from 'react';
import { useShort } from '@/hooks/use-media';
import { useSize } from '@/hooks/use-size';
import { readDay, shortDay, weekday } from '@/lib/time';
import { cn } from '@/lib/utils';

/** Charts made of dots, in the manner of the drawings of the courses. Every dot stands for something that was counted. */

const NICE = [1, 2, 3, 4, 5, 10, 15, 20, 30, 50, 100, 200, 500, 1000, 2000, 5000];
/** How many things one dot has to stand for, so that the highest column still fits. */
export const unitFor = (most: number, room: number) =>
  NICE.find(unit => Math.ceil(most / unit) <= room) ?? Math.ceil(most / room);
const dotsFor = (value: number, unit: number) => (value > 0 ? Math.max(1, Math.round(value / unit)) : 0);

/** A column of dots is one line: dashes without a length, with round ends. That is much faster than many circles. */
const Column = ({
  x,
  from,
  count,
  step,
  size,
  className
}: {
  x: number;
  from: number;
  count: number;
  step: number;
  size: number;
  className: string;
}) =>
  count > 0 && (
    <path
      d={`M${x.toFixed(2)} ${from.toFixed(2)}v${(-(count - 1) * step - 0.01).toFixed(2)}`}
      strokeDasharray={`0 ${step}`}
      strokeWidth={size}
      strokeLinecap="round"
      fill="none"
      className={className}
    />
  );
/** What is still to come: rings in place of dots. */
const Rings = (props: Omit<React.ComponentProps<typeof Column>, 'className'>) => (
  <>
    <Column {...props} className="stroke-faint" />
    <Column {...props} size={Math.max(0.5, props.size - 2)} className="stroke-background md:stroke-card" />
  </>
);

export interface DayOfDots {
  day: string;
  value: number;
  /** Stands on top of the value in red. */
  bad?: number;
  /** Expected, and not there yet. */
  soon?: number;
  /** Belongs to the time that somebody looks at. The others are grey. */
  on: boolean;
}

/**
 * One column for each day, over the whole width. The day under the pointer, the finger or the arrow keys is written out
 * next to it.
 */
export function DayDots({
  days,
  today,
  unit: word,
  label,
  note,
  about
}: {
  days: DayOfDots[];
  today: string;
  /** One of them, and many: "piece of work", "pieces of work". */
  unit: [string, string];
  label: string;
  /** Replaces the line that says what a dot is. */
  note?: string;
  about: (day: string) => React.ReactNode;
}) {
  const [box, { width, height }] = useSize<HTMLDivElement>();
  const [at, setAt] = useState<number | null>(null);
  const phone = width < 640;
  const [axis, top] = [phone ? 24 : 28, 26];
  // On a phone the page has no frame, so the chart keeps the distance to the edge that the text has.
  const edge = phone ? 18 : 0;
  const pitch = (width - 2 * edge) / days.length;
  // A low chart gets smaller dots, so that high and low days still look different.
  const step = Math.min(
    8.4,
    Math.max(6.3, (height - axis - top) / 22),
    Math.max(2.6, pitch * (days.length > 60 && phone ? 1 : 0.8))
  );
  const size = step * 0.76;
  const base = height - axis - size / 2 - 2;
  const room = Math.max(6, Math.floor((base - top) / step));
  // One or two days that stand out far would press all others flat. They get a gap and their number instead.
  const sums = days.map(day => day.value + (day.bad ?? 0) + (day.soon ?? 0)).sort((a, b) => b - a);
  const usual = (sums[2] ?? 0) * 1.5;
  const most = Math.max(1, usual > 0 && sums[0]! > usual ? usual : sums[0]!);
  const unit = unitFor(most, room);
  const now = days.findIndex(day => day.day === today);
  const middle = (index: number) => edge + (index + 0.5) * pitch;
  // Names of months, as long as they do not run into each other, into today or into the edge.
  const names = days
    .map((day, index) => ({
      index,
      text: readDay(day.day).toLocaleDateString('en-GB', { month: 'long' }),
      day: day.day
    }))
    .filter(({ day, index }) => day.endsWith('-01') && Math.abs(middle(index) - middle(now)) > 74)
    .filter(({ index }) => middle(index) > 40 && middle(index) < width - 90);
  const chosen = at === null ? null : days[at];
  const find = (event: React.PointerEvent) => {
    const { left } = event.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(days.length - 1, Math.floor((event.clientX - left - edge) / pitch))));
  };
  const describe = (day: DayOfDots) =>
    `${weekday(readDay(day.day))} ${shortDay(readDay(day.day))}: ${day.value} ${day.value === 1 ? word[0] : word[1]}`;
  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={days.length - 1}
      aria-valuenow={at ?? now}
      aria-valuetext={describe(days[at ?? now] ?? days[0]!)}
      className="relative h-[172px] touch-pan-y outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:h-[264px] lg:h-auto lg:min-h-0 lg:flex-1"
      onPointerMove={find}
      onPointerDown={find}
      onPointerLeave={() => setAt(null)}
      onBlur={() => setAt(null)}
      onKeyDown={event => {
        const by = { ArrowLeft: -1, ArrowRight: 1, PageUp: 7, PageDown: -7 }[event.key];
        if (event.key === 'Escape') setAt(null);
        if (!by) return;
        event.preventDefault();
        setAt(Math.max(0, Math.min(days.length - 1, (at ?? now) + by)));
      }}
    >
      {width > 0 && height > 0 && (
        <>
          <svg aria-hidden width={width} height={height} className="absolute inset-0 block">
            {at !== null && (
              <line x1={middle(at)} x2={middle(at)} y1={4} y2={base + size} className="stroke-faint" strokeWidth={1} />
            )}
            {days.map((day, index) => {
              const all = [day.value, day.bad ?? 0, day.soon ?? 0].map(value => dotsFor(value, unit)) as [
                number,
                number,
                number
              ];
              const over = all[0] + all[1] + all[2] > room;
              // What goes over the edge is taken from the top: first from what is still to come.
              const full = Math.min(all[0], over ? room - 2 : room);
              const bad = Math.min(all[1], (over ? room - 2 : room) - full);
              const soon = over ? room - 2 - full - bad : all[2];
              const total = day.value + (day.bad ?? 0) + (day.soon ?? 0);
              const shared = { x: middle(index), step, size };
              return (
                <g
                  key={day.day}
                  className="animate-rise motion-reduce:animate-none"
                  style={{ animationDelay: `${(index / days.length) * 420}ms` }}
                >
                  {!full && !bad && !soon && (
                    <circle cx={middle(index)} cy={base} r={Math.min(1.1, size / 3)} className="fill-thumb" />
                  )}
                  <Column
                    {...shared}
                    from={base}
                    count={full}
                    className={day.day === today ? 'stroke-now' : day.on ? 'stroke-brand' : 'stroke-thumb'}
                  />
                  <Column
                    {...shared}
                    from={base - full * step}
                    count={bad}
                    className={day.on ? 'stroke-now' : 'stroke-faint'}
                  />
                  <Rings {...shared} from={base - (full + bad) * step} count={soon} />
                  {over && (
                    <>
                      {all[2] ? (
                        <Rings {...shared} from={base - (room - 1) * step} count={1} />
                      ) : (
                        <Column
                          {...shared}
                          from={base - (room - 1) * step}
                          count={1}
                          className={day.day === today ? 'stroke-now' : day.on ? 'stroke-brand' : 'stroke-thumb'}
                        />
                      )}
                      <text
                        x={middle(index)}
                        y={base - (room - 1) * step - size / 2 - 5}
                        textAnchor="middle"
                        className="fill-muted-foreground text-[11px]"
                      >
                        {total.toLocaleString('en-GB')}
                      </text>
                    </>
                  )}
                </g>
              );
            })}
          </svg>
          <p className="pointer-events-none absolute top-0 left-5 text-[13px] text-muted-foreground md:left-7 md:text-xs">
            {note && `${note} `}
            {unit === 1 ? `Each dot is one ${word[0]}.` : `Each dot is ${unit} ${word[1]}.`}
          </p>
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-5 text-[13px] text-muted-foreground md:text-xs">
            {names.map(({ index, text }) => (
              <span key={index} className="absolute -translate-x-1/2" style={{ left: middle(index) }}>
                {text}
              </span>
            ))}
            {!names.some(({ index }) => middle(index) < 150) && middle(now) > 150 && (
              <span className="absolute left-5 md:left-7">{shortDay(readDay(days[0]!.day))}</span>
            )}
            {now >= 0 && (
              <span
                className="absolute font-medium whitespace-nowrap text-destructive"
                style={middle(now) > width - 44 ? { right: 20 } : { left: middle(now), transform: 'translateX(-50%)' }}
              >
                Today
              </span>
            )}
            {width - middle(now) > 130 && (
              <span className="absolute right-5 md:right-7">{shortDay(readDay(days.at(-1)!.day))}</span>
            )}
          </div>
          {chosen && (
            <div
              className="pointer-events-none absolute top-1 z-10 w-max max-w-[240px] min-w-[168px] rounded-[10px] bg-popover px-3.5 py-2.5 shadow-[0_0_0_1px_var(--border),0_12px_28px_-10px_rgb(0_0_0/0.22)]"
              style={middle(at!) > width / 2 ? { right: width - middle(at!) + 11 } : { left: middle(at!) + 11 }}
            >
              {about(chosen.day)}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Everybody in a quiz that runs: done, writing, without a connection, and not there yet. */
export function CrowdDots({
  handedIn,
  writing,
  lost,
  notStarted,
  className
}: {
  handedIn: number;
  writing: number;
  lost: number;
  notStarted: number;
  className?: string;
}) {
  const [box, { width }] = useSize<HTMLDivElement>();
  const all = handedIn + writing + lost + notStarted;
  // A few too many for one row stand a little closer, so that no two of them fall into the next one.
  const pitch = all * 14 - 4.6 > width && all * 10.5 <= width ? width / all : 14;
  const row = Math.max(1, Math.floor((width + pitch / 3) / pitch));
  // Three rows at most.
  const unit = unitFor(all, row * 3);
  const dots = [
    ...Array<string>(dotsFor(handedIn, unit)).fill('bg-thumb'),
    ...Array<string>(dotsFor(writing, unit)).fill('bg-foreground'),
    ...Array<string>(dotsFor(lost, unit)).fill('bg-now'),
    ...Array<string>(dotsFor(notStarted, unit)).fill('shadow-[inset_0_0_0_1.2px_var(--thumb)]')
  ];
  return (
    <div ref={box} aria-hidden className={cn('flex min-h-[9.4px] flex-wrap', className)} style={{ gap: pitch * 0.33 }}>
      {width > 0 &&
        dots.map((color, index) => (
          <i
            key={index}
            className={cn('shrink-0 rounded-full transition-colors duration-500', color)}
            style={{ width: pitch * 0.67, height: pitch * 0.67 }}
          />
        ))}
    </div>
  );
}

/** One dot for each week of a course. */
export const WeekDots = ({ now, all, className }: { now: number; all: number; className?: string }) => (
  <span aria-hidden className={cn('flex items-center', 'gap-[3px]', className)}>
    {Array.from({ length: all }, (_, index) => (
      <i
        key={index}
        className={cn(
          'shrink-0 rounded-full',
          all > 24 ? 'size-[4px]' : 'size-[7px]',
          index < now - 1 ? 'bg-brand' : index === now - 1 ? 'bg-now' : 'shadow-[inset_0_0_0_1.2px_var(--thumb)]'
        )}
      />
    ))}
  </span>
);

export const PASS = 50;
/** Where the students of a course stand between 0 and 100. */
export function StandingDots({ students }: { students: { id: number; name: string; percent: number | null }[] }) {
  const [box, { width }] = useSize<HTMLDivElement>();
  const [at, setAt] = useState<number | null>(null);
  const short = useShort();
  const places = Math.max(1, Math.floor(width / 11));
  const stacks = new Map<number, number>();
  const spots = [...students]
    .filter((student): student is typeof student & { percent: number } => student.percent !== null)
    .sort((a, b) => a.percent - b.percent)
    .map(student => {
      const place = Math.round((Math.min(100, student.percent) / 100) * (places - 1));
      const below = stacks.get(place) ?? 0;
      stacks.set(place, below + 1);
      return { ...student, x: 4.5 + (place / Math.max(1, places - 1)) * (width - 9), level: below };
    });
  // A large course gets lower steps, and never grows out of its row.
  const highest = Math.max(1, ...stacks.values());
  const step = Math.min(10, (short ? 30 : 44) / highest);
  const [tall, line] = short ? [56, 38] : [72, 53.5];
  const level = (height: number) => line - 6.5 - height * step;
  const near = at === null ? undefined : spots[at];
  return (
    <div
      ref={box}
      role="img"
      aria-label={`Averages of ${spots.length} students, ${spots.filter(spot => spot.percent < PASS).length} of them below ${PASS}`}
      className="relative"
      style={{ height: tall }}
      onPointerLeave={() => setAt(null)}
      onPointerMove={event => {
        const { left, top } = event.currentTarget.getBoundingClientRect();
        const [x, y] = [event.clientX - left, event.clientY - top];
        let [best, distance] = [-1, 18];
        spots.forEach((spot, index) => {
          const away = Math.hypot(spot.x - x, level(spot.level) - y);
          if (away < distance) [best, distance] = [index, away];
        });
        setAt(best < 0 ? null : best);
      }}
    >
      {width > 0 && (
        <svg aria-hidden width={width} height={tall} className="block overflow-visible">
          <line x1={0} x2={width} y1={line} y2={line} className="stroke-border" />
          {spots.map((spot, index) => (
            <circle
              key={spot.id}
              cx={spot.x}
              cy={level(spot.level)}
              r={at === index ? 5.4 : 4.3}
              className={cn('transition-[r]', spot.percent < PASS ? 'fill-now' : 'fill-brand')}
            />
          ))}
          {[0, 50, 100].map(value => (
            <text
              key={value}
              x={(value / 100) * width}
              y={tall - 3}
              textAnchor={value === 0 ? 'start' : value === 50 ? 'middle' : 'end'}
              className="fill-muted-foreground text-[11px]"
            >
              {value}
            </text>
          ))}
        </svg>
      )}
      {near && (
        <p
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-md bg-popover px-2.5 py-1 whitespace-nowrap shadow-[0_0_0_1px_var(--border),0_8px_20px_-8px_rgb(0_0_0/0.25)]"
          style={{ left: Math.max(70, Math.min(width - 70, near.x)), bottom: tall - level(near.level) + 11 }}
        >
          {near.name} <span className="text-muted-foreground">{Math.round(near.percent * 10) / 10}</span>
        </p>
      )}
    </div>
  );
}

/** How something went over time, without an axis. */
export function Line({ values, className }: { values: number[]; className?: string }) {
  const [width, height] = [180, 26];
  const most = Math.max(1, ...values);
  const spots = values.map(
    (value, index) =>
      [3 + (index * (width - 8)) / (values.length - 1), height - 4 - (value / most) * (height - 8)] as const
  );
  const last = spots.at(-1)!;
  return (
    // In a narrow column it gets smaller, and is never cut off.
    <svg aria-hidden viewBox={`0 0 ${width} ${height}`} className={cn('block h-auto w-full max-w-[180px]', className)}>
      <path
        d={`M${spots.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`}
        className="fill-none stroke-brand"
        strokeWidth={1.6}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={last[0]} cy={last[1]} r={3} className="fill-brand" />
    </svg>
  );
}

export interface Progress {
  id: number;
  name: string;
  state: 'handed_in' | 'writing' | 'lost' | 'not_started';
  answered: number;
}
const ORDER: Record<Progress['state'], number> = { handed_in: 0, writing: 1, lost: 1, not_started: 2 };
const SAYS: Record<Progress['state'], string> = {
  handed_in: 'done',
  writing: 'writing',
  lost: 'lost the connection',
  not_started: 'not started'
};
const initials = (name: string) => {
  const parts = name.split(/\s+/).filter(Boolean);
  return `${parts[0]?.[0] ?? ''}${parts.length > 1 ? parts.at(-1)![0] : ''}`.toLocaleUpperCase('tr');
};

/** A quiz that runs: a column for each person, and a dot for each question with an answer. */
export function ClassDots({ people, questions }: { people: Progress[]; questions: number }) {
  const [box, { width }] = useSize<HTMLDivElement>();
  const [at, setAt] = useState<number | null>(null);
  const sorted = [...people].sort(
    (a, b) => ORDER[a.state] - ORDER[b.state] || b.answered - a.answered || a.name.localeCompare(b.name)
  );
  // A long quiz would grow over the page, so one dot then stands for a few questions.
  const unit = Math.max(1, Math.ceil(questions / 14));
  const rows = Math.max(1, Math.ceil(questions / unit));
  const pitch = Math.min(32, width / Math.max(1, sorted.length));
  const step = Math.min(19, Math.max(11, pitch * 0.86), (useShort() ? 176 : 236) / rows);
  const size = Math.min(step, pitch) * 0.6;
  const names = pitch >= 21;
  const height = rows * step + (names ? 24 : 4);
  const left = width - sorted.length * pitch;
  const person = at === null ? undefined : sorted[at];
  const middle = (index: number) => left + (index + 0.5) * pitch;
  return (
    <div>
      <div
        ref={box}
        role="img"
        aria-label={`Answers of ${sorted.length} people to ${questions} questions`}
        className="relative touch-pan-y"
        style={{ height }}
        onPointerMove={event => {
          const x = event.clientX - event.currentTarget.getBoundingClientRect().left - left;
          const index = Math.floor(x / pitch);
          setAt(index >= 0 && index < sorted.length ? index : null);
        }}
        onPointerLeave={() => setAt(null)}
      >
        {width > 0 && (
          <svg aria-hidden width={width} height={height} className="block">
            {sorted.map((row, index) => {
              const x = middle(index);
              const base = rows * step - step / 2;
              const full = Math.min(rows, Math.round(row.answered / unit));
              const works = row.state === 'writing' || row.state === 'lost';
              const tone =
                row.state === 'handed_in' ? 'stroke-thumb' : row.state === 'lost' ? 'stroke-now' : 'stroke-brand';
              return (
                <g
                  key={row.id}
                  className="animate-rise motion-reduce:animate-none"
                  style={{
                    animationDelay: `${(index / sorted.length) * 320}ms`,
                    opacity: at === null || at === index ? 1 : 0.35
                  }}
                >
                  <Column
                    x={x}
                    from={base}
                    count={rows}
                    step={step}
                    size={Math.max(1.6, size * 0.3)}
                    className="stroke-thumb"
                  />
                  <Column x={x} from={base} count={full} step={step} size={size} className={tone} />
                  {/* The question at which somebody is right now. */}
                  {works && full < rows && (
                    <circle
                      cx={x}
                      cy={base - full * step}
                      r={size / 2 - 0.9}
                      strokeWidth={1.7}
                      className={cn('fill-background md:fill-card', tone)}
                    />
                  )}
                  {names && (
                    <text
                      x={x}
                      y={rows * step + 17}
                      textAnchor="middle"
                      className={cn(
                        'text-[10.5px]',
                        row.state === 'lost'
                          ? 'fill-destructive font-semibold'
                          : works
                            ? 'fill-foreground'
                            : 'fill-muted-foreground'
                      )}
                    >
                      {initials(row.name)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
      </div>
      <p className="mt-1.5 truncate text-[13px] text-muted-foreground md:text-right md:text-xs">
        {person ? (
          <>
            <span className="text-foreground">{person.name}</span>, {person.answered} of {questions} answered,{' '}
            {SAYS[person.state]}
          </>
        ) : unit === 1 ? (
          'A column for each person, a dot for each answer'
        ) : (
          `A column for each person, a dot for ${unit} answers`
        )}
      </p>
    </div>
  );
}
