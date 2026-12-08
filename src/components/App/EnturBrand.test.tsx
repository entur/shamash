import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import EnturBrand from './EnturBrand';

vi.mock('@graphiql/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@graphiql/react')>()),
  useGraphiQLSettings: () => ({ resolvedTheme: 'dark' }),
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

  test('shows Local and disables switching when running locally', async () => {
    const onEnvironmentChange = vi.fn();
    renderBrand({ isLocal: true, onEnvironmentChange });

    await userEvent.click(
      screen.getByRole('button', { name: 'Environment: Local' })
    );
    const prod = await screen.findByRole('menuitem', { name: /Prod/ });
    expect(prod).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText(/Running locally/)).toBeInTheDocument();
  });

  test('switches environment from the menu', async () => {
    const onEnvironmentChange = vi.fn();
    renderBrand({ onEnvironmentChange });

    await userEvent.click(
      screen.getByRole('button', { name: 'Environment: Dev' })
    );
    await userEvent.click(
      await screen.findByRole('menuitem', { name: /Prod/ })
    );
    expect(onEnvironmentChange).toHaveBeenCalledWith('prod');
  });

  test('switches service from the menu', async () => {
    const onServiceChange = vi.fn();
    renderBrand({ onServiceChange });

    await userEvent.click(
      screen.getByRole('button', { name: 'Service: journey-planner-v3' })
    );
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'mobility' })
    );
    expect(onServiceChange).toHaveBeenCalledWith('mobility');
  });
});
