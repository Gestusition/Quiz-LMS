import { useEffect, useId, useState } from 'react';
import { useSize } from '@/hooks/use-size';
import { cn } from '@/lib/utils';

/** How far from its edge glass bends what is behind it, and by how much, in pixels. */
const [RIM, PULL] = [16, 26];
/** Only these browsers can bend what is behind an element. Safari and Firefox show the same glass without the bend. */
const canBend = () => 'userAgentData' in navigator;

/**
 * A picture that tells the browser for every point where to look instead: red is sideways, green is up and down, and
 * the middle value means "right here". Towards the rim it looks further inside, as a thick edge of glass does.
 */
function bendOf(width: number, height: number) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const context = canvas.getContext('2d');
  if (!context) return null;
  const picture = context.createImageData(width, height);
  const radius = height / 2;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      // The nearest point on the line through the middle of the pill. From there it is as far to the rim as its radius.
      const [dx, dy] = [x + 0.5 - Math.min(width - radius, Math.max(radius, x + 0.5)), y + 0.5 - radius];
      const far = Math.hypot(dx, dy) || 1;
      const near = Math.max(0, 1 - Math.max(0, radius - far) / RIM) ** 2;
      const at = (y * width + x) * 4;
      picture.data[at] = 128 - (dx / far) * near * 127;
      picture.data[at + 1] = 128 - (dy / far) * near * 127;
      picture.data[at + 2] = 128;
      picture.data[at + 3] = 255;
    }
  context.putImageData(picture, 0, 0);
  return canvas.toDataURL();
}

/**
 * A pill of glass: it frosts what goes by behind it, makes its colours stronger and bends them at the rim. Light falls
 * on it from above. The values are those of Liquid Glass UI, see the folder `liquid-glass`.
 */
export function Glass({ className, children }: { className?: string; children: React.ReactNode }) {
  const id = `glass${useId().replace(/\W/g, '')}`;
  const [box, size] = useSize<HTMLDivElement>();
  const [width, height] = [Math.round(size.width), Math.round(size.height)];
  const [bend, setBend] = useState<string | null>(null);
  useEffect(() => {
    if (width && height && canBend()) setBend(bendOf(width, height));
  }, [width, height]);
  const filter = `${bend ? `url(#${id}) ` : ''}blur(${bend ? 6 : 12}px) saturate(1.6)`;
  return (
    <div ref={box} className={cn('relative isolate rounded-full', className)}>
      {bend && (
        <svg aria-hidden className="absolute size-0">
          <filter
            id={id}
            x="0"
            y="0"
            width={width}
            height={height}
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feImage href={bend} x="0" y="0" width={width} height={height} preserveAspectRatio="none" result="bend" />
            <feDisplacementMap in="SourceGraphic" in2="bend" scale={PULL} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 rounded-[inherit] glass"
        style={{ backdropFilter: filter, WebkitBackdropFilter: filter }}
      />
      {children}
    </div>
  );
}
