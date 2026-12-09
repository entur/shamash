import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import {
  ActivityRail,
  ExecuteButton,
  GraphiQLProvider,
  Tooltip,
} from '@graphiql/react';
import { createTransport } from '@graphiql/toolkit';
import EnturBrand from '../EnturBrand';
import { PLUGINS } from '../plugins';
import { findTarget, TARGET_SELECTORS, type TargetId } from './targets';

vi.mock('../../../static/images/entur.png', () => ({ default: 'entur.png' }));
vi.mock('../../../static/images/entur-white.png', () => ({
  default: 'entur-white.png',
}));

// The full <GraphiQL> needs Monaco, which doesn't run in jsdom, so the tests
// render GraphiQL's own sidebar and Run button instead. The provider still
// loads Monaco in the background: a stub that accepts any call stands in.
const monacoStub = vi.hoisted(() => {
  const stub: object = new Proxy(() => stub, {
    get: (_, key) => (key === 'then' ? undefined : stub),
  });
  return stub;
});
vi.mock('monaco-graphql/esm/monaco-editor.js', () => ({
  editor: monacoStub,
}));
vi.mock('monaco-graphql/esm/lite.js', () => ({ initializeMode: monacoStub }));
vi.mock('monaco-editor/languages/features/json/register', () => ({
  jsonDefaults: monacoStub,
}));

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
      <GraphiQLProvider transport={transport} plugins={PLUGINS}>
        <Tooltip.Provider>
          <EnturBrand
            services={[{ id: 'journey-planner-v3', name: 'JP' }]}
            currentServiceId="journey-planner-v3"
            onServiceChange={vi.fn()}
            environment="dev"
            isLocal={false}
            onEnvironmentChange={vi.fn()}
            onShowTour={vi.fn()}
          />
          <ExecuteButton />
          <ActivityRail />
        </Tooltip.Provider>
      </GraphiQLProvider>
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
});
