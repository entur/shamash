import React from 'react';
import { render } from '@testing-library/react';
import { DefaultValue } from '@graphiql/plugin-doc-explorer';
import {
  buildClientSchema,
  buildSchema,
  introspectionFromSchema,
} from 'graphql';
import { GraphQLWorker } from 'monaco-graphql/esm/GraphQLWorker.js';
import { describe, expect, it } from 'vitest';

// graphql 17 keeps defaults in `default`, not in `defaultValue`. GraphiQL 5
// did not read `default`, and the app needed a workaround. These tests fail
// if an upgrade brings that problem back.

const sdl = `
  input Penalty { costFactor: Float = 1.5 }
  type Query { trip(walkSpeed: Float = 1.3, penalty: Penalty): String }
`;

describe('graphql 17 defaults', () => {
  it('show in the doc explorer for an introspected schema', () => {
    const schema = buildClientSchema(introspectionFromSchema(buildSchema(sdl)));
    const walkSpeed = schema
      .getQueryType()!
      .getFields()
      .trip.args.find((arg) => arg.name === 'walkSpeed')!;

    const { container } = render(<DefaultValue field={walkSpeed} />);

    expect(container.textContent).toBe(' = 1.3');
  });

  it('show in the variables JSON schema', async () => {
    const uri = 'file:///operation.graphql';
    const ctx = {
      getMirrorModels: () => [
        {
          uri: { toString: () => uri },
          getValue: () => 'query ($p: Penalty) { trip(penalty: $p) }',
        },
      ],
    };
    const createData = {
      languageId: 'graphql',
      languageConfig: {
        schemas: [{ uri: 'schema.graphql', documentString: sdl }],
      },
    };
    const worker = new GraphQLWorker(
      ctx as unknown as ConstructorParameters<typeof GraphQLWorker>[0],
      createData as unknown as ConstructorParameters<typeof GraphQLWorker>[1]
    );

    const variables = (await worker.doGetVariablesJSONSchema(uri)) as {
      definitions: {
        Penalty: { properties: { costFactor: { default?: unknown } } };
      };
    };

    expect(variables.definitions.Penalty.properties.costFactor.default).toBe(
      1.5
    );
  });
});
