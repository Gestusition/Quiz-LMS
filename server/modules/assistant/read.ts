import { strFromU8, unzipSync } from 'fflate';
import { extractText, getDocumentProxy } from 'unpdf';

/** Text with the place where it stands, such as a page or a slide. */
export interface Piece {
  place: string;
  text: string;
}
const MAX_TEXT = 600_000;
const MAX_PAGES = 600;

const tidy = (text: string) =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\u0000/g, '')
    .trim();
const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (xml: string) =>
  xml
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, number, hex, name) =>
      number || hex ? String.fromCodePoint(Math.min(0x10ffff, Number(number ?? `0x${hex}`))) : (entities[name] ?? all)
    );

/** Office files are archives. Only the needed parts are unpacked, and never more than they may weigh. */
function unpack(data: Uint8Array, wanted: RegExp) {
  let total = 0;
  return unzipSync(data, {
    filter: file => {
      if (!wanted.test(file.name)) return false;
      total += file.originalSize;
      if (total > 40 * 1024 * 1024) throw new Error('This file is too large to read.');
      return true;
    }
  });
}

async function readPdf(data: Uint8Array): Promise<Piece[]> {
  const pdf = await getDocumentProxy(data);
  if (pdf.numPages > MAX_PAGES) throw new Error(`This file has more than ${MAX_PAGES} pages.`);
  const { text } = await extractText(pdf, { mergePages: false });
  return text.map((page, index) => ({ place: `page ${index + 1}`, text: page }));
}
function readWord(data: Uint8Array): Piece[] {
  const file = unpack(data, /^word\/document\.xml$/)['word/document.xml'];
  if (!file) throw new Error('This file cannot be read.');
  return [
    {
      place: '',
      text: plain(
        strFromU8(file)
          .replace(/<w:tab\b[^>]*>/g, ' ')
          .replace(/<w:br\b[^>]*>|<\/w:p>/g, '\n')
      )
    }
  ];
}
function readSlides(data: Uint8Array): Piece[] {
  const number = (name: string) => Number(/(\d+)\.xml$/.exec(name)?.[1]);
  return Object.entries(unpack(data, /^ppt\/slides\/slide\d+\.xml$/))
    .sort(([a], [b]) => number(a) - number(b))
    .map(([name, file]) => ({
      place: `slide ${number(name)}`,
      text: plain(strFromU8(file).replace(/<\/a:p>|<a:br\b[^>]*>/g, '\n'))
    }));
}

export const canRead = (name: string) =>
  /\.(pdf|docx|pptx|txt|md|csv|tex|py|ipynb|java|c|h|cpp|cs|js|ts|sql|m|r)$/i.test(name);

export async function readFileText(name: string, data: Uint8Array): Promise<Piece[]> {
  const ending = name.toLowerCase().split('.').pop();
  let pieces: Piece[];
  try {
    pieces =
      ending === 'pdf'
        ? await readPdf(data)
        : ending === 'docx'
          ? readWord(data)
          : ending === 'pptx'
            ? readSlides(data)
            : [{ place: '', text: new TextDecoder().decode(data) }];
  } catch (error) {
    throw new Error(
      error instanceof Error && error.message.startsWith('This file') ? error.message : 'This file cannot be read.'
    );
  }
  let left = MAX_TEXT;
  const kept = pieces
    .map(piece => {
      const text = tidy(piece.text).slice(0, left);
      left -= text.length;
      return { ...piece, text };
    })
    .filter(piece => piece.text);
  if (!kept.length) throw new Error('There is no text in this file. It may be a scan.');
  return kept;
}

const SIZE = 1300;
const OVERLAP = 160;
/** Cuts at the end of a paragraph or sentence, and repeats a little, so that no thought is torn apart. */
export function cut(pieces: Piece[]): { place: string; content: string }[] {
  const list: { place: string; content: string }[] = [];
  for (const { place, text } of pieces) {
    let from = 0;
    while (from < text.length) {
      let to = Math.min(text.length, from + SIZE);
      if (to < text.length) {
        const end = Math.max(text.lastIndexOf('\n', to), text.lastIndexOf('. ', to));
        if (end > from + SIZE * 0.5) to = end + 1;
      }
      const content = text.slice(from, to).trim();
      if (content) list.push({ place, content });
      if (to >= text.length) break;
      from = Math.max(from + 1, to - OVERLAP);
    }
  }
  return list;
}
