import { cn } from '@/lib/utils';

/** A share as a row of dots. Red means that something needs a look. */
export const DotBar = ({ percent, bad, className }: { percent: number; bad?: boolean; className?: string }) => (
  <span role="img" aria-label={`${percent} percent`} className={cn('relative block h-[7px]', className)}>
    <i className="absolute inset-0 bg-[radial-gradient(circle,var(--input)_1.1px,transparent_1.3px)] bg-[length:6px_7px]" />
    <i
      style={{ width: `${Math.round(percent)}%` }}
      className={cn(
        'absolute inset-y-0 left-0 bg-[length:6px_7px] transition-[width] duration-500 ease-panel',
        bad
          ? 'bg-[radial-gradient(circle,var(--now)_1.9px,transparent_2.2px)]'
          : 'bg-[radial-gradient(circle,var(--brand)_1.9px,transparent_2.2px)]'
      )}
    />
  </span>
);

/** Every row of five dots is a student. */
export function ScoreDots({ percents, average }: { percents: number[]; average: number | null }) {
  const groups = [
    ['under 50', 0, 50],
    ['50s', 50, 60],
    ['60s', 60, 70],
    ['70s', 70, 80],
    ['80s', 80, 90],
    ['90s', 90, 101]
  ] as const;
  const counts = groups.map(([, from, to]) => percents.filter(percent => percent >= from && percent < to).length);
  const most = Math.max(...counts, 1);
  const step = Math.min(12, 190 / most);
  const height = Math.max(70, most * step + 12);
  const top = counts.indexOf(Math.max(...counts));
  const at =
    average === null
      ? null
      : average < 50
        ? average / 50
        : Math.min(5, Math.floor((average - 40) / 10)) + Math.min(1, ((average - 40) % 10) / 10);
  return (
    <figure aria-label={groups.map(([label], index) => `${label}: ${counts[index]}`).join(', ')}>
      <svg viewBox={`0 0 690 ${height}`} className="block max-h-[200px] w-full">
        {counts.map((count, column) =>
          Array.from({ length: count }, (_, row) =>
            [-2, -1, 0, 1, 2].map(dot => (
              <circle
                key={`${column}-${row}-${dot}`}
                cx={(column + 0.5) * 115 + dot * 14}
                cy={height - 7 - row * step}
                r={Math.min(2.3, step / 3)}
                className={cn('fill-brand', column !== top && 'opacity-45')}
              />
            ))
          )
        )}
        {at !== null && <path d={`M${at * 115} 0V${height}`} strokeDasharray="2 4" className="stroke-now" />}
      </svg>
      <div className="grid grid-cols-6 border-t pt-2 text-center text-muted-foreground max-md:text-[13px]">
        {groups.map(([label], index) => (
          <span key={label}>
            {label.replace('under ', '<')}
            <b className="font-medium text-foreground max-md:block md:ml-1.5">{counts[index]}</b>
          </span>
        ))}
      </div>
    </figure>
  );
}
