import { expect, test } from 'vitest';
import { isApple } from './keys';

test('only Apple has the other key', () => {
  for (const platform of ['MacIntel', 'macOS', 'iPhone', 'iPad']) expect(isApple(platform)).toBe(true);
  for (const platform of ['Win32', 'Windows', 'Linux x86_64', 'Android', 'Chrome OS', ''])
    expect(isApple(platform)).toBe(false);
});
