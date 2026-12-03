import {
  buildClientSchema,
  buildSchema,
  GraphQLInputObjectType,
  GraphQLInterfaceType,
  GraphQLSchema,
  introspectionFromSchema,
} from 'graphql';
import restoreDefaultValues from './restoreDefaultValues';

const sdl = `
  enum StreetMode { car_park flexible }
  input Penalty { streetMode: StreetMode, costFactor: Float = 1.5 }
  interface Node { id(format: String = "short"): ID }
  directive @tag(name: String = "x") on FIELD
  type Query implements Node {
    id(format: String = "short"): ID
    trip(
      walkSpeed: Float = 1.3
      numTripPatterns: Int = 12
      mode: StreetMode = flexible
      penalty: [Penalty!] = [{ streetMode: flexible, costFactor: 1.3 }]
      nullDefault: Int = null
      noDefault: Int
    ): String
  }
`;

const toClientSchema = (schema: GraphQLSchema) =>
  buildClientSchema(introspectionFromSchema(schema));

const clientSchema = () =>
  restoreDefaultValues(toClientSchema(buildSchema(sdl)));

const tripDefaults = (schema: GraphQLSchema) =>
  Object.fromEntries(
    schema
      .getQueryType()
      .getFields()
      .trip.args.map((arg) => [arg.name, arg.defaultValue])
  );

describe('restoreDefaultValues', () => {
  it('fills defaultValue on field arguments', () => {
    expect(tripDefaults(clientSchema())).toEqual({
      walkSpeed: 1.3,
      numTripPatterns: 12,
      mode: 'flexible',
      penalty: [{ streetMode: 'flexible', costFactor: 1.3 }],
      nullDefault: null,
      noDefault: undefined,
    });
  });

  it('fills defaultValue on input object fields', () => {
    const type = clientSchema().getType('Penalty') as GraphQLInputObjectType;

    expect(type.getFields().costFactor.defaultValue).toBe(1.5);
    expect(type.getFields().streetMode.defaultValue).toBeUndefined();
  });

  it('fills defaultValue on interface and directive arguments', () => {
    const schema = clientSchema();
    const node = schema.getType('Node') as GraphQLInterfaceType;

    expect(node.getFields().id.args[0].defaultValue).toBe('short');
    expect(schema.getDirective('tag').args[0].defaultValue).toBe('x');
  });

  it('includes nested input field defaults regardless of type order', () => {
    const queryFirst = `
      type Query { trip(p: P = { m: "car" }): String }
      input P { m: String, c: Float = 1.5 }
    `;
    const inputFirst = `
      input P { m: String, c: Float = 1.5 }
      type Query { trip(p: P = { m: "car" }): String }
    `;

    for (const source of [queryFirst, inputFirst]) {
      const schema = restoreDefaultValues(toClientSchema(buildSchema(source)));
      expect(tripDefaults(schema).p).toEqual({ m: 'car', c: 1.5 });
    }
  });

  it('keeps an existing defaultValue', () => {
    const schema = toClientSchema(buildSchema(sdl));
    const arg = schema
      .getQueryType()
      .getFields()
      .trip.args.find((a) => a.name === 'walkSpeed');
    arg.defaultValue = 9;

    expect(tripDefaults(restoreDefaultValues(schema)).walkSpeed).toBe(9);
  });
});
