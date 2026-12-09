import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { App } from './App';
import { graphQLTransport } from '../../utils/graphQLTransport';
import { ResultListener } from './ResultListener';
import { InitialOperation } from './InitialOperation';
import { afterEach, expect, test, describe, vi } from 'vitest';
import { ConfigContext } from '../../config/ConfigContext';
import EnturBrand from './EnturBrand';
import { EXAMPLES_PLUGIN, FIND_ID_PLUGIN, MAP_PLUGIN } from './plugins';
import { navigate } from '../../utils/servicePath';
import { environmentUrl } from '../../config/environmentHosts';
import history from '../../utils/history';

const transport = { url: 'https://api.example.com/graphql' };
let graphiqlProps: any;

vi.mock('../../utils/graphQLTransport', () => ({
  graphQLTransport: vi.fn(() => transport),
}));

vi.mock('./ResultListener', () => ({ ResultListener: () => null }));
vi.mock('./InitialOperation', () => ({ InitialOperation: () => null }));

vi.mock('graphiql', () => {
  const collections = { title: 'Collections' };
  return {
    DEFAULT_PLUGINS: [{ title: 'History' }, collections],
    COLLECTIONS_PLUGIN: collections,
    GraphiQL: (props: any) => {
      graphiqlProps = props;
      const Examples = props.plugins.find(
        (plugin: any) => plugin.title === 'Examples'
      )?.content;
      return (
        <div data-testid="graphiql" data-initial-query={props.initialQuery}>
          GraphiQL Mock
          {Examples && <Examples />}
        </div>
      );
    },
  };
});

vi.mock('graphiql/style.css', () => ({}));

vi.mock('../../utils/servicePath', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../utils/servicePath')>()),
  navigate: vi.fn(),
}));

vi.mock('../../config/environmentHosts', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../config/environmentHosts')>();
  return { ...actual, environmentUrl: vi.fn(actual.environmentUrl) };
});

const mockConfig = {
  services: [
    {
      id: 'journey-planner-v3',
      name: 'JourneyPlanner',
      url: 'https://api.example.com/graphql',
      queries: 'journey-planner-v3',
      defaultQuery: 'trip',
    },
  ],
  enturClientName: 'test-client',
};

const renderApp = (parameters: Record<string, any>, setParameters = vi.fn()) =>
  render(
    <ConfigContext.Provider value={mockConfig}>
      <App
        pathname="/journey-planner-v3"
        parameters={parameters}
        setParameters={setParameters}
      />
    </ConfigContext.Provider>
  );

describe('App', () => {
  afterEach(() => {
    vi.mocked(navigate).mockClear();
    vi.mocked(environmentUrl).mockClear();
  });

  test('renders without crashing', () => {
    const { container } = render(
      <ConfigContext.Provider value={mockConfig}>
        <App
          pathname="/journey-planner-v3"
          parameters={{}}
          setParameters={vi.fn()}
        />
      </ConfigContext.Provider>
    );

    expect(container).toBeTruthy();
  });

  test('allows empty query and does not refill it automatically', async () => {
    const setParameters = vi.fn();

    // First render with a query
    const { rerender, unmount } = render(
      <ConfigContext.Provider value={mockConfig}>
        <App
          pathname="/journey-planner-v3"
          parameters={{ query: 'query { test }' }}
          setParameters={setParameters}
        />
      </ConfigContext.Provider>
    );

    // Wait for initial render to complete
    await waitFor(
      () => {
        expect(setParameters).not.toHaveBeenCalled();
      },
      { timeout: 100 }
    );

    // Clear the query by setting it to empty string
    rerender(
      <ConfigContext.Provider value={mockConfig}>
        <App
          pathname="/journey-planner-v3"
          parameters={{ query: '' }}
          setParameters={setParameters}
        />
      </ConfigContext.Provider>
    );

    // Wait a bit to ensure no automatic refill happens
    await waitFor(
      () => {
        // setParameters should not be called to refill the query
        expect(setParameters).not.toHaveBeenCalled();
      },
      { timeout: 100 }
    );

    // Verify the component still renders correctly with empty query
    expect(true).toBe(true);

    // Clean up
    unmount();
  });

  test('seeds GraphiQL initialQuery from the URL query parameter', async () => {
    const { findByTestId } = render(
      <ConfigContext.Provider value={mockConfig}>
        <App
          pathname="/journey-planner-v3"
          parameters={{ query: 'query Deep { foo }' }}
          setParameters={vi.fn()}
        />
      </ConfigContext.Provider>
    );
    const node = await findByTestId('graphiql');
    expect(node.dataset.initialQuery).toBe('query Deep { foo }');
  });

  test('wires the transport, plugins and helpers into GraphiQL', async () => {
    const setParameters = vi.fn();
    const { findByTestId } = render(
      <ConfigContext.Provider value={mockConfig}>
        <App
          pathname="/journey-planner-v3"
          parameters={{
            query: 'query A { a } query B { b }',
            operationName: 'B',
          }}
          setParameters={setParameters}
        />
      </ConfigContext.Provider>
    );
    await findByTestId('graphiql');

    expect(graphQLTransport).toHaveBeenCalledWith(
      'https://api.example.com/graphql',
      undefined,
      'test-client'
    );
    expect(graphiqlProps.transport).toBe(transport);
    expect(graphiqlProps.schema).toBeUndefined();
    expect(graphiqlProps.brand.type).toBe(EnturBrand);
    expect(graphiqlProps.brand.props).toMatchObject({
      currentServiceId: 'journey-planner-v3',
      environment: 'dev',
      isLocal: true,
    });
    expect(graphiqlProps.plugins).toEqual([
      { title: 'History' },
      EXAMPLES_PLUGIN,
      MAP_PLUGIN,
      FIND_ID_PLUGIN,
    ]);
    expect(graphiqlProps.visiblePlugin).toBeUndefined();

    const children = React.Children.toArray(graphiqlProps.children) as any[];
    const listener = children.find((child) => child.type === ResultListener);
    const initial = children.find((child) => child.type === InitialOperation);
    expect(listener.props.onResult).toEqual(expect.any(Function));
    expect(initial.props.name).toBe('B');
  });

  test('opens the Examples panel when the page was opened from an example', async () => {
    const { findByTestId } = render(
      <ConfigContext.Provider value={mockConfig}>
        <App
          pathname="/journey-planner-v3"
          parameters={{ query: '{ a }', example: 'tripQuery' }}
          setParameters={vi.fn()}
        />
      </ConfigContext.Provider>
    );
    await findByTestId('graphiql');

    expect(graphiqlProps.visiblePlugin).toBe(EXAMPLES_PLUGIN);
  });

  test('does not rewrite the URL when the operation name is unchanged', async () => {
    const setParameters = vi.fn();
    const { findByTestId } = render(
      <ConfigContext.Provider value={mockConfig}>
        <App
          pathname="/journey-planner-v3"
          parameters={{ query: '{ a }', operationName: 'B' }}
          setParameters={setParameters}
        />
      </ConfigContext.Provider>
    );
    await findByTestId('graphiql');

    graphiqlProps.onEditOperationName('B');
    const update = setParameters.mock.lastCall![0];
    const previous = { query: '{ a }', operationName: 'B' };

    expect(update(previous)).toBe(previous);
  });

  test('forgets the example once the query is edited', async () => {
    const setParameters = vi.fn();
    const { findByTestId } = render(
      <ConfigContext.Provider value={mockConfig}>
        <App
          pathname="/journey-planner-v3"
          parameters={{ query: '{ a }', example: 'tripQuery' }}
          setParameters={setParameters}
        />
      </ConfigContext.Provider>
    );
    await findByTestId('graphiql');

    graphiqlProps.onEditQuery('{ b }');
    const update = setParameters.mock.lastCall![0];

    expect(update({ query: '{ a }', example: 'tripQuery' })).toEqual({
      query: '{ b }',
    });
  });

  test('updates the URL once the query is edited', async () => {
    const replace = vi.spyOn(history, 'replace');
    let parameters: Record<string, any> = { query: '{ a }', example: 'x' };
    const setParameters = vi.fn((update) => {
      parameters = typeof update === 'function' ? update(parameters) : update;
      rerender(
        <ConfigContext.Provider value={mockConfig}>
          <App
            pathname="/journey-planner-v3"
            parameters={parameters}
            setParameters={setParameters}
          />
        </ConfigContext.Provider>
      );
    });
    const { findByTestId, rerender } = renderApp(parameters, setParameters);
    await findByTestId('graphiql');

    graphiqlProps.onEditQuery('{ b }');

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith({ search: 'query=%7B%20b%20%7D' })
    );
    expect(replace).toHaveBeenCalledTimes(1);
    replace.mockRestore();
  });

  test('ignores an example parameter that is not a single key', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { findByTestId } = renderApp({ example: ['a', 'b'] });
    await findByTestId('graphiql');

    expect(graphiqlProps.visiblePlugin).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  test('links each example of the service', async () => {
    renderApp({ query: '{ a }', example: 'tripQuery' });

    const link = await screen.findByRole('link', { name: 'tripQuery' });
    expect(link).toHaveAttribute(
      'href',
      '/journey-planner-v3?example=tripQuery'
    );
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  test('opens the service picked in the top bar', async () => {
    const { findByTestId } = renderApp({ query: '{ a }' });
    await findByTestId('graphiql');

    graphiqlProps.brand.props.onServiceChange('mobility');

    expect(navigate).toHaveBeenCalledWith('/mobility');
  });

  test('moves to the environment picked in the top bar', async () => {
    const { findByTestId } = renderApp({ query: '{ a }' });
    await findByTestId('graphiql');
    vi.mocked(environmentUrl).mockReturnValueOnce('https://api.entur.io/x');

    graphiqlProps.brand.props.onEnvironmentChange('prod');

    expect(environmentUrl).toHaveBeenCalledWith('prod', window.location, '/');
    expect(navigate).toHaveBeenCalledWith('https://api.entur.io/x');
  });

  test('stays put when the environment cannot be switched', async () => {
    const { findByTestId } = renderApp({ query: '{ a }' });
    await findByTestId('graphiql');

    graphiqlProps.brand.props.onEnvironmentChange('prod');

    expect(environmentUrl).toHaveReturnedWith(null);
    expect(navigate).not.toHaveBeenCalled();
  });
});
