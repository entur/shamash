import type { Transport, TransportResponse } from '@graphiql/toolkit';
import { createClient } from 'graphql-ws';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { graphQLTransport } from './graphQLTransport';

vi.mock('graphql-ws', () => ({ createClient: vi.fn() }));

const url = 'https://example.com/graphql';
const subscriptionsUrl = 'wss://example.com/subscriptions';

type SendResult = ReturnType<Transport['send']>;

const single = (result: SendResult) => {
  if (Symbol.asyncIterator in result) throw new Error('Expected a Promise');
  return result;
};

const stream = (result: SendResult) => {
  if (!(Symbol.asyncIterator in result)) {
    throw new Error('Expected an AsyncIterable');
  }
  return result;
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('graphQLTransport', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.mocked(createClient).mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends queries as POST with the client name and a new correlation id', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({ data: {} }));
    const transport = graphQLTransport(url, undefined, 'test-client');

    await single(transport.send({ query: '{ a }' }));
    await single(transport.send({ query: '{ b }' }));

    const inits = fetchMock.mock.calls.map(([, init]) => init);
    const headers = inits.map((init) => new Headers(init?.headers));
    expect(inits).toMatchObject([{ method: 'POST' }, { method: 'POST' }]);
    expect(headers[0].get('ET-Client-Name')).toBe('test-client');
    expect(headers[0].get('X-Correlation-Id')).toBeTruthy();
    expect(headers[0].get('X-Correlation-Id')).not.toBe(
      headers[1].get('X-Correlation-Id')
    );
  });

  it('returns the response body', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: { a: 1 } }));
    const transport = graphQLTransport(url, undefined, 'test-client');

    const response = await single(transport.send({ query: '{ a }' }));

    expect(response.body).toEqual({ data: { a: 1 } });
  });

  it('returns GraphQL errors from a failed request', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ errors: [{ message: 'boom' }] }, 500)
    );
    const transport = graphQLTransport(url, undefined, 'test-client');

    const response = await single(transport.send({ query: '{ a }' }));

    expect(response.ok).toBe(false);
    expect(response.body).toEqual({ errors: [{ message: 'boom' }] });
  });

  it('streams subscriptions over graphql-ws with the client name', async () => {
    async function* events() {
      yield { data: { v: 1 } };
      yield { data: { v: 2 } };
    }
    vi.mocked(createClient).mockReturnValue({
      iterate: () => events(),
    } as unknown as ReturnType<typeof createClient>);
    const transport = graphQLTransport(url, subscriptionsUrl, 'test-client');

    const bodies: TransportResponse['body'][] = [];
    for await (const event of stream(
      transport.send({ query: 'subscription { v }' })
    )) {
      bodies.push(event.body);
    }

    expect(createClient).toHaveBeenCalledWith({
      url: subscriptionsUrl,
      connectionParams: {
        headers: expect.objectContaining({ 'ET-Client-Name': 'test-client' }),
      },
    });
    expect(bodies).toEqual([{ data: { v: 1 } }, { data: { v: 2 } }]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('has no subscription client without a subscriptions URL', () => {
    graphQLTransport(url, undefined, 'test-client');

    expect(createClient).not.toHaveBeenCalled();
  });
});
