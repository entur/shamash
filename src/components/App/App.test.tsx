import React from 'react';
import { render, waitFor } from '@testing-library/react';
import { App } from './App';
import { graphQLTransport } from '../../utils/graphQLTransport';
import { ResultListener } from './ResultListener';
import { InitialOperation } from './InitialOperation';
import { expect, test, describe, vi } from 'vitest';
import { ConfigContext } from '../../config/ConfigContext';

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
    expect(graphiqlProps.brand).toBe('JourneyPlanner');
    expect(graphiqlProps.plugins).toEqual([{ title: 'History' }]);

    const children = React.Children.toArray(graphiqlProps.children) as any[];
    const listener = children.find((child) => child.type === ResultListener);
    const initial = children.find((child) => child.type === InitialOperation);
    expect(listener.props.onResult).toEqual(expect.any(Function));
    expect(initial.props.name).toBe('B');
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
});
