import React, { createRef } from 'react';
import { render } from '@testing-library/react';
import { useGraphiQL, useGraphiQLActions } from '@graphiql/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditorLoader, type EditorLoaderHandle } from './EditorLoader';

vi.mock('@graphiql/react', () => ({
  useGraphiQL: vi.fn(),
  useGraphiQLActions: vi.fn(),
}));

const createEditor = (initial: string) => {
  let value = initial;
  return {
    getValue: () => value,
    setValue: (next: string) => {
      value = next;
    },
  };
};

describe('EditorLoader', () => {
  const setup = (ready = true) => {
    const editors = {
      queryEditor: ready ? createEditor('{ old }') : undefined,
      variableEditor: ready ? createEditor('{"old": 1}') : undefined,
      headerEditor: ready ? createEditor('{"x-key": "1"}') : undefined,
    };
    const actions = {
      // As in GraphiQL: a new tab starts with empty editors
      addTab: vi.fn(() => {
        Object.values(editors).forEach((editor) => editor?.setValue(''));
      }),
      closeTab: vi.fn(),
      setOperationName: vi.fn(),
    };
    vi.mocked(useGraphiQL).mockImplementation((selector) =>
      (selector as (state: unknown) => unknown)({
        ...editors,
        activeTabIndex: 2,
      })
    );
    vi.mocked(useGraphiQLActions).mockReturnValue(
      actions as unknown as ReturnType<typeof useGraphiQLActions>
    );
    const ref = createRef<EditorLoaderHandle>();
    render(<EditorLoader ref={ref} />);
    return { editors, actions, load: ref.current!.load };
  };

  beforeEach(() => vi.clearAllMocks());

  it('replaces the query and variables', () => {
    const { editors, load } = setup();

    expect(load({ query: '{ a }', variables: '{"a": 1}' })).toBe(true);

    expect(editors.queryEditor!.getValue()).toBe('{ a }');
    expect(editors.variableEditor!.getValue()).toBe('{"a": 1}');
  });

  it('clears the variables when there are none', () => {
    const { editors, load } = setup();

    load({ query: '{ a }', variables: '' });

    expect(editors.variableEditor!.getValue()).toBe('');
  });

  it('keeps the request headers', () => {
    const { editors, load } = setup();

    load({ query: '{ a }', variables: '' });

    expect(editors.headerEditor!.getValue()).toBe('{"x-key": "1"}');
  });

  // Only a new tab clears the last response and stops a running request
  it('swaps the active tab for a new one', () => {
    const { actions, load } = setup();

    load({ query: '{ a }', variables: '' });

    expect(actions.addTab).toHaveBeenCalledTimes(1);
    expect(actions.closeTab).toHaveBeenCalledWith(2);
  });

  it('selects the operation, if one is given', () => {
    const { actions, load } = setup();

    load({ query: '{ a }', variables: '' });
    expect(actions.setOperationName).not.toHaveBeenCalled();

    load({
      query: 'query A { a } query B { b }',
      variables: '',
      operationName: 'B',
    });
    expect(actions.setOperationName).toHaveBeenCalledWith('B');
  });

  it('does nothing until the editors are ready', () => {
    const { actions, load } = setup(false);

    expect(load({ query: '{ a }', variables: '' })).toBe(false);
    expect(actions.addTab).not.toHaveBeenCalled();
  });
});
