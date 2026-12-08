import { SETTINGS_STORAGE_KEY } from '@graphiql/react';

const LEGACY_THEME_KEY = 'theme';
const LEGACY_THEMES = new Set(['light', 'dark']);

/**
 * The theme used to be picked in Shamash's own toolbar and saved under `theme`.
 * GraphiQL's settings own it now, so carry an earlier choice over once.
 *
 * Shamash shares its origin with other apps on api.*.entur.io, so the key is
 * only removed when it holds a value Shamash wrote.
 */
export function migrateLegacyTheme(storage?: Storage) {
  try {
    // Reading window.localStorage itself throws when site data is blocked
    const store = storage ?? window.localStorage;
    const legacy = store.getItem(LEGACY_THEME_KEY);
    if (legacy === null || !LEGACY_THEMES.has(legacy)) return;

    if (store.getItem(SETTINGS_STORAGE_KEY) === null) {
      store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ theme: legacy }));
    }
    store.removeItem(LEGACY_THEME_KEY);
  } catch {
    // Storage is unavailable (blocked site data, private mode): keep defaults
  }
}
