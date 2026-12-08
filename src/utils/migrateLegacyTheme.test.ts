import { describe, expect, test } from 'vitest';
import { SETTINGS_STORAGE_KEY } from '@graphiql/react';
import { migrateLegacyTheme } from './migrateLegacyTheme';
import { createInMemoryStorage } from './inMemoryStorage';

describe('migrateLegacyTheme', () => {
  test('carries a saved theme over to GraphiQL settings', () => {
    const storage = createInMemoryStorage();
    storage.setItem('theme', 'dark');

    migrateLegacyTheme(storage);

    expect(JSON.parse(storage.getItem(SETTINGS_STORAGE_KEY)!)).toEqual({
      theme: 'dark',
    });
    expect(storage.getItem('theme')).toBeNull();
  });

  test('keeps existing GraphiQL settings', () => {
    const storage = createInMemoryStorage();
    storage.setItem('theme', 'dark');
    storage.setItem(SETTINGS_STORAGE_KEY, '{"theme":"light"}');

    migrateLegacyTheme(storage);

    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBe('{"theme":"light"}');
    expect(storage.getItem('theme')).toBeNull();
  });

  test('does nothing without a saved theme', () => {
    const storage = createInMemoryStorage();

    migrateLegacyTheme(storage);

    expect(storage.length).toBe(0);
  });
});
