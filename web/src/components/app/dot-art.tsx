import { useEffect, useRef, useState } from 'react';
import { useSize } from '@/hooks/use-size';
import { useMedia } from '@/hooks/use-media';
import { drawingOf, type Art } from '@/lib/art';
import { cn } from '@/lib/utils';

const PATH_MS = 1400;

/** Draws the blue dots at once and then lets the red path find its way through them. */
export function DotArt({ art, className }: { art: Art; className?: string }) {
  const [box, { width, height }] = useSize<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  // A page with many courses draws only what somebody can see.
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => entry!.isIntersecting && setSeen(true), {
      rootMargin: '120px'
    });
    watcher.observe(canvas.current!);
    return () => watcher.disconnect();
  }, []);
  const still = useMedia('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context || !width || !height || !seen) return;
    const drawing = drawingOf(art);
    const ratio = Math.min(2, devicePixelRatio || 1);
    element.width = width * ratio;
    element.height = height * ratio;
    const scale = Math.min(width / drawing.width, height / drawing.height);
    const [left, top] = [(width - drawing.width * scale) / 2, (height - drawing.height * scale) / 2];
    const size = Math.max(0.55, Math.min(1, width / 760));

    let frame = 0;
    const paint = (share: number, from: number | null = null) => {
      const style = getComputedStyle(element);
      const draw = (dots: typeof drawing.dots, color: string, start: number, end: number) => {
        context.fillStyle = color;
        for (let i = start; i < end; i++) {
          const dot = dots[i]!;
          context.globalAlpha = dot.alpha;
          context.beginPath();
          context.arc(left + dot.x * scale, top + dot.y * scale, dot.size * size, 0, 7);
          context.fill();
        }
      };
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (from === null) {
        context.clearRect(0, 0, width, height);
        draw(drawing.dots, style.getPropertyValue('--brand'), 0, drawing.dots.length);
      }
      const end = Math.round(drawing.path.length * share);
      draw(drawing.path, style.getPropertyValue('--now'), from ?? 0, end);
      return end;
    };
    if (still) paint(1);
    else {
      let drawn = paint(0);
      const began = performance.now() + 250;
      const step = (now: number) => {
        const share = Math.max(0, Math.min(1, (now - began) / PATH_MS));
        if (share > 0) drawn = paint(1 - (1 - share) ** 3, drawn);
        if (share < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }
    // The colours change with the theme.
    const theme = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      paint(1);
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => {
      cancelAnimationFrame(frame);
      theme.disconnect();
    };
  }, [art, width, height, still, seen]);

  return (
    <div ref={box} aria-hidden className={cn('pointer-events-none', className)}>
      <canvas ref={canvas} className="size-full" />
    </div>
  );
}
