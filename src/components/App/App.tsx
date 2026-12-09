import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { GraphiQL } from 'graphiql';
import queryString from 'query-string';
import { graphQLTransport } from '../../utils/graphQLTransport';
import { createInMemoryStorage } from '../../utils/inMemoryStorage';
import history from '../../utils/history';
import { exampleHref, navigate, servicePath } from '../../utils/servicePath';
import './custom.css';
import findServiceName from '../../utils/findServiceName';

import 'graphiql/style.css';

import { ResultListener } from './ResultListener';
import { InitialOperation } from './InitialOperation';
import EnturBrand from './EnturBrand';
import { Onboarding, createOnboardingStore } from './onboarding';
import { EXAMPLES_PLUGIN, PLUGINS } from './plugins';
import {
  AppPluginContext,
  createFindIdSession,
} from './plugins/AppPluginContext';
import { getEnvironment } from '../../config/getEnvironment';
import {
  environmentUrl,
  isLocalhost,
  type Environment,
} from '../../config/environmentHosts';

import { NotFound } from './404';

import {
  ConfigContext,
  useConfig,
  useFetchConfig,
} from '../../config/ConfigContext';

const BASE_PATH = process.env.PUBLIC_URL || '';
const DEFAULT_SERVICE_ID = 'journey-planner-v3';

const handleServiceChange = (id: string) => navigate(servicePath(id));

const handleEnvironmentChange = (env: Environment) => {
  const url = environmentUrl(
    env,
    window.location,
    import.meta.env.BASE_URL || '/'
  );
  if (url) navigate(url);
};

interface AppProps {
  pathname: string;
  parameters: Record<string, any>;
  setParameters: (
    params:
      Record<string, any> | ((prev: Record<string, any>) => Record<string, any>)
  ) => void;
}

export const App: React.FC<AppProps> = ({
  pathname,
  parameters,
  setParameters,
}) => {
  const { services, enturClientName } = useConfig();
  const [response, setResponse] = useState<unknown>();
  const [query, setQuery] = useState('');
  const hasInitializedQuery = useRef(false);
  const loadedExampleQuery = useRef<string | null>(null);
  const loadedExampleVariables = useRef<string | null>(null);
  const urlNeedsUpdate = useRef(false);

  const serviceName = findServiceName(pathname, BASE_PATH);

  const graphiqlStorage = useMemo(() => createInMemoryStorage(), []);
  const [queryInitialized, setQueryInitialized] = useState(false);

  // Redirect to default service if no service is specified or if at root
  useEffect(() => {
    const isAtRoot =
      pathname === BASE_PATH ||
      pathname === `${BASE_PATH}/` ||
      pathname === '/';
    const hasNoService = !serviceName || serviceName === '';

    if (isAtRoot || hasNoService) {
      // Use window.location instead of history.replace for initial redirect
      // This avoids the SecurityError with malformed URLs
      window.location.replace(servicePath(DEFAULT_SERVICE_ID));
    }
  }, [pathname, serviceName]);

  let currentService = null;

  if (!serviceName || serviceName === 'journey-planner') {
    currentService = services.find((s) => s.id === DEFAULT_SERVICE_ID);
  } else {
    currentService = services.find((s) => s.id === serviceName);
  }

  const transport = useMemo(() => {
    if (!currentService) return null;

    return graphQLTransport(
      currentService.url,
      currentService.subscriptionsUrl,
      enturClientName
    );
  }, [currentService, enturClientName]);

  const editParameter = (key: string, value: any) => {
    // The editors report the example they were loaded with: keep the short
    // ?example= URL until the user actually edits something
    const isLoadedExampleValue =
      (key === 'query' && value === loadedExampleQuery.current) ||
      (key === 'variables' && value === loadedExampleVariables.current);

    if (!isLoadedExampleValue) {
      if (key === 'query') loadedExampleQuery.current = null;
      if (key === 'variables') loadedExampleVariables.current = null;
    }

    setParameters((prevParameters: Record<string, any>) => {
      if (prevParameters[key] === value) return prevParameters;

      const newParameters = { ...prevParameters, [key]: value };
      if (isLoadedExampleValue) return newParameters;

      // The editor no longer holds the example: show the full query and
      // variables in the URL instead
      delete newParameters.example;
      urlNeedsUpdate.current = true;
      return newParameters;
    });
  };

  useEffect(() => {
    if (!urlNeedsUpdate.current) return;
    urlNeedsUpdate.current = false;
    history.replace({ search: queryString.stringify(parameters) });
  }, [parameters]);

  const [exampleQueries, setExampleQueries] = useState<Record<string, unknown>>(
    {}
  );

  // Load example queries dynamically when service changes
  useEffect(() => {
    const loadExampleQueries = async () => {
      if (!currentService?.queries) return;

      try {
        const modules = await import.meta.glob('../../queries/**/index.ts');
        const path = `../../queries/${currentService.queries}/index.ts`;
        setExampleQueries((await modules[path]()) as Record<string, unknown>);
      } catch (error) {
        console.warn(
          `Failed to load example queries for ${currentService.queries}:`,
          error
        );
        setExampleQueries({});
      }
    };

    loadExampleQueries();
  }, [currentService]);

  // query-string gives an array for a repeated parameter
  const currentExample =
    typeof parameters.example === 'string' ? parameters.example : undefined;

  // Opening an example reloads the page, so keep the Examples panel open
  // afterwards. Read once: GraphiQL re-applies it whenever it changes.
  const [initialVisiblePlugin] = useState(() =>
    currentExample ? EXAMPLES_PLUGIN : undefined
  );

  useEffect(() => {
    const setInitialQuery = async () => {
      const urlQuery = parameters.query;
      const exampleKey = currentExample;

      if (urlQuery) {
        // Explicit query parameter takes precedence
        setQuery(urlQuery);
        setQueryInitialized(true);
        hasInitializedQuery.current = true;
      } else if (exampleKey && currentService && !hasInitializedQuery.current) {
        // Load example query by key from URL (e.g., ?example=tripQuery)
        // Keep short URL in address bar - only expands when user makes edits
        try {
          const modules = await import.meta.glob('../../queries/**/index.ts');
          const path = `../../queries/${currentService.queries}/index.ts`;
          const module = (await modules[path]()) as Record<
            string,
            { query: string; variables?: object }
          >;

          const exampleQuery = module[exampleKey];
          if (exampleQuery) {
            // Store loaded values to detect when user makes actual edits
            loadedExampleQuery.current = exampleQuery.query;
            setQuery(exampleQuery.query);
            if (exampleQuery.variables) {
              const variablesJson = JSON.stringify(
                exampleQuery.variables,
                null,
                2
              );
              loadedExampleVariables.current = variablesJson;
              // Set variables in state without updating URL (keeps short URL)
              setParameters((prev) => ({
                ...prev,
                variables: variablesJson,
              }));
            }
          } else {
            console.warn(
              `Example query "${exampleKey}" not found for ${currentService.queries}`
            );
            // Fall back to default query
            const defaultModules = await import.meta.glob(
              '../../queries/**/*.ts'
            );
            const defaultPath = `../../queries/${currentService.queries}/${currentService.defaultQuery}.ts`;
            const defaultModule = (await defaultModules[defaultPath]()) as {
              default: { query: string };
            };
            setQuery(defaultModule.default.query);
          }
        } catch (error) {
          console.warn(`Failed to load example query "${exampleKey}":`, error);
          setQuery('');
        }
        setQueryInitialized(true);
        hasInitializedQuery.current = true;
      } else if (currentService && !hasInitializedQuery.current) {
        // Only load default query on initial load, not when user clears the query
        try {
          let module;
          const modules = await import.meta.glob('../../queries/**/*.ts');
          const path = `../../queries/${currentService.queries}/${currentService.defaultQuery}.ts`;
          module = await modules[path]();
          setQuery(module.default.query);
        } catch (error) {
          console.warn(
            `Failed to load default query for ${currentService.id}:`,
            error
          );
          setQuery('');
        }
        setQueryInitialized(true);
        hasInitializedQuery.current = true;
      } else if (urlQuery === '' && hasInitializedQuery.current) {
        // Allow empty query if user has cleared it
        setQuery('');
        setQueryInitialized(true);
      }
    };
    setInitialQuery();
  }, [parameters.query, currentExample, currentService, setParameters]);

  const { variables, operationName } = parameters;

  // App re-renders on every keystroke; a stable value keeps the plugin panels
  // (the map especially) from re-rendering with it
  const currentServiceId = currentService?.id;
  const [findIdSession] = useState(createFindIdSession);
  const pluginContext = useMemo(
    () => ({
      response,
      exampleKeys: Object.keys(exampleQueries),
      currentExample,
      exampleHref: (key: string) =>
        exampleHref(currentServiceId ?? DEFAULT_SERVICE_ID, key),
      findIdSession,
    }),
    [response, exampleQueries, currentExample, currentServiceId, findIdSession]
  );

  const [tourOpen, setTourOpen] = useState(false);
  const [onboardingStore] = useState(() => createOnboardingStore());
  const showTour = useCallback(() => setTourOpen(true), []);
  const closeTour = useCallback(() => setTourOpen(false), []);

  // A new element would re-render the top bar on every keystroke
  const brand = useMemo(
    () => (
      <EnturBrand
        services={services}
        currentServiceId={currentServiceId ?? DEFAULT_SERVICE_ID}
        onServiceChange={handleServiceChange}
        environment={getEnvironment()}
        isLocal={isLocalhost(window.location)}
        onEnvironmentChange={handleEnvironmentChange}
        onShowTour={showTour}
      />
    ),
    [services, currentServiceId, showTour]
  );

  if (currentService == null || transport == null) {
    return <NotFound />;
  }

  return (
    <div className="App">
      <div className="graphiql-wrapper">
        {queryInitialized ? (
          /* GraphiQL reads initialQuery/initialVariables once at mount (uncontrolled
            store). Deep-links work because service/example/env changes hard-reload the
            page. NOTE: browser back/forward that changes ?query in place is NOT reflected
            in the editor without a remount. Do NOT add key={query}. Query state changes
            on every keystroke and that would remount on each character. A correct fix keys
            on a stable navigation identity; deferred. */
          <AppPluginContext.Provider value={pluginContext}>
            <GraphiQL
              transport={transport}
              plugins={PLUGINS}
              visiblePlugin={initialVisiblePlugin}
              storage={graphiqlStorage}
              brand={brand}
              initialQuery={query}
              initialVariables={variables}
              onEditQuery={(value) => editParameter('query', value)}
              onEditVariables={(value) => editParameter('variables', value)}
              onEditOperationName={(value) =>
                editParameter('operationName', value)
              }
            >
              <ResultListener onResult={setResponse} />
              <Onboarding
                response={response}
                tourOpen={tourOpen}
                onTourClose={closeTour}
                store={onboardingStore}
              />
              <InitialOperation
                name={
                  typeof operationName === 'string' ? operationName : undefined
                }
              />
            </GraphiQL>
          </AppPluginContext.Provider>
        ) : (
          <div className="graphiql-loading">Loading…</div>
        )}
      </div>
    </div>
  );
};

const ConnectedApp = () => {
  const config = useFetchConfig();
  const [pathname, setPathname] = useState(window.location.pathname);
  const [parameters, setParameters] = useState(
    queryString.parse(window.location.search)
  );

  useEffect(() => {
    // Listen for popstate events (back/forward browser buttons)
    const handlePopState = () => {
      setPathname(window.location.pathname);
      setParameters(queryString.parse(window.location.search));
    };

    window.addEventListener('popstate', handlePopState);

    // Check for path changes only when they actually change
    let lastPath = window.location.pathname;
    let lastSearch = window.location.search;

    const checkForPathChanges = () => {
      const currentPath = window.location.pathname;
      const currentSearch = window.location.search;

      // Only update state if something actually changed
      if (currentPath !== lastPath) {
        setPathname(currentPath);
        lastPath = currentPath;
      }

      if (currentSearch !== lastSearch) {
        setParameters(queryString.parse(currentSearch));
        lastSearch = currentSearch;
      }
    };

    // Check for path changes less frequently and only when needed
    const interval = setInterval(checkForPathChanges, 500);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      clearInterval(interval);
    };
  }, []);

  if (!config.services) {
    return null;
  }

  return (
    <ConfigContext.Provider value={config}>
      <App
        pathname={pathname}
        parameters={parameters}
        setParameters={setParameters}
      />
    </ConfigContext.Provider>
  );
};

export default ConnectedApp;
