import {
  coerceInputLiteral,
  type GraphQLArgument,
  type GraphQLInputField,
  type GraphQLSchema,
  isInputObjectType,
  isInterfaceType,
  isObjectType,
} from 'graphql';

// graphql 17 buildClientSchema sets `default.literal` but not `defaultValue`.
// GraphiQL reads only `defaultValue`, so the docs show no defaults.
// Remove this when GraphiQL reads `default`.
const fill = (input: GraphQLArgument | GraphQLInputField) => {
  if (input.defaultValue === undefined && input.default?.literal) {
    input.defaultValue = coerceInputLiteral(input.default.literal, input.type);
  }
};

export default function restoreDefaultValues(
  schema: GraphQLSchema
): GraphQLSchema {
  for (const type of Object.values(schema.getTypeMap())) {
    if (isObjectType(type) || isInterfaceType(type)) {
      Object.values(type.getFields()).forEach((field) =>
        field.args.forEach(fill)
      );
    } else if (isInputObjectType(type)) {
      Object.values(type.getFields()).forEach(fill);
    }
  }
  schema.getDirectives().forEach((directive) => directive.args.forEach(fill));
  return schema;
}
