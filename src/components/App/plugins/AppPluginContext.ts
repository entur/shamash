import { createContext, useContext } from 'react';

// GraphiQL plugins are static objects whose components take no props, so the
// app state they need is passed in through this context instead.
export interface AppPluginContextValue {
  /** The latest response, for the map. */
  response: unknown;
  exampleKeys: string[];
  /** The example the page was opened with (`?example=`), if any. */
  currentExample?: string;
  exampleHref: (key: string) => string;
}

export const AppPluginContext = createContext<AppPluginContextValue>({
  response: undefined,
  exampleKeys: [],
  exampleHref: () => '#',
});

export const useAppPluginContext = () => useContext(AppPluginContext);
