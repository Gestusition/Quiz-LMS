import { api } from './api';

const ADDRESS = '/api/pictures/';
export const pictureUrl = (key: string) => `${ADDRESS}${key}`;
/** Only pictures that were added here are shown. One from another website would tell that website who reads the text. */
export const isPicture = (address: string | undefined): address is string => Boolean(address?.startsWith(ADDRESS));
/** Every picture inside a text, with the piece of text that stands for it. */
export const picturesIn = (text: string) =>
  [...text.matchAll(/!\[([^\]]*)\]\((\/api\/pictures\/[\w-]{22})\)/g)].map(([piece, alt, url]) => ({
    piece: piece!,
    alt: alt!,
    url: url!
  }));

const draw = (
  source: ImageBitmap,
  [x, y, width, height]: [number, number, number, number],
  [toWidth, toHeight]: [number, number]
) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: toWidth, height: toHeight });
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, x, y, width, height, 0, 0, toWidth, toHeight);
  return canvas;
};
const save = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('This picture could not be read.'))), type, 0.86)
  );

/**
 * Draws the picture again at a sensible size. That also leaves out what a phone writes into it, such as the place where
 * it was taken. With `square`, the middle is cut out for a round picture.
 */
export async function shrink(
  file: Blob,
  { most = 2000, square = false }: { most?: number; square?: boolean } = {}
): Promise<Blob> {
  // A moving picture would stand still after this.
  if (file.type === 'image/gif' && !square) return file;
  const source = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('This browser cannot read the picture. Save it as .jpg or .png first.');
  });
  const side = Math.min(source.width, source.height);
  const from: [number, number, number, number] = square
    ? [(source.width - side) / 2, (source.height - side) / 2, side, side]
    : [0, 0, source.width, source.height];
  const scale = Math.min(1, most / Math.max(from[2], from[3]));
  const canvas = draw(source, from, [
    Math.max(1, Math.round(from[2] * scale)),
    Math.max(1, Math.round(from[3] * scale))
  ]);
  source.close();
  // Screenshots and drawings stay sharp as PNG, and photos get small as JPEG.
  const sharp = file.type === 'image/png' ? await save(canvas, 'image/png') : null;
  if (sharp && sharp.size < 1_500_000) return sharp;
  const webp = await save(canvas, 'image/webp');
  return webp.type === 'image/webp' ? webp : save(canvas, 'image/jpeg');
}

export async function addPicture(file: Blob, options?: Parameters<typeof shrink>[1]) {
  const form = new FormData();
  form.append('picture', await shrink(file, options), 'picture');
  return api.post<{ key: string }>('/pictures', form);
}
