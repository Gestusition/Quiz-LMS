import { expect, test } from 'bun:test';
import { strToU8, zipSync } from 'fflate';
import { cut, readFileText } from './read';

/** The smallest PDF with a line of text on each page. */
const pdf = (pages: string[]) => {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${4 + index * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ];
  for (const [index, text] of pages.entries()) {
    const stream = `BT /F1 18 Tf 40 700 Td (${text}) Tj ET`;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents ${5 + index * 2} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
    );
  }
  let body = '%PDF-1.4\n';
  const at = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = body.length;
  return strToU8(
    `${body}xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`
  );
};

test('pages, slides and paragraphs keep their place', async () => {
  expect(await readFileText('a.pdf', pdf(['Newton needs a slope', 'Secant needs two points']))).toEqual([
    { place: 'page 1', text: 'Newton needs a slope' },
    { place: 'page 2', text: 'Secant needs two points' }
  ]);
  const slides = zipSync({
    'ppt/slides/slide10.xml': strToU8('<a:p><a:t>Last</a:t></a:p>'),
    'ppt/slides/slide2.xml': strToU8('<a:p><a:t>A &amp; B</a:t></a:p><a:p><a:t>C</a:t></a:p>'),
    'ppt/media/big.bin': new Uint8Array(10)
  });
  expect(await readFileText('a.pptx', slides)).toEqual([
    { place: 'slide 2', text: 'A & B\nC' },
    { place: 'slide 10', text: 'Last' }
  ]);
  const word = zipSync({
    'word/document.xml': strToU8(
      '<w:p><w:r><w:t>One</w:t></w:r></w:p><w:p><w:r><w:t>Tw</w:t></w:r><w:r><w:t>o</w:t></w:r></w:p>'
    )
  });
  expect((await readFileText('a.docx', word))[0]!.text).toBe('One\nTwo');
});

test('a scan, a broken file and an archive that grows too large give a reason', async () => {
  await expect(readFileText('scan.pdf', pdf([' ']))).rejects.toThrow('may be a scan');
  await expect(readFileText('a.pdf', strToU8('not a pdf'))).rejects.toThrow('cannot be read');
  const bomb = zipSync({ 'word/document.xml': new Uint8Array(41 * 1024 * 1024) });
  await expect(readFileText('a.docx', bomb)).rejects.toThrow('too large');
});

test('long texts are cut at the end of a sentence and overlap a little', () => {
  const text = Array.from({ length: 80 }, (_, index) => `This is sentence number ${index} of the text.`).join(' ');
  const list = cut([{ place: 'page 1', text }]);
  expect(list.length).toBeGreaterThan(2);
  expect(list.every(row => row.content.length <= 1300 && row.place === 'page 1')).toBe(true);
  expect(list.slice(0, -1).every(row => row.content.endsWith('.'))).toBe(true);
  expect(text.includes(list[1]!.content)).toBe(true);
});
