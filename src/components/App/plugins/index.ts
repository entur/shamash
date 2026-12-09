import type { GraphiQLPlugin } from '@graphiql/react';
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
