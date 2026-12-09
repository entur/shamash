import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import FindIdPanel from './FindIdPanel';

const getFeatures = vi.fn();

vi.mock('../../../services/enturService', () => ({
  default: () => ({ getFeatures }),
}));
vi.mock('../../../config/ConfigContext', () => ({
  useConfig: () => ({ enturClientName: 'test-client' }),
}));

const feature = {
  properties: {
    id: 'NSR:StopPlace:58366',
    label: 'Jernbanetorget, Oslo',
    category: ['onstreetBus', 'metroStation'],
  },
};

const search = async (text: string) => {
  const user = userEvent.setup();
  render(<FindIdPanel />);
  await user.type(screen.getByLabelText(/Search for a stop place/), text);
  return user;
};

describe('FindIdPanel', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    getFeatures.mockReset();
  });

  test('searches once typing pauses and lists the results', async () => {
    getFeatures.mockResolvedValue([feature]);
    await search('Jernbanetorget');

    expect(await screen.findByText('Jernbanetorget, Oslo')).toBeInTheDocument();
    expect(screen.getByText('NSR:StopPlace:58366')).toBeInTheDocument();
    expect(getFeatures).toHaveBeenCalledTimes(1);
    expect(getFeatures).toHaveBeenCalledWith('Jernbanetorget', undefined, {
      limit: 8,
    });
  });

  test('says when nothing matched', async () => {
    getFeatures.mockResolvedValue([]);
    await search('zzz');

    expect(
      await screen.findByText('No matches for “zzz”.')
    ).toBeInTheDocument();
  });

  test('shows that a search is running', async () => {
    getFeatures.mockReturnValue(new Promise(() => {}));
    await search('Jernbanetorget');

    expect(screen.getByRole('status')).toHaveTextContent('Searching…');
  });

  test('tells a failed search apart from no matches', async () => {
    getFeatures.mockRejectedValue(new Error('Geocoder responded with 503'));
    await search('Jernbanetorget');

    expect(
      await screen.findByText(/Couldn't reach the geocoder/)
    ).toBeInTheDocument();
    expect(screen.queryByText(/No matches/)).not.toBeInTheDocument();
  });

  test('ignores a late answer to an earlier search for the same text', async () => {
    const pending: {
      resolve: (v: unknown) => void;
      reject: (e: unknown) => void;
    }[] = [];
    getFeatures.mockImplementation(
      () => new Promise((resolve, reject) => pending.push({ resolve, reject }))
    );
    const user = await search('Oslo');
    await waitFor(() => expect(getFeatures).toHaveBeenCalledTimes(1));
    await user.type(screen.getByLabelText(/Search for a stop place/), ' S');
    await waitFor(() => expect(getFeatures).toHaveBeenCalledTimes(2));
    await user.type(
      screen.getByLabelText(/Search for a stop place/),
      '{Backspace}{Backspace}'
    );
    await waitFor(() => expect(getFeatures).toHaveBeenCalledTimes(3));

    await act(async () => pending[2].resolve([feature]));
    await act(async () => pending[0].reject(new Error('timeout')));

    expect(screen.getByText('Jernbanetorget, Oslo')).toBeInTheDocument();
    expect(screen.queryByText(/Couldn't reach the geocoder/)).toBeNull();
  });

  test('copies the ID of a clicked result', async () => {
    getFeatures.mockResolvedValue([feature]);
    const user = await search('Jernbanetorget');
    const writeText = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue(undefined);

    await user.click(await screen.findByText('Jernbanetorget, Oslo'));

    expect(writeText).toHaveBeenCalledWith('NSR:StopPlace:58366');
    expect(await screen.findByText('Copied')).toBeInTheDocument();
  });

  test('says so when the clipboard is blocked', async () => {
    getFeatures.mockResolvedValue([feature]);
    const user = await search('Jernbanetorget');
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new Error('denied')
    );

    await user.click(await screen.findByText('Jernbanetorget, Oslo'));

    expect(await screen.findByText(/Couldn't copy/)).toBeInTheDocument();
  });
});
