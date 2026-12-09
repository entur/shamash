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
import { Callout } from './Callout';
import type { HintId, OnboardingStore } from './onboardingStore';
import { findTarget, type TargetId } from './targets';
import styles from './Callout.module.css';

const HINT_IDS: HintId[] = ['run', 'map'];

const SHORTCUT = `${isMacOs ? '⌘' : 'Ctrl'} + Enter`;

const HINTS: Record<
  HintId,
  { target: TargetId; placement: 'bottom' | 'right'; text: string }
> = {
  run: {
    target: 'run',
    placement: 'bottom',
    text: `Run the query here to see the result. Shortcut: ${SHORTCUT}.`,
  },
  map: {
    target: 'map',
    placement: 'right',
    text: 'See the trips and stops from this result on a map.',
  },
};

const TOUR_STEPS: {
  target: TargetId;
  placement: 'bottom' | 'right';
  text: string;
}[] = [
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
    text: 'Shows trips, stops and coordinates from the last result.',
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

  // App re-renders on every keystroke; the check decodes every polyline
  const mappable = useMemo(() => hasMapData(response), [response]);

  const pickHint = (): HintId | null => {
    if (tourOpen || !editorReady) return null;
    if (store.canShow('run') && !ranQuery) return 'run';
    if (store.canShow('map') && !mapOpen && mappable) return 'map';
    return null;
  };
  const hint = pickHint();
  const hintTarget = hint ? findTarget(HINTS[hint].target) : null;
  const shownHint = hintTarget ? hint : null;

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
    HINT_IDS.forEach((id) => store.retire(id));
    storeChanged();
    onTourClose();
    if (focusInTour) {
      document
        .querySelector<HTMLElement>('button[aria-label="Show tour"]')
        ?.focus();
    }
  }, [onTourClose, store]);

  if (tourOpen) return <Tour onClose={closeTour} />;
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

const Tour: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  // Steps whose element is missing (renamed by an upgrade) are left out
  const [steps] = useState(() =>
    TOUR_STEPS.flatMap((step) => {
      const target = findTarget(step.target);
      return target ? [{ ...step, element: target }] : [];
    })
  );
  const [index, setIndex] = useState(0);
  const step = steps[index];

  useEffect(() => {
    if (!step) onClose();
  }, [step, onClose]);
  if (!step) return null;

  const isLast = index === steps.length - 1;

  return (
    <Callout
      key={index}
      target={step.element}
      placement={step.placement}
      variant="tour"
      label="Tour"
      onClose={onClose}
      footer={
        <>
          <span className={styles.counter}>
            {index + 1} of {steps.length}
          </span>
          {index > 0 && (
            <button
              type="button"
              className={styles.secondary}
              onClick={() => setIndex(index - 1)}
            >
              Back
            </button>
          )}
          <button
            type="button"
            className={styles.primary}
            onClick={isLast ? onClose : () => setIndex(index + 1)}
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
