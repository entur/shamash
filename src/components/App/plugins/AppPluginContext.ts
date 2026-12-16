import { createContext, useContext } from 'react';
import type { Feature } from '../../../services/enturService';

interface FindIdSnapshot {
  query: string;
  results: Feature[];
}

/**
 * What Search for ID shows. GraphiQL unmounts a panel when another one opens,
 * so the panel saves this here to show it again when reopened.
 */
export interface FindIdSession {
  restore: () => FindIdSnapshot;
  save: (patch: Partial<FindIdSnapshot>) => void;
}

export const createFindIdSession = (): FindIdSession => {
  let snapshot: FindIdSnapshot = { query: '', results: [] };
  return {
    restore: () => snapshot,
    save: (patch) => {
      snapshot = { ...snapshot, ...patch };
    },
  };
};

// GraphiQL plugins are static objects whose components take no props, so the
// app state they need is passed in through this context instead.
export interface AppPluginContextValue {
  /** The latest response, for the map. */
  response: unknown;
  exampleKeys: string[];
  /** The example that is open (`?example=`), if any. */
  currentExample?: string;
  exampleHref: (key: string) => string;
  /**
   * Opens an example without reloading the page. Returns false if it can't
   * yet; its link still works then.
   */
  openExample: (key: string) => boolean;
  findIdSession: FindIdSession;
}

export const AppPluginContext = createContext<AppPluginContextValue>({
  response: undefined,
  exampleKeys: [],
  exampleHref: () => '#',
  openExample: () => false,
  findIdSession: createFindIdSession(),
});

export const useAppPluginContext = () => useContext(AppPluginContext);
