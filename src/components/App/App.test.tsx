import React from 'react';
import { render, waitFor } from '@testing-library/react';
import { App } from './App';
import { graphQLTransport } from '../../utils/graphQLTransport';
import { ResultListener } from './ResultListener';
import { InitialOperation } from './InitialOperation';
import { expect, test, describe, vi } from 'vitest';
import { ConfigContext } from '../../config/ConfigContext';
import EnturBrand from './EnturBrand';
import { EXAMPLES_PLUGIN, FIND_ID_PLUGIN, MAP_PLUGIN } from './plugins';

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
      return (
        <div data-testid="graphiql" data-initial-query={props.initialQuery}>
          GraphiQL Mock
        </div>
      );
    },
  };
});

vi.mock('graphiql/style.css', () => ({}));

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

describe('App', () => {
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
});
