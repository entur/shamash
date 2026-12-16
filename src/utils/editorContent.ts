export interface EditorContent {
  query: string;
  /** JSON, or an empty string if there are none. */
  variables: string;
  operationName?: string;
}

export interface ExampleQuery {
  query: string;
  variables?: object;
}

interface ServiceQueries {
  queries: string;
  defaultQuery: string;
}

// query-string gives an array for a repeated parameter
const single = (value: unknown) =>
  typeof value === 'string' ? value : undefined;

export const exampleContent = ({
  query,
  variables,
}: ExampleQuery): EditorContent => ({
  query,
  variables: variables ? JSON.stringify(variables, null, 2) : '',
});

const loadExample = async ({ queries }: ServiceQueries, key: string) => {
  const modules = import.meta.glob('../queries/**/index.ts');
  const module = (await modules[`../queries/${queries}/index.ts`]()) as Record<
    string,
    ExampleQuery
  >;
  return module[key];
};

const loadDefaultQuery = async ({ queries, defaultQuery }: ServiceQueries) => {
  const modules = import.meta.glob('../queries/**/*.ts');
  const module = (await modules[
    `../queries/${queries}/${defaultQuery}.ts`
  ]()) as { default: ExampleQuery };
  return module.default.query;
};

/** What the editors should hold for the given URL parameters. */
export const loadEditorContent = async (
  parameters: Record<string, unknown>,
  service: ServiceQueries
): Promise<EditorContent> => {
  const variables = single(parameters.variables) ?? '';
  const operationName = single(parameters.operationName);
  const query = single(parameters.query);
  // An explicit query takes precedence over an example
  if (query) return { query, variables, operationName };

  const exampleKey = single(parameters.example);
  try {
    if (exampleKey) {
      const example = await loadExample(service, exampleKey);
      if (example) return exampleContent(example);
      console.warn(
        `Example query "${exampleKey}" not found for ${service.queries}`
      );
    }
    return { query: await loadDefaultQuery(service), variables, operationName };
  } catch (error) {
    console.warn(`Failed to load a query for ${service.queries}:`, error);
    return { query: '', variables, operationName };
  }
};
