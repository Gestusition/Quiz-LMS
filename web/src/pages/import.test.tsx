import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { client } from '@/lib/api';
import type { ImportRow } from '../../../shared/import';
import { ImportPage } from './import';

const sent: { rows: ImportRow[]; check: boolean }[] = [];
beforeEach(() => {
  sent.length = 0;
  client.clear();
  client.setQueryData(['/session'], {
    user: { id: 1, role: 'admin', name: 'A', number: 'a' },
    schoolName: '',
    timeZone: '',
    needsSetup: false
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (!String(url).endsWith('/import'))
        return new Response(String(url).includes('school') ? '{"faculties":[],"terms":[]}' : '[]');
      const body = JSON.parse(String(init!.body)) as { rows: ImportRow[]; check: boolean };
      sent.push(body);
      const rows = body.rows.map(row =>
        row.name ? { does: 'add', problems: {} } : { does: 'wrong', problems: { name: 'Please fill this in.' } }
      );
      return new Response(JSON.stringify({ rows, written: !body.check }));
    })
  );
});

test('a pasted table is checked, a wrong cell is repaired in place, and then it is read in', async () => {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/import?kind=people']}>
        <ImportPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
  await act(async () => {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.assign(event, { clipboardData: { getData: () => 'Number\tName\n1\tAda\n2\t\n' } });
    document.body.dispatchEvent(event);
  });
  expect(await screen.findByText('Please fill this in.', {}, { timeout: 2000 })).toBeTruthy();
  const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Read in without the 1 wrong' });
  expect(save.disabled).toBe(false);
  fireEvent.change(screen.getByLabelText('Row 2, Name'), { target: { value: 'Bora' } });
  await waitFor(() => expect(save.textContent).toBe('Read in'), { timeout: 2000 });
  fireEvent.click(save);
  await waitFor(() => expect(sent.at(-1)).toMatchObject({ check: false, skipWrong: false }));
  expect(sent.at(-1)!.rows).toEqual([
    { number: '1', name: 'Ada' },
    { number: '2', name: 'Bora' }
  ]);
});
