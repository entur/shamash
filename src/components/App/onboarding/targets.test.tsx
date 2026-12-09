import React from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { GraphiQL } from 'graphiql';
import { createTransport } from '@graphiql/toolkit';
import EnturBrand from '../EnturBrand';
import { PLUGINS } from '../plugins';
import { findTarget, TARGET_SELECTORS, type TargetId } from './targets';

vi.mock('../../../static/images/entur.png', () => ({ default: 'entur.png' }));
vi.mock('../../../static/images/entur-white.png', () => ({
  default: 'entur-white.png',
}));
vi.mock('graphiql/style.css', () => ({}));

// The editors need Monaco, which doesn't run in jsdom. The app's real
// <GraphiQL> renders around them; a stub that accepts any call stands in for
// Monaco.
const monaco = vi.hoisted(() => {
  const stub: object = new Proxy(() => stub, {
    get: (_, key) => (key === 'then' ? undefined : stub),
  });
  // A module whose every export is the stub
  const module = new Proxy(
    {},
    {
      get: (_, key) => (key === 'then' ? undefined : stub),
      has: (_, key) => key !== 'then',
    }
  );
  return { stub, module };
});
vi.mock('monaco-graphql/esm/monaco-editor.js', () => monaco.module);
vi.mock('monaco-graphql/esm/lite.js', () => monaco.module);
vi.mock('monaco-editor/languages/features/json/register', () => monaco.module);

// jsdom has no matchMedia; GraphiQL reads it for the system theme
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
})) as never;

// Introspection never answers, so nothing goes over the network
const transport = createTransport({
  url: 'https://api.example.test/graphql',
  fetch: () => new Promise<Response>(() => {}),
});

// Fails when a GraphiQL upgrade renames a button the onboarding points at
describe('onboarding targets in GraphiQL', () => {
  const renderGraphiQL = () =>
    render(
      <GraphiQL
        transport={transport}
        plugins={PLUGINS}
        brand={
          <EnturBrand
            services={[{ id: 'journey-planner-v3', name: 'JP' }]}
            currentServiceId="journey-planner-v3"
            onServiceChange={vi.fn()}
            environment="dev"
            isLocal={false}
            onEnvironmentChange={vi.fn()}
            onShowTour={vi.fn()}
          />
        }
      />
    );

  test.each(Object.keys(TARGET_SELECTORS) as TargetId[])(
    'finds %s',
    async (id) => {
      renderGraphiQL();
      await waitFor(() => expect(findTarget(id)).not.toBeNull());
    }
  );

  test('still finds the Map icon once its panel is open', async () => {
    renderGraphiQL();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Show Map' })
    );
    expect(screen.getByRole('button', { name: 'Hide Map' })).toBe(
      findTarget('map')
    );
  });

  test("opens GraphiQL's settings from the top bar", async () => {
    const { container } = renderGraphiQL();
    const topBar = container.querySelector<HTMLElement>('.graphiql-top-bar')!;
    const button = within(topBar).getByRole('button', { name: 'Settings' });

    await userEvent.click(button);
    const dialog = await screen.findByRole('dialog', { name: 'Settings' });
    expect(
      within(dialog).getByRole('heading', { name: 'Persist headers' })
    ).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(button).toHaveFocus();
  });

  test('the settings shortcut opens one dialog and returns focus to the top bar', async () => {
    const { container } = renderGraphiQL();
    const topBar = container.querySelector<HTMLElement>('.graphiql-top-bar')!;
    const button = within(topBar).getByRole('button', { name: 'Settings' });

    // Cmd + , on a Mac, Ctrl + , elsewhere
    fireEvent.keyDown(document.body, {
      key: ',',
      metaKey: true,
      ctrlKey: true,
    });
    const dialog = await screen.findByRole('dialog', { name: 'Settings' });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(button).toHaveFocus();
  });

  test('puts Tour, then Settings, at the far right of the top bar, after Run', () => {
    const { container } = renderGraphiQL();
    const topBar = container.querySelector<HTMLElement>('.graphiql-top-bar')!;
    const [run, tour, settings] = [
      'Run operation',
      'Show tour',
      'Settings',
    ].map((name) => within(topBar).getByRole('button', { name }));
    expect(topBar.lastElementChild).toBe(settings);
    expect(settings.previousElementSibling).toBe(tour);
    expect(
      run.compareDocumentPosition(tour) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });
});
