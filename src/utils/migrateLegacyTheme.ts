import { SETTINGS_STORAGE_KEY } from '@graphiql/react';

const LEGACY_THEME_KEY = 'theme';
const LEGACY_THEMES = new Set(['light', 'dark']);
const MIGRATED_KEY = 'shamash:theme-migrated';

/**
 * The theme used to be picked in Shamash's own toolbar and saved under `theme`.
 * Shamash then forced it on GraphiQL, which saved the forced value in its own
 * settings and hid its theme control. GraphiQL's settings own the theme now,
 * so once: keep the user's earlier choice, else let GraphiQL follow the system.
 *
 * Shamash shares its origin with other apps on api.*.entur.io, so the legacy
 * key is only removed when it holds a value Shamash wrote.
 */
export function migrateLegacyTheme(storage?: Storage) {
  try {
    // Reading window.localStorage itself throws when site data is blocked
    const store = storage ?? window.localStorage;
    if (store.getItem(MIGRATED_KEY) !== null) return;

    const legacy = store.getItem(LEGACY_THEME_KEY);
    const theme = legacy !== null && LEGACY_THEMES.has(legacy) ? legacy : null;

    // The saved theme was forced by Shamash, not picked in GraphiQL
    const saved = store.getItem(SETTINGS_STORAGE_KEY);
    const settings = saved ? JSON.parse(saved) : {};
    delete settings.theme;
    if (theme) settings.theme = theme;

    if (Object.keys(settings).length > 0) {
      store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } else {
      store.removeItem(SETTINGS_STORAGE_KEY);
    }
    if (theme) store.removeItem(LEGACY_THEME_KEY);
    store.setItem(MIGRATED_KEY, '1');
  } catch {
    // Storage is unavailable or holds something unexpected: keep defaults
  }
}
