import type { GraphiQLPlugin } from '@graphiql/react';
import { COLLECTIONS_PLUGIN, DEFAULT_PLUGINS } from 'graphiql';
import { ExamplesPanel, MapPanel } from './panels';
import FindIdPanel from './FindIdPanel';
import { ExamplesIcon, FindIdIcon, MapIcon } from './icons';

// Kept apart from the panel components so that Vite can hot-reload those
export const EXAMPLES_PLUGIN: GraphiQLPlugin = {
  title: 'Examples',
  icon: ExamplesIcon,
  content: ExamplesPanel,
};

export const MAP_PLUGIN: GraphiQLPlugin = {
  title: 'Map',
  icon: MapIcon,
  content: MapPanel,
};

export const FIND_ID_PLUGIN: GraphiQLPlugin = {
  title: 'Search for ID',
  icon: FindIdIcon,
  content: FindIdPanel,
};

// Collections saves to localStorage and shares it across services. The app
// keeps GraphiQL state in memory, so that a URL always loads what it says.
export const PLUGINS: GraphiQLPlugin[] = [
  ...DEFAULT_PLUGINS.filter((plugin) => plugin !== COLLECTIONS_PLUGIN),
  EXAMPLES_PLUGIN,
  MAP_PLUGIN,
  FIND_ID_PLUGIN,
];
