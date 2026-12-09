import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  arrow,
  autoUpdate,
  flip,
  offset,
  shift,
  size,
  useFloating,
} from '@floating-ui/react-dom';
import { usePortalContainer } from '@graphiql/react';
import styles from './Callout.module.css';

interface CalloutProps {
  target: HTMLElement;
  placement: Placement;
  /** A hint sits beside the page; a tour step is a dialog that takes focus. */
  variant: 'hint' | 'tour';
  /** Accessible name for the tour dialog; unused for hints. */
  label?: string;
  onClose: () => void;
  children: React.ReactNode;
  /** A tour step's place in the tour, such as "2 of 5". */
  progress?: string;
  /** Buttons under the text. */
  footer?: React.ReactNode;
}

// Beside the sidebar ('right'), or beside the top of something tall, such as
// the editor ('right-start')
export type Placement = 'bottom' | 'right' | 'right-start';

// For each side the card can sit on: which edge the arrow sits on, and how
// to turn it so its visible corner points at the target
const ARROW = {
  top: { edge: 'bottom', rotate: 225 },
  bottom: { edge: 'top', rotate: 45 },
  left: { edge: 'right', rotate: 135 },
  right: { edge: 'left', rotate: -45 },
} as const;

const ESCAPE_OWNERS = '[role="menu"], [role="listbox"], [role="dialog"]';

// The editor's pop-ups that close on Escape: suggestions, find, parameter
// hints. Without one open, Escape in the editor ends the tour.
const EDITOR_POPUPS =
  '.suggest-widget.visible, .find-widget.visible, .parameter-hints-widget.visible';

const escapeOwnedBy = (from: Element | null) => {
  if (from?.closest(ESCAPE_OWNERS)) return true;
  const editor = from?.closest('.monaco-editor');
  return !!editor?.querySelector(EDITOR_POPUPS);
};

// The tour isn't modal: Escape that closes the editor's suggestions, a menu
// or a dialog belongs to them
const escapeClosesTour = (
  event: KeyboardEvent,
  from: Element | null,
  inCallout: boolean
) => !event.defaultPrevented && (inCallout || !escapeOwnedBy(from));

// A hint closes on Escape from what it points at, even when that element's
// tooltip also closed on the same key, or from inside the hint itself
const escapeClosesHint = (
  event: KeyboardEvent,
  inCallout: boolean,
  onTarget: boolean
) => onTarget || (inCallout && !event.defaultPrevented);

/** A small card pointing at an element on the page, for hints and tour steps. */
export const Callout: React.FC<CalloutProps> = ({
  target,
  placement,
  variant,
  label,
  onClose,
  children,
  progress,
  footer,
}) => {
  // Inside GraphiQL's container, where its theme variables apply
  const container = usePortalContainer() ?? document.body;
  const [arrowElement, setArrowElement] = useState<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const isTour = variant === 'tour';
  const textId = useId();
  const progressId = useId();
  // Screen readers announce what changes in a status region, so a hint's
  // region goes in empty and gets its text a frame later
  const [textShown, setTextShown] = useState(isTour);
  useEffect(() => {
    if (isTour) return;
    const frame = requestAnimationFrame(() => setTextShown(true));
    return () => cancelAnimationFrame(frame);
  }, [isTour, target]);

  // Closing a hint takes focus with it: hand it to what the hint pointed at
  // (the tour returns focus to its "?" button itself)
  const close = () => {
    if (!isTour) target.focus();
    onClose();
  };
  const closeRef = useRef(close);
  useLayoutEffect(() => {
    closeRef.current = close;
  });

  const {
    refs,
    floatingStyles,
    middlewareData,
    placement: finalPlacement,
  } = useFloating({
    placement,
    elements: { reference: target },
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(10),
      // Cards beside the sidebar stay on its right: it sits at the screen's
      // left edge, so the other side is off screen
      flip({ mainAxis: !placement.startsWith('right') }),
      shift({ padding: 8 }),
      // Never wider than the screen allows, so no text is cut off
      size({
        padding: 8,
        apply({ availableWidth, elements }) {
          elements.floating.style.maxWidth = `${Math.min(280, availableWidth)}px`;
        },
      }),
      arrow({ element: arrowElement }),
    ],
  });

  // Marks the target: a highlight ring for a tour step, a pulse for a hint
  useLayoutEffect(() => {
    const marker = isTour ? 'data-tour-active' : 'data-hint-target';
    target.setAttribute(marker, '');
    return () => target.removeAttribute(marker);
  }, [isTour, target]);

  // A tour step takes focus when it opens, not when GraphiQL replaces the
  // element it points at
  useLayoutEffect(() => {
    // Before the first position is applied: don't scroll to where it starts
    if (isTour) cardRef.current?.focus({ preventScroll: true });
  }, [isTour]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const from = event.target instanceof Element ? event.target : null;
      const inCallout = from !== null && !!cardRef.current?.contains(from);
      const closes = isTour
        ? escapeClosesTour(event, from, inCallout)
        : escapeClosesHint(event, inCallout, target.contains(from));
      if (!closes) return;
      closeRef.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isTour, target]);

  // A stable ref, so Floating UI doesn't reset the card on every render
  const { setFloating } = refs;
  const cardElementRef = useCallback(
    (node: HTMLDivElement | null) => {
      cardRef.current = node;
      setFloating(node);
    },
    [setFloating]
  );

  if (!target.isConnected) return null;

  const side = finalPlacement.split('-')[0] as keyof typeof ARROW;
  const arrowData = middlewareData.arrow;

  return createPortal(
    <div
      ref={cardElementRef}
      className={styles.callout}
      style={floatingStyles}
      {...(isTour
        ? {
            role: 'dialog',
            'aria-label': label,
            'aria-describedby': progress ? `${textId} ${progressId}` : textId,
            tabIndex: -1,
          }
        : {})}
    >
      <div
        ref={setArrowElement}
        className={styles.arrow}
        style={{
          left: arrowData?.x,
          top: arrowData?.y,
          [ARROW[side].edge]: -6,
          transform: `rotate(${ARROW[side].rotate}deg)`,
        }}
        aria-hidden="true"
      />
      <div className={styles.body}>
        <p
          id={textId}
          className={styles.text}
          role={isTour ? undefined : 'status'}
        >
          {textShown && children}
        </p>
        <button
          type="button"
          className={styles.close}
          aria-label="Close"
          onClick={close}
        >
          ×
        </button>
      </div>
      {(progress || footer) && (
        <div className={styles.footer}>
          {progress && (
            <span id={progressId} className={styles.counter}>
              {progress}
            </span>
          )}
          {footer}
        </div>
      )}
    </div>,
    container
  );
};
