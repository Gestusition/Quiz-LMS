import { expect, test } from 'vitest';
import { addressOf, exampleOf } from './try-it';

test('a body to start from has the required fields, and the first of several shapes', () => {
  expect(
    exampleOf({
      type: 'object',
      required: ['a', 'b', 'c'],
      properties: {
        a: { type: 'integer', minimum: 5 },
        b: { oneOf: [{ type: 'object', required: ['kind'], properties: { kind: { const: 'x' } } }] },
        c: { type: 'array', items: { type: 'string', enum: ['one', 'two'] } },
        d: { type: 'string' }
      }
    })
  ).toEqual({ a: 5, b: { kind: 'x' }, c: ['one'] });
});

test('values go into the path and the query, and nothing breaks out of its place', () => {
  const parameters = [
    { name: 'id', in: 'path', required: true, schema: {} },
    { name: 'q', in: 'query', required: false, schema: {} },
    { name: 'page', in: 'query', required: false, schema: {} }
  ];
  expect(addressOf('/work/{id}/results', parameters, { id: '../7', q: 'a&b' })).toBe(
    '/api/work/..%2F7/results?q=a%26b'
  );
});
