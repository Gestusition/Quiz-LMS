import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { Inline } from './prose';

test('a sign or a number in front of a short text stays what it is', () => {
  for (const text of ['-', '+', '*', '1. April', '- 3', '# of rows', '---', '> 5', '-1.5', '2) b']) {
    const { container, unmount } = render(<Inline>{text}</Inline>);
    expect(container.textContent).toBe(text);
    expect(container.querySelector('ul, ol, h1, h2, hr, blockquote')).toBeNull();
    unmount();
  }
  expect(render(<Inline>{'**bold** and $x$'}</Inline>).container.querySelector('strong, .katex')).not.toBeNull();
});
