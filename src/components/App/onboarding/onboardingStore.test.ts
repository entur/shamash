import { describe, expect, test } from 'vitest';
import { createInMemoryStorage } from '../../../utils/inMemoryStorage';
import { createOnboardingStore, MAX_VISITS } from './onboardingStore';

const KEY = 'shamash:onboarding';

const stored = (local: Storage) => JSON.parse(local.getItem(KEY) ?? '{}');

describe('createOnboardingStore', () => {
  test('shows every hint at first', () => {
    const store = createOnboardingStore(
      createInMemoryStorage(),
      createInMemoryStorage()
    );
    expect(store.canShow('run')).toBe(true);
    expect(store.canShow('map')).toBe(true);
  });

  test('a retired hint stays retired, also for the next visit', () => {
    const local = createInMemoryStorage();
    createOnboardingStore(local, createInMemoryStorage()).retire('run');

    const next = createOnboardingStore(local, createInMemoryStorage());
    expect(next.canShow('run')).toBe(false);
    expect(next.canShow('map')).toBe(true);
  });

  test('counts a session once, however often the page reloads', () => {
    const local = createInMemoryStorage();
    const session = createInMemoryStorage();
    for (let i = 0; i < 3; i++) {
      createOnboardingStore(local, session).recordShown('run');
    }
    expect(stored(local).run.visits).toBe(1);
  });

  test(`shows a hint on ${MAX_VISITS} visits, then stops`, () => {
    const local = createInMemoryStorage();
    for (let visit = 1; visit <= MAX_VISITS; visit++) {
      const store = createOnboardingStore(local, createInMemoryStorage());
      expect(store.canShow('run')).toBe(true);
      store.recordShown('run');
      // Keeps showing for the rest of the visit it was counted in
      expect(store.canShow('run')).toBe(true);
    }
    const after = createOnboardingStore(local, createInMemoryStorage());
    expect(after.canShow('run')).toBe(false);
    expect(after.canShow('map')).toBe(true);
  });

  test.each(['not json', '[]', '{"run":"x"}', 'null'])(
    'treats %s as nothing seen',
    (value) => {
      const local = createInMemoryStorage();
      local.setItem(KEY, value);
      const store = createOnboardingStore(local, createInMemoryStorage());
      expect(store.canShow('run')).toBe(true);
      store.recordShown('run');
      expect(stored(local).run.visits).toBe(1);
    }
  );

  test('keeps working in memory when storage throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    const store = createOnboardingStore(broken, broken);
    expect(store.canShow('run')).toBe(true);
    store.recordShown('run');
    store.retire('run');
    expect(store.canShow('run')).toBe(false);
    expect(store.canShow('map')).toBe(true);
  });

  test('a hint retired in another tab stays retired when this tab writes', () => {
    const local = createInMemoryStorage();
    const tabA = createOnboardingStore(local, createInMemoryStorage());
    const tabB = createOnboardingStore(local, createInMemoryStorage());

    tabA.retire('map');
    tabB.retire('run');

    const later = createOnboardingStore(local, createInMemoryStorage());
    expect(later.canShow('map')).toBe(false);
    expect(later.canShow('run')).toBe(false);
  });

  test.each([-1_000_000, 1.5, Number.NaN])(
    'counts a stored visit total of %s as none, so the limit still applies',
    (visits) => {
      const local = createInMemoryStorage();
      local.setItem(KEY, JSON.stringify({ run: { visits } }));
      for (let visit = 1; visit <= MAX_VISITS; visit++) {
        createOnboardingStore(local, createInMemoryStorage()).recordShown(
          'run'
        );
      }
      expect(
        createOnboardingStore(local, createInMemoryStorage()).canShow('run')
      ).toBe(false);
    }
  );
});
