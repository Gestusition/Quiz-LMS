import { useMemo } from 'react';
import type { Figure as FigureData } from '../../../../shared/questions';
import { useSize } from '@/hooks/use-size';
import { parseExpression, slope } from '@/lib/expression';
import { cn } from '@/lib/utils';
import { Picture } from './picture';

type Plot = Extract<FigureData, { kind: 'plot' }>;

/** Steps of 1, 2 or 5 that leave room between two lines. */
const steps = (from: number, to: number, room: number) => {
  const raw = (to - from) / Math.max(1, room);
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(factor => factor * power).find(size => size >= raw)!;
  return Array.from(
    { length: Math.floor(to / step) - Math.ceil(from / step) + 1 },
    (_, index) => (Math.ceil(from / step) + index) * step
  );
};
const tidy = (value: number) => Number(value.toPrecision(3)).toString().replace('-', '\u2212');

/** A range that shows the curve without following it to infinity. */
function rangeOf(fn: (x: number) => number, [from, to]: [number, number]): [number, number] {
  const values = Array.from({ length: 200 }, (_, index) => fn(from + ((to - from) * index) / 199))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  if (!values.length) return [-1, 1];
  const low = Math.min(0, values[Math.floor(values.length * 0.03)]!);
  const high = Math.max(0, values[Math.ceil(values.length * 0.97) - 1]!);
  const pad = (high - low || 2) * 0.12;
  return [low - pad, high + pad];
}

function PlotView({ plot, width, height }: { plot: Plot; width: number; height: number }) {
  const drawing = useMemo(() => {
    let fn: (x: number) => number;
    try {
      fn = parseExpression(plot.f);
    } catch {
      return null;
    }
    const [x0, x1] = plot.x;
    const [y0, y1] = plot.y ?? rangeOf(fn, plot.x);
    const px = (x: number) => ((x - x0) / (x1 - x0)) * width;
    const py = (y: number) => height - ((y - y0) / (y1 - y0)) * height;
    let path = '';
    let pen = false;
    let last = NaN;
    for (let i = 0; i <= width; i += 1.5) {
      const y = fn(x0 + ((x1 - x0) * i) / width);
      // A jump over more than the whole picture is a pole and not a line.
      const draw = Number.isFinite(y) && Math.abs(y - (pen ? last : y)) < (y1 - y0) * 1.5;
      if (Number.isFinite(y)) {
        path += `${draw && pen ? 'L' : 'M'}${i.toFixed(1)} ${Math.max(-height, Math.min(2 * height, py(y))).toFixed(1)}`;
        last = y;
      }
      pen = Number.isFinite(y);
    }
    const at = plot.tangentAt;
    const gradient = at === null ? 0 : slope(fn, at);
    const tangent =
      at === null || !Number.isFinite(fn(at))
        ? null
        : { x: at, y: fn(at), slope: gradient, next: gradient ? at - fn(at) / gradient : null };
    return { path, px, py, xs: steps(x0, x1, width / 90), ys: steps(y0, y1, height / 48), tangent, y0, y1 };
  }, [plot, width, height]);

  if (!drawing) return <p className="p-4 text-muted-foreground">This function cannot be drawn.</p>;
  const { px, py, tangent } = drawing;
  const line =
    tangent &&
    (() => {
      const from =
        tangent.next === null
          ? tangent.x - 1
          : Math.min(tangent.next, tangent.x) - 0.25 * Math.abs(tangent.x - tangent.next);
      const to =
        tangent.next === null
          ? tangent.x + 1
          : Math.max(tangent.next, tangent.x) + 0.8 * Math.abs(tangent.x - tangent.next);
      const y = (x: number) => tangent.y + tangent.slope * (x - tangent.x);
      return { x1: px(from), y1: py(y(from)), x2: px(to), y2: py(y(to)) };
    })();
  const axisX = Math.min(height - 1, Math.max(0, py(0)));
  const axisY = Math.min(width - 1, Math.max(0, px(0)));
  // The outline in the colour of the background keeps numbers readable where a line passes.
  const halo = 'stroke-muted stroke-[3px] [paint-order:stroke]';
  const label = `fill-muted-foreground text-[11px] ${halo}`;
  return (
    <svg width={width} height={height} className="block">
      {drawing.xs.map(x => (
        <line key={`x${x}`} x1={px(x)} x2={px(x)} y1={0} y2={height} className="stroke-border" />
      ))}
      {drawing.ys.map(y => (
        <line key={`y${y}`} y1={py(y)} y2={py(y)} x1={0} x2={width} className="stroke-border" />
      ))}
      <line x1={0} x2={width} y1={axisX} y2={axisX} className="stroke-faint" />
      <line y1={0} y2={height} x1={axisY} x2={axisY} className="stroke-faint" />
      {drawing.xs
        .filter(x => Math.abs(x) > 1e-9 && px(x) > 12 && px(x) < width - 12)
        .map(x => (
          <text key={x} x={px(x)} y={Math.min(height - 5, axisX + 15)} textAnchor="middle" className={label}>
            {tidy(x)}
          </text>
        ))}
      {drawing.ys
        .filter(y => Math.abs(y) > 1e-9 && py(y) > 12 && py(y) < height - 8)
        .map(y => (
          <text key={y} x={Math.max(22, axisY - 6)} y={py(y) + 4} textAnchor="end" className={label}>
            {tidy(y)}
          </text>
        ))}
      <path d={drawing.path} fill="none" strokeWidth="2" strokeLinejoin="round" className="stroke-foreground" />
      {tangent && line && (
        <g>
          <line {...line} strokeWidth="2" className="stroke-brand" />
          <line
            x1={px(tangent.x)}
            x2={px(tangent.x)}
            y1={py(tangent.y)}
            y2={axisX}
            strokeDasharray="3 4"
            className="stroke-muted-foreground"
          />
          <circle
            cx={px(tangent.x)}
            cy={py(tangent.y)}
            r="4.5"
            className="fill-foreground stroke-card"
            strokeWidth="1.5"
          />
          <text x={px(tangent.x) + 10} y={py(tangent.y) + 16} className={`fill-soft text-[12.5px] ${halo}`}>
            x
            <tspan dy="3" fontSize="9">
              0
            </tspan>
          </text>
          {tangent.next !== null && (
            <>
              <circle cx={px(tangent.next)} cy={axisX} r="4.5" className="fill-brand stroke-card" strokeWidth="1.5" />
              <text x={px(tangent.next) + 9} y={axisX + 17} className={`fill-brand text-[12.5px] ${halo}`}>
                x
                <tspan dy="3" fontSize="9">
                  1
                </tspan>
              </text>
            </>
          )}
        </g>
      )}
    </svg>
  );
}

export function Figure({ figure, className }: { figure: FigureData; className?: string }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  if (figure.kind === 'image') {
    return (
      <Picture
        src={`/api/files/${figure.fileId}`}
        alt={figure.alt}
        className={cn('max-h-[420px] w-auto max-w-full rounded-lg shadow-[inset_0_0_0_1px_var(--border)]', className)}
      />
    );
  }
  return (
    <div
      ref={ref}
      role="img"
      aria-label={`Graph of f(x) = ${figure.f} from ${figure.x[0]} to ${figure.x[1]}${figure.tangentAt === null ? '' : `, with its tangent at x = ${figure.tangentAt}`}`}
      className={cn('h-44 overflow-hidden rounded-lg bg-muted shadow-[0_0_0_1px_var(--border)] md:h-64', className)}
    >
      {width > 0 && <PlotView plot={figure} width={width} height={height} />}
    </div>
  );
}
