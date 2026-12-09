import React, {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from 'react';
import { isMacOs, useGraphiQL } from '@graphiql/react';
import { hasMapData } from '../../MapView/mapData';
import { MAP_PLUGIN } from '../plugins';
import { Callout, type Placement } from './Callout';
import type { HintId, OnboardingStore } from './onboardingStore';
import { findTarget, type TargetId } from './targets';
import styles from './Callout.module.css';

const SHORTCUT = `${isMacOs ? '⌘' : 'Ctrl'} + Enter`;

const HINTS: Record<
  HintId,
  { target: TargetId; placement: Placement; text: string }
> = {
  run: {
    target: 'run',
    placement: 'bottom',
    text: `Run the query here to see the result. Shortcut: ${SHORTCUT}.`,
  },
  map: {
    target: 'map',
    placement: 'right',
    text: 'See this result on a map.',
  },
};

// The editor redraws its lines on every keystroke; none of the targets live
// inside it
const outsideEditor = (record: MutationRecord) =>
  !(
    record.target instanceof Element && record.target.closest('.monaco-editor')
  );

/**
 * Re-renders when GraphiQL adds, removes or relabels elements, so callouts
 * find a button that appears late or is replaced. Only watches while asked.
 */
const useDomChanges = (watching: boolean) => {
  const [, changed] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!watching) return;
    let frame = 0;
    const observer = new MutationObserver((records) => {
      if (!records.some(outsideEditor)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(changed);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-label', 'data-tour'],
    });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [watching]);
};

const TOUR_STEPS: {
  target: TargetId;
  placement: Placement;
  text: string;
}[] = [
  {
    target: 'editor',
    placement: 'right-start',
    text: 'Write GraphQL queries here. Suggestions appear as you type (Ctrl + Space shows them any time), and errors are underlined. Results show on the right.',
  },
  {
    target: 'service',
    placement: 'bottom',
    text: 'Pick which Entur API to query, and whether to use dev, staging or production.',
  },
  {
    target: 'run',
    placement: 'bottom',
    text: `Run the query to see the result. Shortcut: ${SHORTCUT}.`,
  },
  {
    target: 'examples',
    placement: 'right',
    text: 'Ready-made queries for this API. Opening one replaces the current query.',
  },
  {
    target: 'map',
    placement: 'right',
    text: 'Draws trips, service journeys, flexible areas and vehicles from the last result.',
  },
  {
    target: 'findId',
    placement: 'right',
    text: 'Find the ID of a stop place, quay or other place to use in your query.',
  },
];

interface OnboardingProps {
  /** Latest non-introspection response, from App's ResultListener state. */
  response: unknown;
  tourOpen: boolean;
  onTourClose: () => void;
  store: OnboardingStore;
}

/**
 * Hints that point new users at Run and the Map, and the tour the "?" button
 * opens. Must be a child of <GraphiQL>.
 */
export const Onboarding: React.FC<OnboardingProps> = ({
  response,
  tourOpen,
  onTourClose,
  store,
}) => {
  const editorReady = useGraphiQL((state) => Boolean(state.queryEditor));
  const isFetching = useGraphiQL((state) => state.isFetching);
  const mapOpen = useGraphiQL(
    (state) => state.visiblePlugin?.title === MAP_PLUGIN.title
  );
  // The store isn't reactive: re-render after retiring a hint
  const [, storeChanged] = useReducer((n: number) => n + 1, 0);

  const retire = (...ids: HintId[]) => {
    ids.forEach((id) => store.retire(id));
    storeChanged();
  };

  // Acting on a hint retires it, even when it isn't showing
  const ranQuery = isFetching || response !== undefined;
  useEffect(() => {
    if (ranQuery) {
      store.retire('run');
      storeChanged();
    }
  }, [ranQuery, store]);
  useEffect(() => {
    if (mapOpen) {
      store.retire('map');
      storeChanged();
    }
  }, [mapOpen, store]);

  // App re-renders on every keystroke, and the check decodes every
  // polyline: only run it when the Map hint could show, once per response
  const mapHintPossible =
    editorReady && !tourOpen && !mapOpen && store.canShow('map');
  const mappable = useMemo(
    () => mapHintPossible && hasMapData(response),
    [mapHintPossible, response]
  );

  const pickHint = (): HintId | null => {
    if (tourOpen || !editorReady) return null;
    if (store.canShow('run') && !ranQuery) return 'run';
    if (mappable) return 'map';
    return null;
  };
  const hint = pickHint();
  const hintTarget = hint ? findTarget(HINTS[hint].target) : null;
  const shownHint = hintTarget ? hint : null;
  useDomChanges(hint !== null);

  useEffect(() => {
    if (shownHint) store.recordShown(shownHint);
  }, [shownHint, store]);

  const closeTour = useCallback(() => {
    // Back to "?" only if focus was still in the tour, not if the user had
    // moved on to the editor or elsewhere
    const active = document.activeElement;
    const focusInTour =
      !active ||
      active === document.body ||
      active.closest('[role="dialog"][aria-label="Tour"]') !== null;
    // The tour has shown where Run is. The Map hint stays: it comes when a
    // result can be drawn, which the tour can't show.
    store.retire('run');
    storeChanged();
    onTourClose();
    if (focusInTour) {
      document
        .querySelector<HTMLElement>('button[aria-label="Show tour"]')
        ?.focus();
    }
  }, [onTourClose, store]);

  if (tourOpen) return <Tour onClose={closeTour} onEmpty={onTourClose} />;
  if (!shownHint || !hintTarget) return null;

  return (
    <Callout
      target={hintTarget}
      placement={HINTS[shownHint].placement}
      variant="hint"
      onClose={() => retire(shownHint)}
    >
      {HINTS[shownHint].text}
    </Callout>
  );
};

const Tour: React.FC<{
  onClose: () => void;
  /** Nothing to show: close without counting the tour as seen. */
  onEmpty: () => void;
}> = ({ onClose, onEmpty }) => {
  // Steps whose element is missing (renamed by an upgrade) are left out
  const [steps] = useState(() =>
    TOUR_STEPS.filter((step) => findTarget(step.target))
  );
  const [index, setIndex] = useState(0);
  useDomChanges(true);

  // Elements are looked up on every render: GraphiQL may replace them. A
  // step whose element went away is passed over for the next one that has
  // one.
  const findStep = (from: number, direction: 1 | -1) => {
    for (let i = from; i >= 0 && i < steps.length; i += direction) {
      const element = findTarget(steps[i].target);
      if (element) return { at: i, element };
    }
    return null;
  };
  const current = findStep(index, 1);

  const ended = current === null;
  useEffect(() => {
    if (steps.length === 0) onEmpty();
    else if (ended) onClose();
  }, [steps.length, ended, onEmpty, onClose]);

  if (!current) return null;
  const step = steps[current.at];
  const element = current.element;

  const isLast = findStep(current.at + 1, 1) === null;

  return (
    <Callout
      key={current.at}
      target={element}
      placement={step.placement}
      variant="tour"
      label="Tour"
      onClose={onClose}
      progress={`${current.at + 1} of ${steps.length}`}
      footer={
        <>
          {current.at > 0 && findStep(current.at - 1, -1) && (
            <button
              type="button"
              className={styles.secondary}
              onClick={() => setIndex(findStep(current.at - 1, -1)?.at ?? 0)}
            >
              Back
            </button>
          )}
          <button
            type="button"
            className={styles.primary}
            onClick={isLast ? onClose : () => setIndex(current.at + 1)}
          >
            {isLast ? 'Done' : 'Next'}
          </button>
        </>
      }
    >
      {step.text}
    </Callout>
  );
};
