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
import {
  exampleContent,
  loadEditorContent,
  type EditorContent,
  type ExampleQuery,
} from '../../utils/editorContent';

import 'graphiql/style.css';

import { ResultListener } from './ResultListener';
import { InitialOperation } from './InitialOperation';
import { EditorLoader, type EditorLoaderHandle } from './EditorLoader';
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
  // What the editors were last loaded with, until the user edits it
  const loadedContent = useRef<EditorContent | null>(null);
  const editorLoader = useRef<EditorLoaderHandle>(null);
  const isLoadingEditors = useRef(false);
  const lastNavigation = useRef(0);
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

  const editParameter = (key: keyof EditorContent, value: string) => {
    if (isLoadingEditors.current) return;

    // The editors also report what they were loaded with: keep the URL (a
    // short ?example= one, say) until the user actually edits something
    const loaded = loadedContent.current;
    if (loaded) {
      // GraphiQL finds the operation name in the loaded query by itself
      if (key === 'operationName') loaded.operationName ??= value;
      if (loaded[key] === value) return;
    }
    loadedContent.current = null;

    setParameters((prevParameters: Record<string, any>) => {
      if (prevParameters[key] === value) return prevParameters;

      // The editors no longer hold what the URL says: show the full query and
      // variables in it instead
      const newParameters: Record<string, any> = {
        ...(loaded && { query: loaded.query }),
        ...(loaded?.variables && { variables: loaded.variables }),
        ...prevParameters,
        [key]: value,
      };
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

  const [exampleQueries, setExampleQueries] = useState<
    Record<string, ExampleQuery>
  >({});

  // Load example queries dynamically when service changes
  useEffect(() => {
    const loadExampleQueries = async () => {
      if (!currentService?.queries) return;

      try {
        const modules = await import.meta.glob('../../queries/**/index.ts');
        const path = `../../queries/${currentService.queries}/index.ts`;
        setExampleQueries(
          (await modules[path]()) as Record<string, ExampleQuery>
        );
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

  // Show the Examples panel when the page is opened from a link to an example.
  // Read once: GraphiQL re-applies it whenever it changes.
  const [initialVisiblePlugin] = useState(() =>
    currentExample ? EXAMPLES_PLUGIN : undefined
  );

  useEffect(() => {
    const setInitialQuery = async () => {
      const urlQuery = parameters.query;

      if (urlQuery) {
        // Explicit query parameter takes precedence
        setQuery(urlQuery);
        setQueryInitialized(true);
        hasInitializedQuery.current = true;
      } else if (currentService && !hasInitializedQuery.current) {
        // Only on initial load, not when the user clears the query. The URL
        // stays as it is until the user makes edits.
        const content = await loadEditorContent(
          { example: currentExample, variables: parameters.variables },
          currentService
        );
        loadedContent.current = content;
        setQuery(content.query);
        if (content.variables) {
          // Set variables in state without updating URL (keeps short URL)
          setParameters((prev) => ({ ...prev, variables: content.variables }));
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
  }, [
    parameters.query,
    parameters.variables,
    currentExample,
    currentService,
    setParameters,
  ]);

  const loadEditors = useCallback((content: EditorContent) => {
    isLoadingEditors.current = true;
    try {
      if (!editorLoader.current?.load(content)) return false;
    } finally {
      isLoadingEditors.current = false;
    }
    loadedContent.current = { ...content };
    setResponse(undefined);
    return true;
  }, []);

  const openExample = useCallback(
    (key: string) => {
      const example = exampleQueries[key];
      if (!example || !loadEditors(exampleContent(example))) return false;

      lastNavigation.current += 1;
      const search = `?${queryString.stringify({ example: key })}`;
      // Like a link: opening what is already open adds no history entry
      if (search !== window.location.search) history.push({ search });
      setParameters({ example: key });
      return true;
    },
    [exampleQueries, loadEditors, setParameters]
  );

  // Opening an example adds a history entry, so back and forward must load the
  // editors again from the URL
  useEffect(() => {
    if (!currentService) return;

    const handlePopState = async () => {
      lastNavigation.current += 1;
      const navigation = lastNavigation.current;
      const content = await loadEditorContent(
        queryString.parse(window.location.search),
        currentService
      );
      // Skip if the user has moved on in the meantime
      if (navigation === lastNavigation.current) loadEditors(content);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentService, loadEditors]);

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
      openExample,
      findIdSession,
    }),
    [
      response,
      exampleQueries,
      currentExample,
      currentServiceId,
      openExample,
      findIdSession,
    ]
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
            store). After that, EditorLoader changes what the editors hold: for
            examples and browser back/forward. Service and environment changes reload
            the page. Do NOT add key={query}. Query state changes on every keystroke
            and that would remount on each character. */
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
              <EditorLoader ref={editorLoader} />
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
