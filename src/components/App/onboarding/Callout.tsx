import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  arrow,
  autoUpdate,
  flip,
  offset,
  shift,
  useFloating,
} from '@floating-ui/react-dom';
import { usePortalContainer } from '@graphiql/react';
import styles from './Callout.module.css';

interface CalloutProps {
  target: HTMLElement;
  placement: 'bottom' | 'right';
  /** A hint sits beside the page; a tour step is a dialog that takes focus. */
  variant: 'hint' | 'tour';
  /** Accessible name for the tour dialog; unused for hints. */
  label?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

// For each side the card can sit on: which edge the arrow sits on, and how
// to turn it so its visible corner points at the target
const ARROW = {
  top: { edge: 'bottom', rotate: 225 },
  bottom: { edge: 'top', rotate: 45 },
  left: { edge: 'right', rotate: 135 },
  right: { edge: 'left', rotate: -45 },
} as const;

const ESCAPE_OWNERS =
  '.monaco-editor, [role="menu"], [role="listbox"], [role="dialog"]';

/** A small card pointing at an element on the page, for hints and tour steps. */
export const Callout: React.FC<CalloutProps> = ({
  target,
  placement,
  variant,
  label,
  onClose,
  children,
  footer,
}) => {
  // Inside GraphiQL's container, where its theme variables apply
  const container = usePortalContainer() ?? document.body;
  const [arrowElement, setArrowElement] = useState<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const isTour = variant === 'tour';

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
      flip(),
      shift({ padding: 8 }),
      arrow({ element: arrowElement }),
    ],
  });

  // Marks the target: a highlight ring for a tour step, a pulse for a hint
  useLayoutEffect(() => {
    const marker = isTour ? 'data-tour-active' : 'data-hint-target';
    target.setAttribute(marker, '');
    if (isTour) cardRef.current?.focus();
    return () => target.removeAttribute(marker);
  }, [isTour, target]);

  useEffect(() => {
    if (!isTour) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      // The tour isn't modal: Escape that closes the editor's suggestions, a
      // menu or a dialog belongs to them
      const from = event.target instanceof Element ? event.target : null;
      const inCallout = from !== null && cardRef.current?.contains(from);
      if (!inCallout && from?.closest(ESCAPE_OWNERS)) return;
      onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isTour, onClose]);

  if (!target.isConnected) return null;

  const side = finalPlacement.split('-')[0] as keyof typeof ARROW;
  const arrowData = middlewareData.arrow;

  return createPortal(
    <div
      ref={(node) => {
        cardRef.current = node;
        refs.setFloating(node);
      }}
      className={`${styles.callout} ${isTour ? '' : styles.hint}`}
      style={floatingStyles}
      {...(isTour
        ? { role: 'dialog', 'aria-label': label, tabIndex: -1 }
        : { role: 'status' })}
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
        <p className={styles.text}>{children}</p>
        <button
          type="button"
          className={styles.close}
          aria-label="Close"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </div>,
    container
  );
};
