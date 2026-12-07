import type { Transport, TransportResponse } from '@graphiql/toolkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { graphQLTransport, withResultListener } from './graphQLTransport';

const response = (data: unknown): TransportResponse => ({
  ok: true,
  body: { data } as TransportResponse['body'],
  timing: { totalMs: 0 },
  size: {},
});

const fakeTransport = (
  send: Transport['send']
): Transport & { setMethod: () => void } => ({
  url: 'https://example.com/graphql',
  method: 'POST',
  supportedMethods: ['POST'],
  send,
  setMethod: vi.fn(),
});

describe('graphQLTransport', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the client name and a new correlation id with each request', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ data: { ok: true } }), {
          headers: { 'content-type': 'application/json' },
        })
    );
    vi.stubGlobal('fetch', fetchMock);

    const transport = graphQLTransport(
      'https://example.com/graphql',
      undefined,
      'test-client'
    );
    await transport.send({ query: '{ a }' });
    await transport.send({ query: '{ b }' });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const inits = fetchMock.mock.calls.map(([, init]) => init);
    const headers = inits.map((init) => new Headers(init?.headers));
    expect(headers[0].get('ET-Client-Name')).toBe('test-client');
    expect(headers[0].get('X-Correlation-Id')).toBeTruthy();
    expect(headers[0].get('X-Correlation-Id')).not.toBe(
      headers[1].get('X-Correlation-Id')
    );
    expect(inits).toMatchObject([{ method: 'POST' }, { method: 'POST' }]);
  });
});

describe('withResultListener', () => {
  it('reports the body of a single response', async () => {
    const onBody = vi.fn();
    const transport = withResultListener(
      fakeTransport(() => Promise.resolve(response(1))),
      onBody
    );

    await transport.send({ query: '{ a }' });

    expect(onBody).toHaveBeenCalledWith({ data: 1 });
  });

  it('reports each subscription event', async () => {
    const onBody = vi.fn();
    async function* events() {
      yield response(1);
      yield response(2);
    }
    const transport = withResultListener(
      fakeTransport(() => events()),
      onBody
    );

    const received = [];
    for await (const event of transport.send({
      query: 'subscription { a }',
    }) as AsyncIterable<TransportResponse>) {
      received.push(event.body);
    }

    expect(received).toEqual([{ data: 1 }, { data: 2 }]);
    expect(onBody.mock.calls).toEqual([[{ data: 1 }], [{ data: 2 }]]);
  });

  it('stops the subscription while it waits for an event', async () => {
    const stop = vi.fn(async () => ({ done: true as const, value: undefined }));
    const source: AsyncIterableIterator<TransportResponse> = {
      next: () => new Promise(() => {}),
      return: stop,
      [Symbol.asyncIterator]() {
        return this;
      },
    };
    const transport = withResultListener(
      fakeTransport(() => source),
      vi.fn()
    );

    const iterator = (
      transport.send({
        query: 'subscription { a }',
      }) as AsyncIterable<TransportResponse>
    )[Symbol.asyncIterator]();
    void iterator.next();
    await iterator.return?.();

    expect(stop).toHaveBeenCalled();
  });

  it('keeps the other transport members', () => {
    const base = fakeTransport(() => Promise.resolve(response(1)));
    // GraphiQL spreads the transport, which copies only own properties.
    const transport = { ...withResultListener(base, vi.fn()) };

    expect(transport.url).toBe(base.url);
    expect(transport.method).toBe('POST');
    expect(transport.supportedMethods).toEqual(['POST']);
    expect(transport.setMethod).toBe(base.setMethod);
  });

  it('keeps the getters live', () => {
    let method: Transport['method'] = 'POST';
    const base = {
      ...fakeTransport(() => Promise.resolve(response(1))),
      get method() {
        return method;
      },
    };
    const transport = withResultListener(base, vi.fn());

    method = 'GET';

    expect(transport.method).toBe('GET');
  });
});
