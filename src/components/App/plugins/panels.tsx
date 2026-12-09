import React, { Suspense, lazy } from 'react';
import { PanelHeader, Spinner } from '@graphiql/react';
import { useAppPluginContext } from './AppPluginContext';
import styles from './plugins.module.css';

const MapView = lazy(() => import('../../MapView'));

export const ExamplesPanel = () => {
  const { exampleKeys, currentExample, exampleHref } = useAppPluginContext();
  return (
    <section className={`graphiql-side-panel-content ${styles.panel}`}>
      <PanelHeader
        title="Examples"
        subtitle="Opening an example replaces the current query."
      />
      {exampleKeys.length === 0 ? (
        <p className={styles.status}>This service has no examples.</p>
      ) : (
        <ul className={styles.list}>
          {exampleKeys.map((key) => (
            <li key={key}>
              <a
                className={styles.example}
                href={exampleHref(key)}
                title={key}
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

export const MapPanel = () => {
  const { response } = useAppPluginContext();
  return (
    <section className={`graphiql-side-panel-content ${styles.panel}`}>
      <PanelHeader
        title="Map"
        subtitle="Draws trips, service journeys, flexible areas and vehicles from the last response."
      />
      {response ? (
        <div className={styles.map}>
          <Suspense
            fallback={
              <div className={styles.loading}>
                <Spinner />
              </div>
            }
          >
            <MapView response={response} />
          </Suspense>
        </div>
      ) : (
        <p className={styles.status}>Run a query to see its results here.</p>
      )}
    </section>
  );
};
