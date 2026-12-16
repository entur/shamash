import { afterEach, describe, expect, test, vi } from 'vitest';
import { loadEditorContent } from './editorContent';
import { departureBoardQuery, tripQuery } from '../queries/journey-planner-v3';

const service = { queries: 'journey-planner-v3', defaultQuery: 'trip' };

describe('loadEditorContent', () => {
  afterEach(() => vi.restoreAllMocks());

  test('prefers an explicit query over an example', async () => {
    expect(
      await loadEditorContent(
        {
          query: 'query A { a }',
          variables: '{}',
          operationName: 'A',
          example: 'departureBoardQuery',
        },
        service
      )
    ).toEqual({ query: 'query A { a }', variables: '{}', operationName: 'A' });
  });

  test('loads an example with its variables', async () => {
    expect(
      await loadEditorContent({ example: 'departureBoardQuery' }, service)
    ).toEqual({
      query: departureBoardQuery.query,
      variables: JSON.stringify(departureBoardQuery.variables, null, 2),
    });
  });

  test('loads the default query otherwise', async () => {
    const content = await loadEditorContent({}, service);
    expect(content).toMatchObject({ query: tripQuery.query, variables: '' });
  });

  test('falls back to the default query for an unknown example', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const content = await loadEditorContent({ example: 'nope' }, service);

    expect(content.query).toBe(tripQuery.query);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test('gives an empty query when nothing can be loaded', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const content = await loadEditorContent(
      {},
      { queries: 'nope', defaultQuery: 'nope' }
    );

    expect(content.query).toBe('');
  });
});
