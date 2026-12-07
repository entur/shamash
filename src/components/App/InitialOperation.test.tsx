import React from 'react';
import { render } from '@testing-library/react';
import { useGraphiQL, useGraphiQLActions } from '@graphiql/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InitialOperation } from './InitialOperation';

vi.mock('@graphiql/react', () => ({
  useGraphiQL: vi.fn(),
  useGraphiQLActions: vi.fn(),
}));

const setOperationName = vi.fn();

const withEditor = (queryEditor: unknown) =>
  vi
    .mocked(useGraphiQL)
    .mockImplementation((selector) =>
      (selector as (state: unknown) => unknown)({ queryEditor })
    );

describe('InitialOperation', () => {
  beforeEach(() => {
    setOperationName.mockReset();
    vi.mocked(useGraphiQLActions).mockReturnValue({
      setOperationName,
    } as unknown as ReturnType<typeof useGraphiQLActions>);
  });

  it('selects the operation once the query editor is ready', () => {
    withEditor(undefined);
    const { rerender } = render(<InitialOperation name="B" />);
    expect(setOperationName).not.toHaveBeenCalled();

    withEditor({});
    rerender(<InitialOperation name="B" />);
    rerender(<InitialOperation name="B" />);

    expect(setOperationName).toHaveBeenCalledTimes(1);
    expect(setOperationName).toHaveBeenCalledWith('B');
  });

  it('does nothing without a name', () => {
    withEditor({});
    render(<InitialOperation />);

    expect(setOperationName).not.toHaveBeenCalled();
  });
});
