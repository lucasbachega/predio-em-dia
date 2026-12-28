import { compactJson } from './json';

it('compactJson remove campos undefined e mantém null', () => {
  expect(compactJson({ a: 1, b: undefined, c: null })).toEqual({ a: 1, c: null });
});
