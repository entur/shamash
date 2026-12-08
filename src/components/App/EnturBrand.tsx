import React from 'react';
import {
  ChevronDownIcon,
  DropdownMenu,
  useGraphiQLSettings,
} from '@graphiql/react';
import whiteLogo from '../../static/images/entur-white.png';
import normalLogo from '../../static/images/entur.png';
import { ENVIRONMENTS, type Environment } from '../../config/environmentHosts';
import styles from './EnturBrand.module.css';

interface ServiceOption {
  id: string;
  name: string;
}

interface EnturBrandProps {
  services: ServiceOption[];
  currentServiceId: string;
  onServiceChange: (id: string) => void;
  environment: Environment;
  /** On localhost the environment comes from the dev server, so it can't be switched. */
  isLocal: boolean;
  onEnvironmentChange: (env: Environment) => void;
}

/**
 * Rendered in GraphiQL's top bar `brand` slot, to the left of the endpoint URL:
 * the controls that decide where the query is sent.
 */
const EnturBrand: React.FC<EnturBrandProps> = ({
  services,
  currentServiceId,
  onServiceChange,
  environment,
  isLocal,
  onEnvironmentChange,
}) => {
  const { resolvedTheme } = useGraphiQLSettings();
  const currentService = services.find((s) => s.id === currentServiceId);
  const currentEnv = ENVIRONMENTS.find((e) => e.id === environment);
  const envLabel = isLocal ? 'Local' : currentEnv?.label;

  return (
    <>
      <img
        alt="Entur"
        src={resolvedTheme === 'dark' ? whiteLogo : normalLogo}
        className={styles.logo}
      />
      <span className="graphiql-top-bar-divider" aria-hidden="true" />

      <DropdownMenu>
        <DropdownMenu.Button
          className={styles.service}
          aria-label={`Service: ${currentService?.name ?? currentServiceId}`}
        >
          {currentService?.name ?? currentServiceId}
          <ChevronDownIcon className={styles.chevron} aria-hidden="true" />
        </DropdownMenu.Button>
        <DropdownMenu.Content>
          {services.map((service) => (
            <DropdownMenu.Item
              key={service.id}
              className={styles.item}
              data-current={service.id === currentServiceId || undefined}
              onSelect={() => onServiceChange(service.id)}
            >
              {service.name}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenu.Button
          className={styles.env}
          data-env={isLocal ? 'local' : environment}
          aria-label={`Environment: ${envLabel}`}
        >
          {envLabel}
          <ChevronDownIcon className={styles.chevron} aria-hidden="true" />
        </DropdownMenu.Button>
        <DropdownMenu.Content>
          {ENVIRONMENTS.map((env) => (
            <DropdownMenu.Item
              key={env.id}
              className={styles.item}
              data-current={(!isLocal && env.id === environment) || undefined}
              disabled={isLocal}
              onSelect={() => onEnvironmentChange(env.id)}
            >
              <span>{env.label}</span>
              <span className={styles.host}>{env.host}</span>
            </DropdownMenu.Item>
          ))}
          {isLocal && (
            <p className={styles.hint}>
              Running locally. Open the deployed app to switch environment.
            </p>
          )}
        </DropdownMenu.Content>
      </DropdownMenu>
    </>
  );
};

export default EnturBrand;
