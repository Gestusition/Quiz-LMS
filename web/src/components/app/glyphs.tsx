import {
  Atom,
  BookOpen,
  Brain,
  Calculator,
  ChartScatter,
  ChefHat,
  Code,
  CookingPot,
  Cpu,
  Database,
  Dna,
  Dumbbell,
  FlaskConical,
  Globe,
  HeartPulse,
  Landmark,
  Languages,
  Leaf,
  Microscope,
  Music,
  Network,
  Palette,
  PenTool,
  Pill,
  Ruler,
  Scale,
  Sigma,
  Spline,
  Stethoscope,
  Terminal,
  Trophy,
  Utensils,
  Volleyball,
  type LucideIcon
} from 'lucide-react';
import { pictureUrl } from '@/lib/pictures';
import { useMod } from '@/lib/keys';
import { cn } from '@/lib/utils';

export const COURSE_ICONS: Record<string, LucideIcon> = {
  'book-open': BookOpen,
  spline: Spline,
  terminal: Terminal,
  database: Database,
  'chart-scatter': ChartScatter,
  sigma: Sigma,
  calculator: Calculator,
  code: Code,
  cpu: Cpu,
  network: Network,
  atom: Atom,
  'flask-conical': FlaskConical,
  dna: Dna,
  microscope: Microscope,
  leaf: Leaf,
  brain: Brain,
  scale: Scale,
  landmark: Landmark,
  globe: Globe,
  languages: Languages,
  palette: Palette,
  'pen-tool': PenTool,
  music: Music,
  ruler: Ruler,
  stethoscope: Stethoscope,
  'heart-pulse': HeartPulse,
  pill: Pill,
  dumbbell: Dumbbell,
  volleyball: Volleyball,
  trophy: Trophy,
  'chef-hat': ChefHat,
  'cooking-pot': CookingPot,
  utensils: Utensils
};
export const COURSE_COLORS: Record<string, string> = {
  teal: 'text-teal',
  orange: 'text-orange',
  violet: 'text-violet',
  green: 'text-green',
  blue: 'text-blue',
  pink: 'text-pink',
  amber: 'text-amber',
  slate: 'text-slate'
};
export function CourseIcon({ course, className }: { course: { icon: string; color: string }; className?: string }) {
  const Icon = COURSE_ICONS[course.icon] ?? BookOpen;
  return (
    <Icon
      aria-hidden
      strokeWidth={1.8}
      className={cn('size-4 shrink-0', COURSE_COLORS[course.color] ?? 'text-teal', className)}
    />
  );
}

export const Logo = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    strokeWidth="3.2"
    strokeLinecap="round"
    aria-hidden
    className={cn('size-[22px] shrink-0', className)}
  >
    <path d="M17.600 17.600A8 8 0 1 1 20 12" className="stroke-foreground" />
    <path d="M14.300 14.300L20.200 20.200" className="stroke-brand" />
  </svg>
);

export type RingState = 'soon' | 'todo' | 'half' | 'sent' | 'ok' | 'bad';
const RING_LABEL: Record<RingState, string> = {
  soon: 'Not open yet',
  todo: 'To do',
  half: 'Started',
  sent: 'Handed in',
  ok: 'Done',
  bad: 'Needs attention'
};
const slice = (share: number) => {
  const angle = 2 * Math.PI * share - Math.PI / 2;
  return `M8 8V4.600A3.400 3.400 0 ${share > 0.5 ? 1 : 0} 1 ${(8 + 3.4 * Math.cos(angle)).toFixed(2)} ${(8 + 3.4 * Math.sin(angle)).toFixed(2)}Z`;
};
/** One sign for the state of everything: dashed, empty, half, three quarters, full. */
export function Ring({
  state,
  className,
  label = RING_LABEL[state]
}: {
  state: RingState;
  className?: string;
  label?: string;
}) {
  const color = {
    soon: 'text-faint',
    todo: 'text-faint',
    half: 'text-warn',
    sent: 'text-brand',
    ok: 'text-ok',
    bad: 'text-now'
  }[state];
  return (
    <svg
      viewBox="0 0 16 16"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      className={cn('size-[19px] shrink-0 md:size-[15px]', color, className)}
    >
      {state === 'ok' ? (
        <>
          <circle cx="8" cy="8" r="6.800" fill="currentColor" />
          <path
            d="M5.200 8.200l2 2 3.700-4.200"
            className="stroke-card"
            fill="none"
            strokeWidth="1.600"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <circle
            cx="8"
            cy="8"
            r="6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.700"
            strokeDasharray={state === 'soon' ? '1.900 1.900' : undefined}
          />
          {state === 'half' && <path d={slice(0.5)} fill="currentColor" />}
          {state === 'sent' && <path d={slice(0.75)} fill="currentColor" />}
          {state === 'bad' && (
            <path
              d="M5.800 5.800l4.400 4.400M10.200 5.800l-4.400 4.400"
              stroke="currentColor"
              strokeWidth="1.500"
              strokeLinecap="round"
            />
          )}
        </>
      )}
    </svg>
  );
}

const TONES = ['bg-[#3c4a63]', 'bg-[#5d4a3c]', 'bg-[#3f5a4c]', 'bg-[#5a3f55]', 'bg-[#4a4a52]'];
export function Avatar({ name, picture, className }: { name: string; picture?: string | null; className?: string }) {
  if (picture)
    return (
      <img
        src={pictureUrl(picture)}
        alt=""
        className={cn('size-8 shrink-0 rounded-full bg-accent object-cover md:size-[18px]', className)}
      />
    );
  const words = name.trim().split(/\s+/);
  const initials = `${words[0]?.[0] ?? ''}${words.length > 1 ? words.at(-1)![0] : ''}`.toLocaleUpperCase('tr');
  const tone = [...name].reduce((sum, letter) => sum + letter.codePointAt(0)!, 0) % TONES.length;
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-full text-[12px] leading-none font-medium text-white md:size-[18px] md:text-[8px]',
        TONES[tone],
        className
      )}
    >
      {initials}
    </span>
  );
}

export const Key = ({ children }: { children: React.ReactNode }) => (
  <kbd className="inline-grid h-[18px] min-w-[18px] place-items-center rounded-sm bg-card px-1 font-sans text-[10.5px] font-medium text-muted-foreground shadow-[0_0_0_1px_var(--input)]">
    {children}
  </kbd>
);

/** The key that goes with a shortcut, by the name it has on this computer. */
export const ModKey = () => {
  const name = useMod();
  return <Key>{name}</Key>;
};

/** Three dots that take turns, while something is on its way. */
export const Thinking = ({ label }: { label: string }) => (
  <span role="status" className="inline-flex items-center gap-2 text-muted-foreground">
    {label}
    <span aria-hidden className="flex gap-1">
      {[0, 150, 300].map(delay => (
        <i
          key={delay}
          style={{ animationDelay: `${delay}ms` }}
          className="size-1.5 animate-think rounded-full bg-muted-foreground motion-reduce:animate-none"
        />
      ))}
    </span>
  </span>
);
