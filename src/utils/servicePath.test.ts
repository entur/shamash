import { describe, expect, test } from 'vitest';
import { exampleHref, servicePath } from './servicePath';

describe('servicePath', () => {
  test('puts the service under the base path', () => {
    expect(servicePath('mobility')).toBe('/mobility');
  });

  test('links to an example by its encoded key', () => {
    expect(exampleHref('journey-planner-v3', 'trip & stops')).toBe(
      '/journey-planner-v3?example=trip%20%26%20stops'
    );
  });
});
