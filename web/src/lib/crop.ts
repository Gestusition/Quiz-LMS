/** Where a picture lies under a square window: how far it was moved from the middle, and how much larger it is. */
export interface Spot {
  x: number;
  y: number;
  zoom: number;
}
type Size = { width: number; height: number };

const scaleOf = (zoom: number, { width, height }: Size, view: number) => (view / Math.min(width, height)) * zoom;

/** Keeps the window full: it never shows what lies beside the picture. */
export function hold(spot: Spot, size: Size, view: number): Spot {
  const zoom = Math.min(4, Math.max(1, spot.zoom));
  const scale = scaleOf(zoom, size, view);
  const within = (value: number, side: number) => {
    const room = Math.max(0, (side * scale - view) / 2);
    return Math.min(room, Math.max(-room, value)) || 0;
  };
  return { x: within(spot.x, size.width), y: within(spot.y, size.height), zoom };
}

/** The part of the picture under the window, in its own dots: left, top and side. */
export function cutOut(spot: Spot, size: Size, view: number): [number, number, number] {
  const scale = scaleOf(spot.zoom, size, view);
  const side = view / scale;
  return [(size.width - side) / 2 - spot.x / scale, (size.height - side) / 2 - spot.y / scale, side];
}
