import { SETTINGS_STORAGE_KEY } from '@graphiql/react';

const LEGACY_THEME_KEY = 'theme';

/**
 * The theme used to be picked in Shamash's own toolbar and saved under `theme`.
 * GraphiQL's settings own it now, so carry an earlier choice over once.
 */
export function migrateLegacyTheme(storage: Storage = window.localStorage) {
  try {
    const legacy = storage.getItem(LEGACY_THEME_KEY);
    if (legacy === null) return;

    if (
      (legacy === 'light' || legacy === 'dark') &&
      storage.getItem(SETTINGS_STORAGE_KEY) === null
    ) {
      storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ theme: legacy }));
    }
    storage.removeItem(LEGACY_THEME_KEY);
  } catch {
    // Storage can be unavailable (private mode, blocked cookies)
  }
}
