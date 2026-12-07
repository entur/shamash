import { useEffect } from 'react';
import { useGraphiQLPluginContext } from '@graphiql/react';
import type { TransportResponse } from '@graphiql/toolkit';

export type ResultBody = TransportResponse['body'];

// GraphiQL's introspection asks for __schema only. A user query can ask for
// __schema and other fields, and the map must still get that result.
const isIntrospection = (body: ResultBody) =>
  !Array.isArray(body) &&
  body.data != null &&
  Object.keys(body.data).length === 1 &&
  '__schema' in body.data;

// Sends each result that GraphiQL receives to onResult, except a schema-only
// result. Must be a child of <GraphiQL>.
export const ResultListener = ({
  onResult,
}: {
  onResult: (body: ResultBody) => void;
}) => {
  const { transport } = useGraphiQLPluginContext();

  useEffect(
    () =>
      transport?.onResponse(({ body }) => {
        if (!isIntrospection(body)) onResult(body);
      }),
    [transport, onResult]
  );

  return null;
};
