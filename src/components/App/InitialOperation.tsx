import { useEffect, useRef } from 'react';
import { useGraphiQL, useGraphiQLActions } from '@graphiql/react';

// GraphiQL 6 has no operationName prop. Selects the operation from the URL
// once, when the query editor is ready. Must be a child of <GraphiQL>.
export const InitialOperation = ({ name }: { name?: string }) => {
  const queryEditor = useGraphiQL((state) => state.queryEditor);
  const { setOperationName } = useGraphiQLActions();
  const selected = useRef(false);

  useEffect(() => {
    if (!name || !queryEditor || selected.current) return;
    selected.current = true;
    setOperationName(name);
  }, [name, queryEditor, setOperationName]);

  return null;
};
