import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { Broken } from './broken';

const Bad = () => {
  throw new Error('x');
};
test('a page that breaks says so, and the next page works', () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { rerender } = render(
    <Broken at="/a">
      <Bad />
    </Broken>
  );
  expect(screen.getByRole('alert').textContent).toContain('This page broke');
  rerender(
    <Broken at="/b">
      <p>Fine</p>
    </Broken>
  );
  expect(screen.getByText('Fine')).toBeTruthy();
  quiet.mockRestore();
});
