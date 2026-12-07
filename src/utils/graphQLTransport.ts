import {
  createTransport,
  type Transport,
  type TransportResponse,
} from '@graphiql/toolkit';
import type { ExecutionResult } from 'graphql';
import { createClient } from 'graphql-ws';
import { v4 as uuid } from 'uuid';

// Each HTTP request gets its own correlation id.
const fetchWithCorrelationId: typeof fetch = (input, init) => {
  const headers = new Headers(init?.headers);
  headers.set('X-Correlation-Id', uuid());
  return fetch(input, { ...init, headers });
};

export const graphQLTransport = (
  url: string,
  subscriptionsUrl: string | undefined,
  enturClientName: string
): Transport =>
  createTransport({
    url,
    headers: { 'ET-Client-Name': enturClientName },
    fetch: fetchWithCorrelationId,
    // Skip the OPTIONS probe and multipart responses. The Entur APIs use
    // plain JSON over POST.
    method: 'POST',
    supportedMethods: ['POST'],
    enableIncrementalDelivery: false,
    subscriptionClient: subscriptionsUrl
      ? createClient({
          url: subscriptionsUrl,
          connectionParams: {
            headers: {
              'ET-Client-Name': enturClientName,
              'X-Correlation-Id': uuid(),
            },
          },
        })
      : undefined,
  });

type Body = TransportResponse['body'];

const tapIterable = (
  source: AsyncIterable<TransportResponse>,
  onBody: (body: Body) => void
): AsyncIterableIterator<TransportResponse> => {
  const iterator = source[Symbol.asyncIterator]();
  return {
    async next() {
      const result = await iterator.next();
      if (!result.done) onBody(result.value.body);
      return result;
    },
    // Forward return() at once, so a stopped subscription closes without
    // waiting for its next event.
    return(value?: unknown) {
      return iterator.return?.(value) ?? Promise.resolve({ done: true, value });
    },
    [Symbol.asyncIterator]() {
      return this;
    },
  };
};

// Calls onBody with each result that GraphiQL receives.
export const withResultListener = (
  transport: Transport,
  onBody: (body: Body) => void
): Transport => {
  const send: Transport['send'] = (request) => {
    const result = transport.send(request);
    if (Symbol.asyncIterator in result) return tapIterable(result, onBody);
    return result.then((response) => {
      onBody(response.body);
      return response;
    });
  };
  // Copy the descriptors, not the values, so the getters for method and
  // supportedMethods stay live. GraphiQL spreads the transport, so the
  // properties must be own properties.
  return Object.defineProperties(
    {},
    {
      ...Object.getOwnPropertyDescriptors(transport),
      send: { value: send, enumerable: true },
    }
  ) as Transport;
};

export const fetchResult = async <TData>(
  transport: Transport,
  query: string
): Promise<ExecutionResult<TData>> => {
  const response = await transport.send({ query });
  if (Symbol.asyncIterator in response) {
    throw new Error('Expected a single response');
  }
  return response.body as ExecutionResult<TData>;
};
