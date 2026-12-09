export type HintId = 'run' | 'map';

/** A hint ignored on this many visits stops showing. */
export const MAX_VISITS = 3;

const KEY = 'shamash:onboarding';
const sessionKey = (id: HintId) => `${KEY}:${id}`;
export const HINT_IDS: HintId[] = ['run', 'map'];

interface HintState {
  retired?: boolean;
  /** Browser sessions in which the hint has shown. */
  visits?: number;
}
type State = Partial<Record<HintId, HintState>>;

export interface OnboardingStore {
  /** Not retired, and either under MAX_VISITS or already counted this session. */
  canShow(id: HintId): boolean;
  /** Counts this session as a visit for the hint, once per session. */
  recordShown(id: HintId): void;
  retire(id: HintId): void;
}

// Reading window.localStorage itself throws when site data is blocked
const defaultStorage = (name: 'localStorage' | 'sessionStorage') => {
  try {
    return window[name];
  } catch {
    return undefined;
  }
};

const read = (storage: Storage | undefined, key: string) => {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
};

const write = (storage: Storage | undefined, key: string, value: string) => {
  try {
    storage?.setItem(key, value);
  } catch {
    // Storage is full or blocked: the state lives in memory for this visit
  }
};

// Anything else under the key (another app on the same origin, an older
// shape) counts as nothing seen
const parse = (raw: string | null): State => {
  try {
    const value: unknown = raw === null ? null : JSON.parse(raw);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return {};
    }
    const state: State = {};
    for (const id of HINT_IDS) {
      const hint = (value as Record<string, unknown>)[id];
      if (typeof hint !== 'object' || hint === null) continue;
      const { retired, visits } = hint as Record<string, unknown>;
      state[id] = {
        retired: retired === true,
        // A negative or fractional count would never reach the limit
        visits:
          typeof visits === 'number' && Number.isInteger(visits) && visits >= 0
            ? visits
            : 0,
      };
    }
    return state;
  } catch {
    return {};
  }
};

/**
 * Remembers which onboarding hints someone has seen. A hint retires when they
 * act on it or close it, or once it has shown on MAX_VISITS browser sessions.
 * Opening an example reloads the page, so visits count sessions, not loads.
 */
export function createOnboardingStore(
  local: Storage | undefined = defaultStorage('localStorage'),
  session: Storage | undefined = defaultStorage('sessionStorage')
): OnboardingStore {
  const state = parse(read(local, KEY));
  const counted = new Set(
    HINT_IDS.filter((id) => read(session, sessionKey(id)) !== null)
  );

  // Another tab may have written since this page loaded: merge with what is
  // stored, so a hint retired there is never brought back from here
  const update = (id: HintId, patch: HintState) => {
    state[id] = { ...state[id], ...patch };
    const stored = parse(read(local, KEY));
    for (const hintId of HINT_IDS) {
      const ours = state[hintId];
      const theirs = stored[hintId];
      if (!ours && !theirs) continue;
      state[hintId] = {
        retired: Boolean(ours?.retired || theirs?.retired),
        visits: Math.max(ours?.visits ?? 0, theirs?.visits ?? 0),
      };
    }
    write(local, KEY, JSON.stringify(state));
  };

  return {
    canShow(id) {
      if (state[id]?.retired) return false;
      return counted.has(id) || (state[id]?.visits ?? 0) < MAX_VISITS;
    },
    recordShown(id) {
      if (counted.has(id)) return;
      counted.add(id);
      write(session, sessionKey(id), '1');
      update(id, { visits: (state[id]?.visits ?? 0) + 1 });
    },
    retire(id) {
      update(id, { retired: true });
    },
  };
}
