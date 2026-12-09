import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { Callout } from './Callout';

const addTarget = () => {
  const target = document.createElement('button');
  target.textContent = 'Run';
  document.body.append(target);
  return target;
};

describe('Callout', () => {
  test('a hint shows its text without taking focus', () => {
    const target = addTarget();
    target.focus();

    render(
      <Callout
        target={target}
        placement="bottom"
        variant="hint"
        onClose={vi.fn()}
      >
        Run the query here
      </Callout>
    );

    expect(screen.getByRole('status')).toHaveTextContent('Run the query here');
    expect(target).toHaveFocus();
    target.remove();
  });

  test('a tour step is a named dialog that takes focus and closes on Escape', async () => {
    const target = addTarget();
    const onClose = vi.fn();

    render(
      <Callout
        target={target}
        placement="bottom"
        variant="tour"
        label="Tour"
        onClose={onClose}
      >
        Step text
      </Callout>
    );

    const dialog = screen.getByRole('dialog', { name: 'Tour' });
    expect(dialog).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    target.remove();
  });

  test('the close button closes it', async () => {
    const target = addTarget();
    const onClose = vi.fn();

    render(
      <Callout
        target={target}
        placement="right"
        variant="hint"
        onClose={onClose}
      >
        Text
      </Callout>
    );

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    target.remove();
  });

  test('a tour step highlights its target while it shows', () => {
    const target = addTarget();

    const { unmount } = render(
      <Callout
        target={target}
        placement="bottom"
        variant="tour"
        label="Tour"
        onClose={vi.fn()}
      >
        Text
      </Callout>
    );

    expect(target).toHaveAttribute('data-tour-active');
    unmount();
    expect(target).not.toHaveAttribute('data-tour-active');
    target.remove();
  });

  test('a hint marks its target while it shows, without the tour highlight', () => {
    const target = addTarget();

    const { unmount } = render(
      <Callout
        target={target}
        placement="right"
        variant="hint"
        onClose={vi.fn()}
      >
        Text
      </Callout>
    );

    expect(target).toHaveAttribute('data-hint-target');
    expect(target).not.toHaveAttribute('data-tour-active');
    unmount();
    expect(target).not.toHaveAttribute('data-hint-target');
    target.remove();
  });

  test('shows nothing when its target has left the page', () => {
    const target = addTarget();
    target.remove();

    render(
      <Callout
        target={target}
        placement="bottom"
        variant="hint"
        onClose={vi.fn()}
      >
        Text
      </Callout>
    );

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test.each([
    [
      'another widget already handled it',
      (target: HTMLElement) => {
        target.addEventListener('keydown', (event) => event.preventDefault());
        target.focus();
      },
    ],
    [
      'it was pressed in a menu',
      () => {
        const menu = document.createElement('div');
        menu.setAttribute('role', 'menu');
        const item = document.createElement('button');
        menu.append(item);
        document.body.append(menu);
        item.focus();
      },
    ],
  ])('Escape does not end the tour when %s', async (_, focusElsewhere) => {
    const target = addTarget();
    const onClose = vi.fn();
    render(
      <Callout
        target={target}
        placement="bottom"
        variant="tour"
        label="Tour"
        onClose={onClose}
      >
        Text
      </Callout>
    );

    focusElsewhere(target);
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    target.remove();
  });
});
