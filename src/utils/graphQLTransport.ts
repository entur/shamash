import { createTransport, type Transport } from '@graphiql/toolkit';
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
