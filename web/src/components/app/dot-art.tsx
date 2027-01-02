import { useEffect, useRef } from 'react';
import { useMedia } from '@/hooks/use-media';
import { drawingOf, type Art, type Tone } from '@/lib/art';
import { hasPlayed, mayPlay, stopPlaying } from '@/lib/art-seen';
import { cn } from '@/lib/utils';
import { COURSE_COLORS } from './glyphs';

const SHOW_MS = 1500;
/** So many steps of light a dot can have. Dots with the same one are drawn together, which is much faster. */
const LIGHTS = 14;
const TOUCH_MS = 4000;
const FRAME_MS = 1000 / 30;
/** A still drawing shows this moment. */
const STILL = 7;

interface DotArtProps {
  art: Art;
  tone?: Tone;
  /** The colour of the course, for the tone "own". */
  color?: string;
  /**
   * `window` looks at the drawing through a wide, low window, with its middle towards the right. `all` shows all of it.
   */
  fit?: 'window' | 'all';
  /** Seconds of movement when it plays for the first time. Then it rests until somebody points at it. */
  rest?: number;
  /** It never rests, also where somebody has seen it before. */
  always?: boolean;
  className?: string;
}

/** A drawing made of dots that moves slowly. It plays once by itself, and sleeps while nobody can see it. */
export function DotArt({
  art,
  tone = 'blue',
  color,
  fit = 'window',
  rest = 30,
  always = false,
  className
}: DotArtProps) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useMedia('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    const [holder, element] = [box.current!, canvas.current!];
    const context = element.getContext('2d');
    if (!context) return;
    const drawing = drawingOf(art);
    let [width, height, ratio] = [0, 0, 1];
    let [main, way] = ['', ''];
    let strength = 1;
    const colours = () => {
      const style = getComputedStyle(element);
      main = tone === 'blue' ? style.getPropertyValue('--brand') : style.color;
      way = style.getPropertyValue(tone === 'own' ? '--foreground' : '--now');
      strength = tone === 'ink' ? 0.82 : 1;
    };

    // Dots wait here until all with the same light are drawn.
    let room = 4096;
    let [xs, ys, sizes] = [
      new Float32Array(room * LIGHTS),
      new Float32Array(room * LIGHTS),
      new Float32Array(room * LIGHTS)
    ];
    const counts = new Int32Array(LIGHTS);
    const wayDots: number[] = [];

    const paint = (time: number, shown: number) => {
      if (!width || !height) return;
      const [left, top, right, bottom] = drawing.box;
      const scale =
        fit === 'all' ? Math.min(width / (right - left), height / (bottom - top)) : height * (drawing.zoom ?? 1);
      const middleX =
        fit === 'all' ? width / 2 - ((left + right) / 2) * scale : Math.max(width * 0.5, width - 1.45 * height);
      const middleY = fit === 'all' ? height / 2 - ((top + bottom) / 2) * scale : height * drawing.down;
      const dot = Math.max(0.6, Math.min(1.25, scale / 190)) * 1.55;
      counts.fill(0);
      wayDots.length = 0;
      let full = false;
      drawing.at(
        time,
        (x, y, alpha, size, order) => {
          const [px, py] = [middleX + x * scale, middleY + y * scale];
          if (px < -3 || py < -3 || px > width + 3 || py > height + 3) return;
          if (order !== undefined) {
            if (order <= shown) wayDots.push(px, py, size * dot, alpha);
            return;
          }
          const light = Math.min(LIGHTS - 1, Math.round(alpha * strength * LIGHTS) - 1);
          if (light < 0) return;
          const at = light * room + counts[light]!;
          if (counts[light]! >= room) {
            full = true;
            return;
          }
          counts[light]! += 1;
          xs[at] = px;
          ys[at] = py;
          sizes[at] = size * dot;
        },
        scale < 90 ? 2 : 1
      );
      if (full) {
        room *= 2;
        [xs, ys, sizes] = [xs, ys, sizes].map(() => new Float32Array(room * LIGHTS)) as [
          Float32Array<ArrayBuffer>,
          Float32Array<ArrayBuffer>,
          Float32Array<ArrayBuffer>
        ];
        paint(time, shown);
        return;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.fillStyle = main;
      for (let light = 0; light < LIGHTS; light++) {
        context.globalAlpha = ((light + 1) / LIGHTS) * Math.min(1, shown * 1.4);
        for (let at = light * room, end = at + counts[light]!; at < end; at++) {
          const size = sizes[at]!;
          context.fillRect(xs[at]! - size / 2, ys[at]! - size / 2, size, size);
        }
      }
      context.fillStyle = way;
      for (let at = 0; at < wayDots.length; at += 4) {
        context.globalAlpha = wayDots[at + 3]!;
        context.beginPath();
        context.arc(wayDots[at]!, wayDots[at + 1]!, wayDots[at + 2]! / 1.55, 0, 7);
        context.fill();
      }
    };

    const me = {};
    const first = !still && (mayPlay(art, me) || always);
    // `age` is how long it has moved, and `until` how long it may. One that has played before starts as a still picture.
    let [frame, visible, before, clock, age] = [0, false, 0, STILL, first ? 0 : SHOW_MS];
    let until = always ? Infinity : first ? rest * 1000 : 0;
    // How fast time goes by in the drawing. It slows down before a rest, and does not stop all at once.
    let pace = first ? 1 : 0;
    let pointed = false;
    const wanted = () => pointed || age < until;
    const ended = () => still || (!wanted() && pace < 0.02);
    const step = (now: number) => {
      frame = 0;
      const passed = Math.min(100, now - before);
      if (passed >= FRAME_MS - 4) {
        before = now;
        age += passed;
        if (first && age > SHOW_MS) hasPlayed(art);
        pace += ((wanted() ? 1 : 0) - pace) * 0.05;
        clock += (passed / 1000) * pace;
        paint(clock, Math.min(1, 1 - (1 - Math.min(1, age / SHOW_MS)) ** 3));
      }
      wake();
    };
    const wake = () => {
      if (!frame && visible && !document.hidden && !ended()) frame = requestAnimationFrame(step);
    };
    const once = () => paint(clock, still || age >= SHOW_MS ? 1 : 0);

    const sizer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry!.contentRect;
      [width, height, ratio] = [w, h, Math.min(2, devicePixelRatio || 1)];
      element.width = Math.round(w * ratio);
      element.height = Math.round(h * ratio);
      once();
      wake();
    });
    const watcher = new IntersectionObserver(
      ([entry]) => {
        visible = entry!.isIntersecting;
        before = performance.now();
        wake();
      },
      { rootMargin: '60px' }
    );
    // The colours change with the theme.
    const theme = new MutationObserver(() => {
      colours();
      once();
    });
    const shown = () => wake();
    // On a link or a button all of it counts, and elsewhere only the place of the drawing itself.
    const link = holder.closest<HTMLElement>('a, button');
    const host = link ?? holder.parentElement ?? holder;
    const point = (event: PointerEvent) => {
      const area = holder.getBoundingClientRect();
      const on =
        link !== null ||
        (event.clientX >= area.left &&
          event.clientX <= area.right &&
          event.clientY >= area.top &&
          event.clientY <= area.bottom);
      // A finger is gone at once, so a touch lets it play for a while.
      if (event.pointerType !== 'mouse') {
        if (on && event.type === 'pointerdown') until = age + TOUCH_MS;
      } else pointed = on;
      wake();
    };
    const leave = () => (pointed = false);

    colours();
    sizer.observe(holder);
    watcher.observe(holder);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', shown);
    host.addEventListener('pointermove', point);
    host.addEventListener('pointerdown', point);
    host.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(frame);
      stopPlaying(art, me);
      sizer.disconnect();
      watcher.disconnect();
      theme.disconnect();
      document.removeEventListener('visibilitychange', shown);
      host.removeEventListener('pointermove', point);
      host.removeEventListener('pointerdown', point);
      host.removeEventListener('pointerleave', leave);
    };
  }, [art, tone, color, fit, rest, always, still]);

  return (
    <div
      ref={box}
      aria-hidden
      className={cn('pointer-events-none', tone === 'own' && COURSE_COLORS[color ?? ''], className)}
    >
      <canvas ref={canvas} className="block size-full" />
    </div>
  );
}
