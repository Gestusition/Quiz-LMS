import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';
import { PictureTextarea } from './picture';
import { Inline, Prose } from './prose';

const KEY = 'abcdefghijklmnopqrstuv';
vi.mock('@/lib/pictures', async original => ({
  ...(await original<object>()),
  addPicture: vi.fn(async () => ({ key: KEY }))
}));

function Field({ start }: { start: string }) {
  const [text, setText] = useState(start);
  return <PictureTextarea aria-label="Text" value={text} onChange={event => setText(event.target.value)} />;
}
const area = () => screen.getByLabelText<HTMLTextAreaElement>('Text');

test('a pasted picture goes where the cursor is, in a paragraph of its own, and a cross takes it out', async () => {
  render(<Field start="BeforeAfter" />);
  area().setSelectionRange(6, 6);
  await act(async () => {
    fireEvent.paste(area(), {
      clipboardData: { files: [new File(['x'], 'board photo.png', { type: 'image/png' })], getData: () => '' }
    });
  });
  await waitFor(() => expect(area().value).toBe(`Before\n\n![board photo](/api/pictures/${KEY})\n\nAfter`));
  fireEvent.click(screen.getByLabelText('Take out board photo'));
  expect(area().value).toBe('Before\n\n\n\nAfter');
});

test('text from a spreadsheet, which brings a picture along, is pasted as text', async () => {
  render(<Field start="" />);
  const went = fireEvent.paste(area(), {
    clipboardData: { files: [new File(['x'], 'a.png', { type: 'image/png' })], getData: () => 'cells' }
  });
  expect(went).toBe(true);
  expect(area().value).toBe('');
});

test('only pictures of this site are shown', () => {
  const { container } = render(
    <>
      <Prose>{`![Mine](/api/pictures/${KEY}) ![Theirs](https://example.com/track.png)`}</Prose>
      <Inline>{`![Row](/api/pictures/${KEY})`}</Inline>
    </>
  );
  expect([...container.querySelectorAll('img')].map(image => image.getAttribute('src'))).toEqual([
    `/api/pictures/${KEY}`
  ]);
  expect(container.textContent).toContain('[Theirs]');
});
