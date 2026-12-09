import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createInMemoryStorage } from '../../../utils/inMemoryStorage';
import { MAP_PLUGIN } from '../plugins';
import { Onboarding } from './Onboarding';
import { createOnboardingStore, type OnboardingStore } from './onboardingStore';

const graphiql = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  // Selector calls, a stand-in for Onboarding's renders
  reads: 0,
}));

vi.mock('@graphiql/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@graphiql/react')>()),
  useGraphiQL: (select: (state: unknown) => unknown) => {
    graphiql.reads++;
    return select(graphiql.state);
  },
  usePortalContainer: () => undefined,
  isMacOs: false,
}));

const mapData = vi.hoisted(() => ({ calls: 0 }));
vi.mock('../../MapView/mapData', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../MapView/mapData')>();
  return {
    ...actual,
    hasMapData: (response: unknown) => {
      mapData.calls++;
      return actual.hasMapData(response);
    },
  };
});

const RUN_TEXT =
  'Run the query here to see the result. Shortcut: Ctrl + Enter.';
const MAP_TEXT = 'See this result on a map.';

const trip = {
  data: {
    trip: {
      tripPatterns: [
        {
          legs: [
            { mode: 'bus', pointsOnLink: { points: '_p~iF~ps|U_ulLnnqC' } },
          ],
        },
      ],
    },
  },
};

// The elements GraphiQL and EnturBrand render, as the onboarding finds them
const PAGE = `
  <section aria-label="Operation Editor"></section>
  <button data-tour="service">Service</button>
  <button aria-label="Run operation">Run</button>
  <button aria-label="Show tour">?</button>
  <nav class="graphiql-activity-rail">
    <button aria-label="Show Examples"></button>
    <button aria-label="Show Map"></button>
    <button aria-label="Show Search for ID"></button>
  </nav>
`;

let page: HTMLElement;
let store: OnboardingStore;

beforeEach(() => {
  page = document.createElement('div');
  page.innerHTML = PAGE;
  document.body.append(page);
  store = createOnboardingStore(
    createInMemoryStorage(),
    createInMemoryStorage()
  );
  graphiql.state = {
    queryEditor: {},
    isFetching: false,
    visiblePlugin: null,
  };
});

afterEach(() => page.remove());

const setup = (
  props: Partial<React.ComponentProps<typeof Onboarding>> = {}
) => {
  const all = {
    response: undefined,
    tourOpen: false,
    onTourClose: vi.fn(),
    store,
    ...props,
  };
  const view = render(<Onboarding {...all} />);
  return {
    ...view,
    update: (next: Partial<typeof all>) => {
      Object.assign(all, next);
      view.rerender(<Onboarding {...all} />);
    },
  };
};

describe('Run hint', () => {
  test('shows once the editor is ready, and retires when a query runs', async () => {
    graphiql.state.queryEditor = null;
    const { update } = setup();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    graphiql.state.queryEditor = {};
    update({});
    expect(await screen.findByText(RUN_TEXT)).toBeInTheDocument();

    graphiql.state.isFetching = true;
    update({});
    expect(screen.queryByText(RUN_TEXT)).not.toBeInTheDocument();
    expect(store.canShow('run')).toBe(false);
  });

  test('retires when a response arrives, errors included', () => {
    const { update } = setup();
    update({ response: { errors: [{ message: 'Bad query' }] } });
    expect(screen.queryByText(RUN_TEXT)).not.toBeInTheDocument();
    expect(store.canShow('run')).toBe(false);
  });

  test('retires when closed', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText(RUN_TEXT)).not.toBeInTheDocument();
    expect(store.canShow('run')).toBe(false);
  });

  test('does not show once retired', () => {
    store.retire('run');
    setup();
    expect(screen.queryByText(RUN_TEXT)).not.toBeInTheDocument();
  });

  test('shows once its button appears, without anything else re-rendering', async () => {
    const run = page.querySelector('[aria-label="Run operation"]')!;
    run.remove();
    setup();
    expect(screen.queryByText(RUN_TEXT)).not.toBeInTheDocument();

    page.prepend(run);
    expect(await screen.findByText(RUN_TEXT)).toBeInTheDocument();
  });

  test('does not show when the Run button is missing', () => {
    page.querySelector('[aria-label="Run operation"]')?.remove();
    setup();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('Map hint', () => {
  test('shows after a result the map can draw, then retires when Map opens', async () => {
    const { update } = setup();
    update({ response: trip });
    expect(await screen.findByText(MAP_TEXT)).toBeInTheDocument();

    graphiql.state.visiblePlugin = MAP_PLUGIN;
    update({});
    expect(screen.queryByText(MAP_TEXT)).not.toBeInTheDocument();
    expect(store.canShow('map')).toBe(false);
  });

  test('shows when the Run hint has no button to point at', async () => {
    page.querySelector('[aria-label="Run operation"]')?.remove();
    graphiql.state.isFetching = false;
    // A result arrived, but Run's hint never showed
    store = createOnboardingStore(
      createInMemoryStorage(),
      createInMemoryStorage()
    );
    const { update } = setup();
    update({ response: trip });
    expect(await screen.findByText(MAP_TEXT)).toBeInTheDocument();
  });

  test('does not show after a result with nothing to draw', () => {
    const { update } = setup();
    update({ response: { errors: [{ message: 'x' }] } });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('checks a response for map data once, not on every re-render', () => {
    const { update } = setup();
    update({ response: trip });
    const calls = mapData.calls;
    // App re-renders on every keystroke in the editor
    update({});
    update({});
    expect(mapData.calls).toBe(calls);
  });

  test('skips the map check when the Map hint cannot show', () => {
    store.retire('run');
    store.retire('map');
    mapData.calls = 0;
    setup({ response: trip });
    expect(mapData.calls).toBe(0);
  });

  test("ignores the editor's own DOM changes while a hint shows", async () => {
    const editor = page.querySelector('section')!;
    editor.innerHTML = '<div class="monaco-editor"></div>';
    setup();
    await screen.findByText(RUN_TEXT);
    // Let the hint's own follow-up renders settle first
    await new Promise((resolve) => setTimeout(resolve, 50));
    const reads = graphiql.reads;

    editor.firstElementChild!.append(document.createElement('span'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(graphiql.reads).toBe(reads);
  });

  test('only one hint shows at a time', async () => {
    const { update } = setup();
    expect(screen.getAllByRole('status')).toHaveLength(1);
    update({ response: trip });
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(await screen.findByText(MAP_TEXT)).toBeInTheDocument();
  });
});

describe('Tour', () => {
  test('walks through all six steps, then retires the Run hint only', async () => {
    const onTourClose = vi.fn();
    setup({ tourOpen: true, onTourClose });

    const dialog = screen.getByRole('dialog', { name: 'Tour' });
    expect(dialog).toHaveTextContent('1 of 6');
    expect(dialog).toHaveTextContent(
      'Write GraphQL queries here. Suggestions appear as you type (Ctrl + Space shows them any time), and errors are underlined. Results show on the right.'
    );
    expect(
      screen.queryByRole('button', { name: 'Back' })
    ).not.toBeInTheDocument();

    for (let step = 2; step <= 6; step++) {
      await userEvent.click(screen.getByRole('button', { name: 'Next' }));
      expect(screen.getByRole('dialog')).toHaveTextContent(`${step} of 6`);
      if (step === 5) {
        expect(screen.getByRole('dialog')).toHaveTextContent(
          'Draws trips, service journeys, flexible areas and vehicles from the last result.'
        );
      }
    }
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Find the ID of a stop place, quay or other place to use in your query.'
    );

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onTourClose).toHaveBeenCalledTimes(1);
    expect(store.canShow('run')).toBe(false);
    // The Map hint comes when a result can be drawn, which the tour can't show
    expect(store.canShow('map')).toBe(true);
    expect(screen.getByRole('button', { name: 'Show tour' })).toHaveFocus();
  });

  test('Back returns to the previous step', async () => {
    setup({ tourOpen: true });
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('1 of 6');
  });

  test('skips a step whose target is missing', () => {
    page.querySelector('[aria-label="Operation Editor"]')?.remove();
    setup({ tourOpen: true });
    expect(screen.getByRole('dialog')).toHaveTextContent('1 of 5');
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Pick which Entur API to query, and whether to use dev, staging or production.'
    );
  });

  test('hides a showing hint; afterwards Run stays retired but Map can still show', async () => {
    const onTourClose = vi.fn();
    const { update } = setup({ onTourClose });
    expect(await screen.findByText(RUN_TEXT)).toBeInTheDocument();

    update({ tourOpen: true });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    expect(onTourClose).toHaveBeenCalledTimes(1);
    update({ tourOpen: false, response: trip });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByText(MAP_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(RUN_TEXT)).not.toBeInTheDocument();
  });

  test('leaves focus where the user moved it when the tour closes', async () => {
    const onTourClose = vi.fn();
    setup({ tourOpen: true, onTourClose });
    const input = document.createElement('input');
    page.append(input);
    input.focus();

    await userEvent.keyboard('{Escape}');
    expect(onTourClose).toHaveBeenCalledTimes(1);
    expect(input).toHaveFocus();
  });

  test("follows a step's button when GraphiQL replaces it", async () => {
    setup({ tourOpen: true });
    // To the Run step
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));

    const old = page.querySelector('[aria-label="Run operation"]')!;
    const replacement = document.createElement('button');
    replacement.setAttribute('aria-label', 'Run operation');
    old.replaceWith(replacement);

    await waitFor(() =>
      expect(replacement).toHaveAttribute('data-tour-active')
    );
    expect(screen.getByRole('dialog')).toHaveTextContent('3 of 6');
  });

  test("moves on when the current step's button disappears", async () => {
    setup({ tourOpen: true });
    // To the Run step
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));

    page.querySelector('[aria-label="Run operation"]')!.remove();

    await waitFor(() =>
      expect(screen.getByRole('dialog')).toHaveTextContent(
        'Ready-made queries for this API.'
      )
    );
  });

  test('with nothing to show, closes without retiring the hints or moving focus', () => {
    page.innerHTML = '<button aria-label="Show tour">?</button><input />';
    const input = page.querySelector('input')!;
    input.focus();
    const onTourClose = vi.fn();
    setup({ tourOpen: true, onTourClose });

    expect(onTourClose).toHaveBeenCalledTimes(1);
    expect(store.canShow('run')).toBe(true);
    expect(store.canShow('map')).toBe(true);
    expect(input).toHaveFocus();
  });
});
