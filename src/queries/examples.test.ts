import { describe, expect, test } from 'vitest';

// Every example and default query, as the app loads them
const modules = import.meta.glob<{ default: { query: string } }>(
  ['./**/*.ts', '!./**/index.ts', '!./**/*.test.ts'],
  { eager: true }
);

describe('example queries', () => {
  test.each(Object.entries(modules))(
    "%s doesn't open with GraphiQL's welcome text; the tour explains the editor",
    (_, module) => {
      expect(module.default.query).not.toMatch(/Welcome to GraphiQL/);
    }
  );

  test.each(Object.entries(modules))(
    '%s starts on line 1, not after an empty line',
    (_, module) => {
      expect(module.default.query).not.toMatch(/^[ \t]*\n/);
    }
  );
});
