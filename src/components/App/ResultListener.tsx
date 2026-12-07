import { useEffect } from 'react';
import { useGraphiQLPluginContext } from '@graphiql/react';
import type { TransportResponse } from '@graphiql/toolkit';

export type ResultBody = TransportResponse['body'];

const isIntrospection = (body: ResultBody) =>
  !Array.isArray(body) && body.data != null && '__schema' in body.data;

// Sends each result that GraphiQL receives to onResult, except the schema
// introspection. Must be a child of <GraphiQL>.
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
