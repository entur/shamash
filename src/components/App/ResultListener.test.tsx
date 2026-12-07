import React from 'react';
import { render } from '@testing-library/react';
import { useGraphiQLPluginContext } from '@graphiql/react';
import type { TransportResponse } from '@graphiql/toolkit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResultListener } from './ResultListener';

vi.mock('@graphiql/react', () => ({ useGraphiQLPluginContext: vi.fn() }));

type Callback = (response: TransportResponse) => void;

const response = (body: unknown) => ({ body }) as TransportResponse;

describe('ResultListener', () => {
  let callback: Callback | undefined;
  const cleanup = vi.fn();

  beforeEach(() => {
    callback = undefined;
    cleanup.mockReset();
    vi.mocked(useGraphiQLPluginContext).mockReturnValue({
      transport: {
        onResponse: (cb: Callback) => {
          callback = cb;
          return cleanup;
        },
      },
    } as unknown as ReturnType<typeof useGraphiQLPluginContext>);
  });

  it('sends each result to onResult', () => {
    const onResult = vi.fn();
    render(<ResultListener onResult={onResult} />);

    callback!(response({ data: { trip: 1 } }));
    callback!(response({ data: { trip: 2 } }));

    expect(onResult.mock.calls).toEqual([
      [{ data: { trip: 1 } }],
      [{ data: { trip: 2 } }],
    ]);
  });

  it('ignores the schema introspection', () => {
    const onResult = vi.fn();
    render(<ResultListener onResult={onResult} />);

    callback!(response({ data: { __schema: {} } }));

    expect(onResult).not.toHaveBeenCalled();
  });

  it('sends a result that has __schema and other fields', () => {
    const onResult = vi.fn();
    render(<ResultListener onResult={onResult} />);

    callback!(response({ data: { __schema: {}, trip: 1 } }));

    expect(onResult).toHaveBeenCalledWith({ data: { __schema: {}, trip: 1 } });
  });

  it('sends errors without data', () => {
    const onResult = vi.fn();
    render(<ResultListener onResult={onResult} />);

    callback!(response({ errors: [{ message: 'boom' }] }));

    expect(onResult).toHaveBeenCalledWith({ errors: [{ message: 'boom' }] });
  });

  it('stops listening on unmount', () => {
    const { unmount } = render(<ResultListener onResult={vi.fn()} />);

    unmount();

    expect(cleanup).toHaveBeenCalled();
  });
});
