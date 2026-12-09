import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import EnturBrand from './EnturBrand';

const settings = vi.hoisted(() => ({ resolvedTheme: 'light' }));

vi.mock('@graphiql/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@graphiql/react')>()),
  useGraphiQLSettings: () => settings,
  // The real dialog needs GraphiQL around it; targets.test.tsx covers that
  SettingsDialog: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="Settings" /> : null,
}));
vi.mock('../../static/images/entur.png', () => ({ default: 'entur.png' }));
vi.mock('../../static/images/entur-white.png', () => ({
  default: 'entur-white.png',
}));

const services = [
  { id: 'journey-planner-v3', name: 'journey-planner-v3' },
  { id: 'mobility', name: 'mobility' },
];

const renderBrand = (props: Partial<React.ComponentProps<typeof EnturBrand>>) =>
  render(
    <EnturBrand
      services={services}
      currentServiceId="journey-planner-v3"
      onServiceChange={vi.fn()}
      environment="dev"
      isLocal={false}
      onEnvironmentChange={vi.fn()}
      onShowTour={vi.fn()}
      {...props}
    />
  );

describe('EnturBrand', () => {
  test.each([
    ['prod', 'Prod'],
    ['staging', 'Staging'],
    ['dev', 'Dev'],
  ] as const)('shows the %s environment', (environment, label) => {
    renderBrand({ environment });
    const pill = screen.getByRole('button', {
      name: `Environment: ${label}`,
    });
    expect(pill.dataset.env).toBe(environment);
  });

  test.each([
    ['light', 'entur.png'],
    ['dark', 'entur-white.png'],
  ])('shows the logo for the %s theme', (theme, src) => {
    settings.resolvedTheme = theme;
    renderBrand({});
    expect(screen.getByRole('img', { name: 'Entur' })).toHaveAttribute(
      'src',
      src
    );
  });

  test('shows Local and the backend, and disables switching, when running locally', async () => {
    const onEnvironmentChange = vi.fn();
    renderBrand({ isLocal: true, onEnvironmentChange });

    const pill = screen.getByRole('button', {
      name: 'Environment: Local · Dev',
    });
    // Coloured by the backend, so local against prod still shows prod
    expect(pill.dataset.env).toBe('dev');
    expect(pill).toHaveAttribute('data-local');

    await userEvent.click(pill);
    const prod = await screen.findByRole('menuitemradio', { name: /Prod/ });
    expect(prod).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menu')).toHaveAccessibleDescription(
      /Running locally against Dev/
    );

    await userEvent.click(prod);
    expect(onEnvironmentChange).not.toHaveBeenCalled();
  });

  test('switches environment from the menu', async () => {
    const onEnvironmentChange = vi.fn();
    renderBrand({ onEnvironmentChange });

    await userEvent.click(
      screen.getByRole('button', { name: 'Environment: Dev' })
    );
    expect(
      await screen.findByRole('menuitemradio', { name: /Dev/ })
    ).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('menuitemradio', { name: /Prod/ }));
    expect(onEnvironmentChange).toHaveBeenCalledWith('prod');
  });

  test('switches service from the menu', async () => {
    const onServiceChange = vi.fn();
    renderBrand({ onServiceChange });

    await userEvent.click(
      screen.getByRole('button', { name: 'Service: journey-planner-v3' })
    );
    expect(
      await screen.findByRole('menuitemradio', { name: 'journey-planner-v3' })
    ).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(
      screen.getByRole('menuitemradio', { name: 'mobility' })
    );
    expect(onServiceChange).toHaveBeenCalledWith('mobility');
  });

  test('does not reload when the current choice is picked again', async () => {
    const onServiceChange = vi.fn();
    const onEnvironmentChange = vi.fn();
    renderBrand({ onServiceChange, onEnvironmentChange });

    await userEvent.click(
      screen.getByRole('button', { name: 'Service: journey-planner-v3' })
    );
    await userEvent.click(
      await screen.findByRole('menuitemradio', { name: 'journey-planner-v3' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Environment: Dev' })
    );
    await userEvent.click(
      await screen.findByRole('menuitemradio', { name: /Dev/ })
    );

    expect(onServiceChange).not.toHaveBeenCalled();
    expect(onEnvironmentChange).not.toHaveBeenCalled();
  });

  test('labels the tour button so it reads as more than a symbol', () => {
    renderBrand({});
    expect(screen.getByRole('button', { name: 'Show tour' })).toHaveTextContent(
      'Tour'
    );
  });

  test('opens the tour from the "?" button', async () => {
    const onShowTour = vi.fn();
    renderBrand({ onShowTour });

    await userEvent.click(screen.getByRole('button', { name: 'Show tour' }));
    expect(onShowTour).toHaveBeenCalledTimes(1);
  });

  test('opens the settings from a labelled button', async () => {
    renderBrand({});
    const button = screen.getByRole('button', { name: 'Settings' });
    expect(button).toHaveTextContent('Settings');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(button);
    expect(
      screen.getByRole('dialog', { name: 'Settings' })
    ).toBeInTheDocument();
  });
});
