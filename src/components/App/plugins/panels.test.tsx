import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { ExamplesPanel, MapPanel } from './panels';
import {
  AppPluginContext,
  createFindIdSession,
  type AppPluginContextValue,
} from './AppPluginContext';

vi.mock('../../MapView', () => ({
  default: ({ response }: { response: unknown }) => (
    <div data-testid="map">{JSON.stringify(response)}</div>
  ),
}));

const renderWith = (
  panel: React.ReactElement,
  value: Partial<AppPluginContextValue>
) =>
  render(
    <AppPluginContext.Provider
      value={{
        response: undefined,
        exampleKeys: [],
        exampleHref: (key) => `/journey-planner-v3?example=${key}`,
        openExample: () => false,
        findIdSession: createFindIdSession(),
        ...value,
      }}
    >
      {panel}
    </AppPluginContext.Provider>
  );

describe('ExamplesPanel', () => {
  test('lists each example as a link, so it can open in a new tab', () => {
    renderWith(<ExamplesPanel />, {
      exampleKeys: ['tripQuery', 'stopPlaceQuery'],
    });

    expect(screen.getByRole('link', { name: 'tripQuery' })).toHaveAttribute(
      'href',
      '/journey-planner-v3?example=tripQuery'
    );
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  // Returns whether the click was left to the browser (which follows the link)
  const clickExample = async (opened: boolean, modifier = '') => {
    const openExample = vi.fn(() => opened);
    renderWith(<ExamplesPanel />, { exampleKeys: ['tripQuery'], openExample });
    let followed = false;
    const onClick = (event: MouseEvent) => {
      followed = !event.defaultPrevented;
      event.preventDefault(); // jsdom can't navigate
    };
    window.addEventListener('click', onClick);
    const user = userEvent.setup();
    if (modifier) await user.keyboard(`{${modifier}>}`);
    await user.click(screen.getByRole('link', { name: 'tripQuery' }));
    window.removeEventListener('click', onClick);
    return { openExample, followed };
  };

  test('opens an example in place on a plain click', async () => {
    const { openExample, followed } = await clickExample(true);

    expect(openExample).toHaveBeenCalledWith('tripQuery');
    expect(followed).toBe(false);
  });

  test('follows the link when the example cannot open in place', async () => {
    const { followed } = await clickExample(false);

    expect(followed).toBe(true);
  });

  test.each(['Meta', 'Control', 'Shift', 'Alt'])(
    'leaves a %s-click to the browser',
    async (modifier) => {
      const { openExample, followed } = await clickExample(true, modifier);

      expect(openExample).not.toHaveBeenCalled();
      expect(followed).toBe(true);
    }
  );

  test('marks the example that is open', () => {
    renderWith(<ExamplesPanel />, {
      exampleKeys: ['tripQuery', 'stopPlaceQuery'],
      currentExample: 'stopPlaceQuery',
    });

    expect(
      screen.getByRole('link', { name: 'stopPlaceQuery' })
    ).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'tripQuery' })).not.toHaveAttribute(
      'aria-current'
    );
  });

  test('says when the service has no examples', () => {
    renderWith(<ExamplesPanel />, {});

    expect(
      screen.getByText('This service has no examples.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});

describe('MapPanel', () => {
  // Stop places and quays are not drawn, so the subtitle must not promise them
  test('says what the map can draw', () => {
    renderWith(<MapPanel />, {});

    expect(
      screen.getByText(
        'Draws trips, service journeys, flexible areas and vehicles from the last response.'
      )
    ).toBeInTheDocument();
  });

  test('asks for a query before there is a response', () => {
    renderWith(<MapPanel />, {});

    expect(
      screen.getByText('Run a query to see its results here.')
    ).toBeInTheDocument();
    expect(screen.queryByTestId('map')).not.toBeInTheDocument();
  });

  test('shows the latest response on the map', async () => {
    renderWith(<MapPanel />, { response: { data: { trip: {} } } });

    expect(await screen.findByTestId('map')).toHaveTextContent(
      '{"data":{"trip":{}}}'
    );
  });
});
