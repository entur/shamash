import { GraphQLWorker } from 'monaco-graphql/esm/GraphQLWorker.js';
import { GraphQLWorkerWithDefaults } from './GraphQLWorkerWithDefaults';

const uri = 'file:///operation.graphql';
const sdl = `
  input Penalty { costFactor: Float = 1.5 }
  type Query { trip(penalty: Penalty): String }
`;
const operation = 'query ($p: Penalty) { trip(penalty: $p) }';

const variablesSchema = (Worker: typeof GraphQLWorker) => {
  const ctx = {
    getMirrorModels: () => [
      { uri: { toString: () => uri }, getValue: () => operation },
    ],
  };
  const createData = {
    languageId: 'graphql',
    languageConfig: {
      schemas: [{ uri: 'schema.graphql', documentString: sdl }],
    },
  };
  const worker = new Worker(
    ctx as unknown as ConstructorParameters<typeof GraphQLWorker>[0],
    createData as unknown as ConstructorParameters<typeof GraphQLWorker>[1]
  );
  return worker.doGetVariablesJSONSchema(uri) as Promise<{
    definitions: {
      Penalty: { properties: { costFactor: { default?: unknown } } };
    };
  }>;
};

const costFactorDefault = async (Worker: typeof GraphQLWorker) =>
  (await variablesSchema(Worker)).definitions.Penalty.properties.costFactor
    .default;

describe('GraphQLWorkerWithDefaults', () => {
  it('puts input field defaults in the variables JSON schema', async () => {
    expect(await costFactorDefault(GraphQLWorkerWithDefaults)).toBe(1.5);
  });

  it('is needed because the base worker leaves them out', async () => {
    expect(await costFactorDefault(GraphQLWorker)).toBeUndefined();
  });
});
