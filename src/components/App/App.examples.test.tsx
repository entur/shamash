import React, { useImperativeHandle } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import ConnectedApp from './App';
import {
  departureBoardQuery,
  tripQuery,
  viaTripQuery,
} from '../../queries/journey-planner-v3';

// What the editors hold, and whether they have finished loading
const editors = { query: '', variables: '', ready: true };
let graphiqlProps: any;
let onResult: (body: unknown) => void;

vi.mock('../../config/ConfigContext', async (importOriginal) => {
  const config = {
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
  return {
    ...(await importOriginal<typeof import('../../config/ConfigContext')>()),
    useFetchConfig: () => config,
  };
});
vi.mock('../../utils/graphQLTransport', () => ({
  graphQLTransport: () => ({}),
}));
vi.mock('./InitialOperation', () => ({ InitialOperation: () => null }));
vi.mock('./onboarding', () => ({
  Onboarding: () => null,
  createOnboardingStore: () => ({}),
}));
vi.mock('./ResultListener', () => ({
  ResultListener: (props: any) => {
    onResult = props.onResult;
    return null;
  },
}));
vi.mock('../MapView', () => ({ default: () => <div data-testid="map" /> }));
vi.mock('graphiql/style.css', () => ({}));

// Reports changes the way GraphiQL does: variables at once, the query and the
// operation name it finds in it a little later
vi.mock('./EditorLoader', () => ({
  EditorLoader: ({ ref }: any) => {
    useImperativeHandle(ref, () => ({
      load: ({ query, variables }: any) => {
        if (!editors.ready) return false;
        graphiqlProps.onEditVariables('');
        Object.assign(editors, { query, variables });
        graphiqlProps.onEditVariables(variables);
        setTimeout(() => {
          graphiqlProps.onEditQuery(query);
          const name = /^\s*query (\w+)/m.exec(query)?.[1];
          graphiqlProps.onEditOperationName(name ?? 'Derived');
        }, 10);
        return true;
      },
    }));
    return null;
  },
}));

vi.mock('graphiql', () => {
  const collections = { title: 'Collections' };
  return {
    DEFAULT_PLUGINS: [collections],
    COLLECTIONS_PLUGIN: collections,
    GraphiQL: (props: any) => {
      graphiqlProps = props;
      return (
        <div data-testid="graphiql">
          {props.plugins.map(({ title, content: Panel }: any) =>
            title === 'Examples' || title === 'Map' ? (
              <Panel key={title} />
            ) : null
          )}
          {props.children}
        </div>
      );
    },
  };
});

const json = (variables: unknown) => JSON.stringify(variables, null, 2);
const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));
const params = () =>
  Object.fromEntries(new URLSearchParams(window.location.search));

const openApp = async (search: string) => {
  window.history.pushState(null, '', `/journey-planner-v3${search}`);
  render(<ConnectedApp />);
  await screen.findByTestId('graphiql');
};

const open = async (key: string) => {
  await userEvent.click(await screen.findByRole('link', { name: key }));
  await settle();
};

const goBack = async () => {
  act(() => window.history.back());
  await settle();
};

beforeEach(() => {
  Object.assign(editors, { query: '', variables: '', ready: true });
});

describe('opening an example', () => {
  test('puts it in the editors and keeps the short URL', async () => {
    await openApp('?query=%7B%20a%20%7D');
    await open('departureBoardQuery');

    expect(editors.query).toBe(departureBoardQuery.query);
    expect(editors.variables).toBe(json(departureBoardQuery.variables));
    expect(window.location.search).toBe('?example=departureBoardQuery');
    expect(
      screen.getByRole('link', { name: 'departureBoardQuery' })
    ).toHaveAttribute('aria-current', 'page');
  });

  test('clears the variables when it has none', async () => {
    await openApp('?example=departureBoardQuery');
    await open('viaTripQuery');

    expect(editors.query).toBe(viaTripQuery.query);
    expect(editors.variables).toBe('');
  });

  test('clears the map', async () => {
    await openApp('?query=%7B%20a%20%7D');
    act(() => onResult({ data: {} }));
    expect(await screen.findByTestId('map')).toBeInTheDocument();

    await open('tripQuery');

    expect(screen.queryByTestId('map')).not.toBeInTheDocument();
  });

  test('puts the whole request in the URL once the variables are edited', async () => {
    await openApp('?query=%7B%20a%20%7D');
    await open('departureBoardQuery');

    act(() => graphiqlProps.onEditVariables('{"id": 1}'));

    expect(params()).toEqual({
      query: departureBoardQuery.query,
      variables: '{"id": 1}',
    });
  });

  test('keeps its variables in the URL once the query is edited', async () => {
    await openApp('?query=%7B%20a%20%7D');
    await open('departureBoardQuery');

    act(() => graphiqlProps.onEditQuery('{ b }'));

    expect(params()).toEqual({
      query: '{ b }',
      variables: json(departureBoardQuery.variables),
    });
  });

  test('does not add a history entry for the example already open', async () => {
    await openApp('?query=%7B%20a%20%7D');
    await open('tripQuery');
    const { length } = window.history;

    await open('tripQuery');

    expect(window.history).toHaveLength(length);
  });

  test('leaves the URL alone while the editors are still loading', async () => {
    await openApp('?query=%7B%20a%20%7D');
    editors.ready = false;
    const stop = (event: Event) => event.preventDefault();
    window.addEventListener('click', stop); // jsdom can't navigate
    await open('tripQuery');
    window.removeEventListener('click', stop);

    expect(params()).toEqual({ query: '{ a }' });
  });
});

describe('going back', () => {
  test('restores the previous example', async () => {
    await openApp('?query=%7B%20a%20%7D');
    await open('departureBoardQuery');
    await open('tripQuery');

    await goBack();

    await waitFor(() => expect(editors.query).toBe(departureBoardQuery.query));
    expect(editors.variables).toBe(json(departureBoardQuery.variables));
    await settle();
    expect(window.location.search).toBe('?example=departureBoardQuery');
  });

  test('can go forward again', async () => {
    await openApp('?query=%7B%20a%20%7D');
    await open('departureBoardQuery');
    await goBack();
    await waitFor(() => expect(editors.query).toBe('{ a }'));

    act(() => window.history.forward());

    await waitFor(() => expect(editors.query).toBe(departureBoardQuery.query));
    expect(window.location.search).toBe('?example=departureBoardQuery');
  });

  test('restores the query that was there before the example', async () => {
    await openApp('?query=%7B%20a%20%7D&variables=%7B%7D');
    await open('tripQuery');

    await goBack();

    await waitFor(() => expect(editors.query).toBe('{ a }'));
    expect(editors.variables).toBe('{}');
    await settle();
    expect(params()).toEqual({ query: '{ a }', variables: '{}' });
  });

  test('restores the default query', async () => {
    await openApp('');
    await open('departureBoardQuery');

    await goBack();

    await waitFor(() => expect(editors.query).toBe(tripQuery.query));
    await settle();
    expect(window.location.search).toBe('');
  });
});
