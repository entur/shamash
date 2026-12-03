import { parse } from 'graphql';
import { GraphQLWorker } from 'monaco-graphql/esm/GraphQLWorker.js';
import { defaultSchemaLoader } from 'monaco-graphql/esm/schemaLoader.js';
import type { SchemaConfig } from 'monaco-graphql/esm/typings/index.js';
import restoreDefaultValues from './restoreDefaultValues';

// monaco-graphql sends the schema to this worker as SDL and builds it again,
// which loses the defaultValue that restoreDefaultValues set.
const withDefaults = (config: SchemaConfig): SchemaConfig => ({
  ...config,
  schema: restoreDefaultValues(defaultSchemaLoader(config, parse)),
});

export class GraphQLWorkerWithDefaults extends GraphQLWorker {
  constructor(
    ...[ctx, createData]: ConstructorParameters<typeof GraphQLWorker>
  ) {
    super(ctx, {
      ...createData,
      languageConfig: {
        ...createData.languageConfig,
        schemas: createData.languageConfig.schemas?.map(withDefaults),
      },
    });
  }

  doUpdateSchema(schema: SchemaConfig) {
    return super.doUpdateSchema(withDefaults(schema));
  }

  doUpdateSchemas(schemas: SchemaConfig[]) {
    return super.doUpdateSchemas(schemas.map(withDefaults));
  }
}
