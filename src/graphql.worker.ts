// Replaces monaco-graphql/esm/graphql.worker.js to use GraphQLWorkerWithDefaults.
import { initialize } from 'monaco-editor/esm/vs/editor/editor.worker.js';
import { GraphQLWorkerWithDefaults } from './utils/GraphQLWorkerWithDefaults';

globalThis.onmessage = () => {
  initialize(
    (ctx, createData) => new GraphQLWorkerWithDefaults(ctx, createData)
  );
};
