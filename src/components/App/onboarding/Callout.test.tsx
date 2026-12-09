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
  test('a hint shows its text without taking focus', async () => {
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

    expect(await screen.findByText('Run the query here')).toHaveAttribute(
      'role',
      'status'
    );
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

  test('closing a hint moves focus to what it pointed at, not the page start', async () => {
    const target = addTarget();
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

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(target).toHaveFocus();
    target.remove();
  });

  test('Escape closes a hint while focus is inside it', async () => {
    const target = addTarget();
    const onClose = vi.fn();
    render(
      <Callout
        target={target}
        placement="bottom"
        variant="hint"
        onClose={onClose}
      >
        Text
      </Callout>
    );

    screen.getByRole('button', { name: 'Close' }).focus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(target).toHaveFocus();
    target.remove();
  });

  test('Escape on the element a hint points at closes it, focus staying there', async () => {
    const target = addTarget();
    const onClose = vi.fn();
    render(
      <Callout
        target={target}
        placement="bottom"
        variant="hint"
        onClose={onClose}
      >
        Text
      </Callout>
    );

    target.focus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(target).toHaveFocus();
    target.remove();
  });

  // GraphiQL's tooltip on Run claims Escape first
  test('Escape on its element closes a hint even when a tooltip used the key too', async () => {
    const target = addTarget();
    target.addEventListener('keydown', (event) => event.preventDefault());
    const onClose = vi.fn();
    render(
      <Callout
        target={target}
        placement="bottom"
        variant="hint"
        onClose={onClose}
      >
        Text
      </Callout>
    );

    target.focus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    target.remove();
  });

  test('Escape elsewhere leaves a hint alone', async () => {
    const target = addTarget();
    const other = addTarget();
    const onClose = vi.fn();
    render(
      <Callout
        target={target}
        placement="bottom"
        variant="hint"
        onClose={onClose}
      >
        Text
      </Callout>
    );

    other.focus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    target.remove();
    other.remove();
  });

  // Screen readers announce a status region's changes, not its first content
  test('a hint adds its text after its status region is in the page', async () => {
    const target = addTarget();
    const regions: { empty: boolean }[] = [];
    const observer = new MutationObserver((mutations) => {
      for (const { addedNodes } of mutations) {
        addedNodes.forEach((node) => {
          if (node instanceof HTMLElement) {
            const status = node.matches('[role=status]')
              ? node
              : node.querySelector('[role=status]');
            if (status) regions.push({ empty: status.textContent === '' });
          }
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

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
    await screen.findByText('Run the query here');
    observer.disconnect();

    expect(regions[0]).toEqual({ empty: true });
    target.remove();
  });

  test('a tour step describes itself with its text and progress, not its buttons', () => {
    const target = addTarget();
    render(
      <Callout
        target={target}
        placement="bottom"
        variant="tour"
        label="Tour"
        onClose={vi.fn()}
        progress="2 of 5"
        footer={<button type="button">Next</button>}
      >
        Step text
      </Callout>
    );

    expect(
      screen.getByRole('dialog', { name: 'Tour' })
    ).toHaveAccessibleDescription('Step text 2 of 5');
    target.remove();
  });

  describe('Escape from the editor', () => {
    const renderTour = (onClose: () => void) => {
      const target = addTarget();
      const editor = document.createElement('div');
      editor.className = 'monaco-editor';
      editor.innerHTML =
        '<textarea></textarea><div class="suggest-widget"></div>';
      document.body.append(editor);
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
      editor.querySelector('textarea')!.focus();
      return {
        editor,
        cleanup: () => {
          target.remove();
          editor.remove();
        },
      };
    };

    test('ends the tour', async () => {
      const onClose = vi.fn();
      const { cleanup } = renderTour(onClose);
      await userEvent.keyboard('{Escape}');
      expect(onClose).toHaveBeenCalledTimes(1);
      cleanup();
    });

    test('closes open suggestions instead of the tour', async () => {
      const onClose = vi.fn();
      const { editor, cleanup } = renderTour(onClose);
      editor.querySelector('.suggest-widget')!.classList.add('visible');
      await userEvent.keyboard('{Escape}');
      expect(onClose).not.toHaveBeenCalled();
      cleanup();
    });
  });

  test('a tour step takes focus without scrolling the page', () => {
    const target = addTarget();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    render(
      <Callout
        target={target}
        placement="bottom"
        variant="tour"
        label="Tour"
        onClose={vi.fn()}
      >
        Step text
      </Callout>
    );
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    focus.mockRestore();
    target.remove();
  });
});
