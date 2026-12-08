import React, { Suspense, lazy } from 'react';
import { PanelHeader, Spinner } from '@graphiql/react';
import type { GraphiQLPlugin } from '@graphiql/react';
import { useAppPluginContext } from './AppPluginContext';
import { ExamplesIcon, FindIdIcon, MapIcon } from './icons';
import styles from './plugins.module.css';

const MapView = lazy(() => import('../../MapView'));
const FindIdPanel = lazy(() => import('./FindIdPanel'));

const Loading = () => (
  <div className={styles.loading}>
    <Spinner />
  </div>
);

const Examples = () => {
  const { exampleKeys, currentExample, exampleHref } = useAppPluginContext();
  return (
    <section className={`graphiql-side-panel-content ${styles.panel}`}>
      <PanelHeader
        title="Examples"
        subtitle="Opening an example replaces the current query."
      />
      {exampleKeys.length === 0 ? (
        <p className={styles.empty}>This service has no examples.</p>
      ) : (
        <ul className={styles.list}>
          {exampleKeys.map((key) => (
            <li key={key}>
              <a
                className={styles.example}
                href={exampleHref(key)}
                aria-current={key === currentExample ? 'page' : undefined}
              >
                {key}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

const MapPanel = () => {
  const { response } = useAppPluginContext();
  return (
    <section className={`graphiql-side-panel-content ${styles.panel}`}>
      <PanelHeader
        title="Map"
        subtitle="Shows trips, stops and coordinates from the last response."
      />
      {response ? (
        <div className={styles.map}>
          <Suspense fallback={<Loading />}>
            <MapView response={response} />
          </Suspense>
        </div>
      ) : (
        <p className={styles.empty}>Run a query to see its results here.</p>
      )}
    </section>
  );
};

const FindId = () => (
  <Suspense fallback={<Loading />}>
    <FindIdPanel />
  </Suspense>
);

export const EXAMPLES_PLUGIN: GraphiQLPlugin = {
  title: 'Examples',
  icon: ExamplesIcon,
  content: Examples,
};

export const MAP_PLUGIN: GraphiQLPlugin = {
  title: 'Map',
  icon: MapIcon,
  content: MapPanel,
};

export const FIND_ID_PLUGIN: GraphiQLPlugin = {
  title: 'Search for ID',
  icon: FindIdIcon,
  content: FindId,
};
