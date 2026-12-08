import { describe, expect, test, vi } from 'vitest';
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

  test('leaves a `theme` value it did not write alone', () => {
    const storage = createInMemoryStorage();
    storage.setItem('theme', 'system');

    migrateLegacyTheme(storage);

    expect(storage.getItem('theme')).toBe('system');
    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBeNull();
  });

  test('does not throw when localStorage is blocked', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access is denied', 'SecurityError');
    });

    expect(() => migrateLegacyTheme()).not.toThrow();
    vi.restoreAllMocks();
  });

  test('does nothing without a saved theme', () => {
    const storage = createInMemoryStorage();

    migrateLegacyTheme(storage);

    expect(storage).toHaveLength(0);
  });
});
