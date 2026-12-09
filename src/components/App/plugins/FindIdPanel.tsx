import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanelHeader, SearchInput } from '@graphiql/react';
import createEnturService, {
  type Feature,
} from '../../../services/enturService';
import { useConfig } from '../../../config/ConfigContext';
import { useAppPluginContext } from './AppPluginContext';
import styles from './plugins.module.css';

const SEARCH_DELAY_MS = 400;
const COPIED_MS = 1500;

type CopyStatus = 'copied' | 'failed';
const COPY_STATUS_TEXT: Record<CopyStatus, string> = {
  copied: 'Copied',
  failed: "Couldn't copy. Allow clipboard access and try again.",
};

type SearchState =
  | { status: 'idle' }
  | { status: 'searching'; query: string }
  | { status: 'done'; query: string }
  | { status: 'failed'; query: string };

const FindIdPanel = () => {
  const { enturClientName } = useConfig();
  const service = useMemo(
    () => createEnturService({ clientName: enturClientName }),
    [enturClientName]
  );
  const { findIdSession: session } = useAppPluginContext();
  const [query, setQueryState] = useState(() => session.restore().query);
  // Results stay on screen while the next search runs, to avoid flicker
  const [results, setResultsState] = useState(() => session.restore().results);
  const [search, setSearch] = useState<SearchState>({ status: 'idle' });
  const [copyStatus, setCopyStatus] = useState<{
    id: string;
    status: CopyStatus;
  } | null>(null);
  const latestRequest = useRef(0);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copyStatusTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(searchTimer.current);
      clearTimeout(copyStatusTimer.current);
    },
    []
  );

  const setQuery = (value: string) => {
    session.save({ query: value });
    setQueryState(value);
  };
  const setResults = (features: Feature[]) => {
    session.save({ results: features });
    setResultsState(features);
  };

  const onQueryChange = (value: string) => {
    setQuery(value);
    // Each keystroke starts a new request; answers to earlier ones are
    // dropped, even when the user has typed their way back to the same text
    const request = ++latestRequest.current;
    clearTimeout(searchTimer.current);

    if (!value.trim()) {
      setResults([]);
      setSearch({ status: 'idle' });
      return;
    }

    setSearch({ status: 'searching', query: value });
    searchTimer.current = setTimeout(() => {
      service.getFeatures(value, { limit: 8 }).then(
        (features) => {
          if (request !== latestRequest.current) return;
          setResults(features);
          setSearch({ status: 'done', query: value });
        },
        () => {
          if (request !== latestRequest.current) return;
          setResults([]);
          setSearch({ status: 'failed', query: value });
        }
      );
    }, SEARCH_DELAY_MS);
  };

  const showCopyStatus = (id: string, status: CopyStatus) => {
    setCopyStatus({ id, status });
    clearTimeout(copyStatusTimer.current);
    copyStatusTimer.current = setTimeout(() => setCopyStatus(null), COPIED_MS);
  };

  const copy = (id: string) => {
    if (!navigator.clipboard) {
      showCopyStatus(id, 'failed');
      return;
    }
    navigator.clipboard.writeText(id).then(
      () => showCopyStatus(id, 'copied'),
      () => showCopyStatus(id, 'failed')
    );
  };

  return (
    <section className={`graphiql-side-panel-content ${styles.panel}`}>
      <PanelHeader
        title="Search for ID"
        subtitle="Find the ID of a stop place or address. Click a result to copy its ID."
      />
      <div className={styles.search}>
        <SearchInput
          value={query}
          onChange={(e) => onQueryChange(e.currentTarget.value)}
          placeholder="Jernbanetorget"
          aria-label="Search for a stop place or address"
          autoFocus
        />
      </div>
      <output className={styles.status}>
        {search.status === 'searching' && 'Searching…'}
        {search.status === 'done' &&
          results.length === 0 &&
          `No matches for “${search.query}”.`}
        {search.status === 'failed' &&
          "Couldn't reach the geocoder. Check your connection and try again."}
      </output>
      <ul className={styles.list}>
        {results.map(({ properties: { id, label, category } }) => (
          <li key={id}>
            <button
              type="button"
              className={styles.result}
              onClick={() => copy(id)}
              title="Copy ID"
            >
              <span className={styles.resultLabel}>{label}</span>
              <span className={styles.resultId}>
                {copyStatus?.id === id
                  ? COPY_STATUS_TEXT[copyStatus.status]
                  : id}
              </span>
              {category.length > 0 && (
                <span className={styles.resultMeta}>{category.join(', ')}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default FindIdPanel;
