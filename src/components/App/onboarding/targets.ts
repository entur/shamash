import type { GraphiQLPlugin } from '@graphiql/react';
import { EXAMPLES_PLUGIN, FIND_ID_PLUGIN, MAP_PLUGIN } from '../plugins';

export type TargetId =
  'editor' | 'service' | 'run' | 'examples' | 'map' | 'findId';

// GraphiQL labels a sidebar button "Show <title>", or "Hide <title>" while its
// panel is open
const railButton = ({ title }: GraphiQLPlugin) =>
  ['Show', 'Hide']
    .map((verb) => `.graphiql-activity-rail [aria-label="${verb} ${title}"]`)
    .join(', ');

/** The elements the onboarding points at. Covered by targets.test.tsx. */
export const TARGET_SELECTORS: Record<TargetId, string> = {
  editor: 'section[aria-label="Operation Editor"]',
  service: '[data-tour="service"]',
  // "Stop operation" while a query runs
  run: 'button[aria-label="Run operation"], button[aria-label="Stop operation"]',
  examples: railButton(EXAMPLES_PLUGIN),
  map: railButton(MAP_PLUGIN),
  findId: railButton(FIND_ID_PLUGIN),
};

export function findTarget(
  id: TargetId,
  root: ParentNode = document
): HTMLElement | null {
  return root.querySelector<HTMLElement>(TARGET_SELECTORS[id]);
}
