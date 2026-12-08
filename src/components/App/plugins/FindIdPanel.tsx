import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanelHeader, SearchInput } from '@graphiql/react';
import createEnturService from '../../../services/enturService';
import { useConfig } from '../../../config/ConfigContext';
import styles from './plugins.module.css';

type Feature = Awaited<
  ReturnType<ReturnType<typeof createEnturService>['getFeatures']>
>[number];

const SEARCH_DELAY_MS = 400;
const COPIED_MS = 1500;

type CopyStatus = 'copied' | 'failed';
const COPY_STATUS_TEXT: Record<CopyStatus, string> = {
  copied: 'Copied',
  failed: "Couldn't copy. Allow clipboard access and try again.",
};

const FindIdPanel = () => {
  const { enturClientName } = useConfig();
  const service = useMemo(
    () => createEnturService({ clientName: enturClientName }),
    [enturClientName]
  );
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Feature[]>([]);
  const [searchedFor, setSearchedFor] = useState('');
  const [copied, setCopied] = useState<{
    id: string;
    status: CopyStatus;
  } | null>(null);
  const latestQuery = useRef('');
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(searchTimer.current);
      clearTimeout(copiedTimer.current);
    },
    []
  );

  const onQueryChange = (value: string) => {
    setQuery(value);
    latestQuery.current = value;
    clearTimeout(searchTimer.current);

    if (!value.trim()) {
      setResults([]);
      setSearchedFor('');
      return;
    }

    searchTimer.current = setTimeout(() => {
      service.getFeatures(value, undefined, { limit: 8 }).then((features) => {
        // Drop answers to queries the user has already typed past
        if (value !== latestQuery.current) return;
        setResults(features);
        setSearchedFor(value);
      });
    }, SEARCH_DELAY_MS);
  };

  const flash = (id: string, status: CopyStatus) => {
    setCopied({ id, status });
    clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(null), COPIED_MS);
  };

  const copy = (id: string) => {
    if (!navigator.clipboard) {
      flash(id, 'failed');
      return;
    }
    navigator.clipboard.writeText(id).then(
      () => flash(id, 'copied'),
      () => flash(id, 'failed')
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
      {searchedFor && results.length === 0 && (
        <p className={styles.empty}>No matches for “{searchedFor}”.</p>
      )}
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
                {copied?.id === id ? COPY_STATUS_TEXT[copied.status] : id}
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
