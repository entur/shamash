import { afterEach, describe, expect, test, vi } from 'vitest';
import { SETTINGS_STORAGE_KEY } from '@graphiql/react';
import { migrateLegacyTheme } from './migrateLegacyTheme';
import { createInMemoryStorage } from './inMemoryStorage';

const settingsIn = (storage: Storage) =>
  JSON.parse(storage.getItem(SETTINGS_STORAGE_KEY) ?? 'null');

describe('migrateLegacyTheme', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('carries a saved theme over to GraphiQL settings', () => {
    const storage = createInMemoryStorage();
    storage.setItem('theme', 'dark');

    migrateLegacyTheme(storage);

    expect(settingsIn(storage)).toEqual({ theme: 'dark' });
    expect(storage.getItem('theme')).toBeNull();
  });

  test('replaces the theme that was forced on GraphiQL with the saved one', () => {
    const storage = createInMemoryStorage();
    storage.setItem('theme', 'dark');
    storage.setItem(SETTINGS_STORAGE_KEY, '{"theme":"light"}');

    migrateLegacyTheme(storage);

    expect(settingsIn(storage)).toEqual({ theme: 'dark' });
  });

  test('lets GraphiQL follow the system when no theme was picked', () => {
    const storage = createInMemoryStorage();
    storage.setItem(
      SETTINGS_STORAGE_KEY,
      '{"theme":"dark","density":"compact"}'
    );

    migrateLegacyTheme(storage);

    expect(settingsIn(storage)).toEqual({ density: 'compact' });
  });

  test('removes settings that held only the forced theme', () => {
    const storage = createInMemoryStorage();
    storage.setItem(SETTINGS_STORAGE_KEY, '{"theme":"dark"}');

    migrateLegacyTheme(storage);

    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBeNull();
  });

  test('runs only once, so a theme picked later is kept', () => {
    const storage = createInMemoryStorage();
    migrateLegacyTheme(storage);
    storage.setItem(SETTINGS_STORAGE_KEY, '{"theme":"dark"}');

    migrateLegacyTheme(storage);

    expect(settingsIn(storage)).toEqual({ theme: 'dark' });
  });

  test('leaves a `theme` value it did not write alone', () => {
    const storage = createInMemoryStorage();
    storage.setItem('theme', 'system');

    migrateLegacyTheme(storage);

    expect(storage.getItem('theme')).toBe('system');
    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBeNull();
  });

  test('keeps settings it cannot read', () => {
    const storage = createInMemoryStorage();
    storage.setItem(SETTINGS_STORAGE_KEY, 'not json');

    migrateLegacyTheme(storage);

    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBe('not json');
  });

  test('does not throw when localStorage is blocked', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access is denied', 'SecurityError');
    });

    expect(() => migrateLegacyTheme()).not.toThrow();
  });
});
