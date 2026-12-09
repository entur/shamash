import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDownIcon,
  DropdownMenu,
  SettingsDialog,
  SettingsIcon,
  isMacOs,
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
  /** The backend the app talks to. */
  environment: Environment;
  /** On localhost the environment comes from the dev server, so it can't be switched. */
  isLocal: boolean;
  onEnvironmentChange: (env: Environment) => void;
  /** Opens the tour of where things are. */
  onShowTour: () => void;
}

/**
 * Rendered in GraphiQL's top bar `brand` slot, to the left of the endpoint URL:
 * the controls that decide where the query is sent. Tour and Settings go to
 * the far right of the bar.
 */
const EnturBrand: React.FC<EnturBrandProps> = ({
  services,
  currentServiceId,
  onServiceChange,
  environment,
  isLocal,
  onEnvironmentChange,
  onShowTour,
}) => {
  const { resolvedTheme } = useGraphiQLSettings();
  const hintId = useId();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);

  // GraphiQL opens its own copy of the dialog on Cmd/Ctrl + , and returns
  // focus to its hidden gear. Take the shortcut first, so focus comes back
  // to the button above.
  useEffect(() => {
    const openSettings = (event: KeyboardEvent) => {
      if ((isMacOs ? event.metaKey : event.ctrlKey) && event.key === ',') {
        event.preventDefault();
        event.stopImmediatePropagation();
        setSettingsOpen(true);
      }
    };
    window.addEventListener('keydown', openSettings, { capture: true });
    return () =>
      window.removeEventListener('keydown', openSettings, { capture: true });
  }, []);

  // The top bar this brand sits in, found from the logo once it mounts
  const [topBar, setTopBar] = useState<HTMLElement | null>(null);
  const logoRef = useCallback((logo: HTMLImageElement | null) => {
    setTopBar(logo?.closest<HTMLElement>('.graphiql-top-bar') ?? null);
  }, []);

  const actions = (
    <>
      <button
        type="button"
        className={`${styles.pill} ${styles.help}`}
        aria-label="Show tour"
        onClick={onShowTour}
      >
        <span className={styles.helpMark} aria-hidden="true">
          ?
        </span>
        <span>Tour</span>
      </button>

      {/* GraphiQL's own gear sits at the foot of the plugin rail, where it's
          easy to miss; custom.css hides that one. */}
      <button
        ref={settingsButtonRef}
        type="button"
        className={styles.pill}
        onClick={() => setSettingsOpen(true)}
      >
        <SettingsIcon className={styles.settingsIcon} aria-hidden="true" />
        <span>Settings</span>
      </button>
      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        showPersistHeadersSettings
        restoreFocusRef={settingsButtonRef}
      />
    </>
  );

  const serviceLabel =
    services.find((s) => s.id === currentServiceId)?.name ?? currentServiceId;
  const envLabel = ENVIRONMENTS.find((e) => e.id === environment)?.label;
  const pillLabel = isLocal ? `Local · ${envLabel}` : envLabel;

  return (
    <>
      <img
        ref={logoRef}
        alt="Entur"
        src={resolvedTheme === 'dark' ? whiteLogo : normalLogo}
        className={styles.logo}
      />
      <span className={styles.divider} aria-hidden="true" />

      <DropdownMenu>
        <DropdownMenu.Button
          className={styles.service}
          data-tour="service"
          aria-label={`Service: ${serviceLabel}`}
        >
          {serviceLabel}
          <ChevronDownIcon className={styles.chevron} aria-hidden="true" />
        </DropdownMenu.Button>
        <DropdownMenu.Content>
          {services.map((service) => (
            <DropdownMenu.Item
              key={service.id}
              role="menuitemradio"
              aria-checked={service.id === currentServiceId}
              className={styles.item}
              onSelect={() => {
                if (service.id !== currentServiceId)
                  onServiceChange(service.id);
              }}
            >
              {service.name}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenu.Button
          className={styles.env}
          data-env={environment}
          data-local={isLocal ? '' : undefined}
          aria-label={`Environment: ${pillLabel}`}
        >
          {pillLabel}
          <ChevronDownIcon className={styles.chevron} aria-hidden="true" />
        </DropdownMenu.Button>
        <DropdownMenu.Content aria-describedby={isLocal ? hintId : undefined}>
          {ENVIRONMENTS.map((env) => (
            <DropdownMenu.Item
              key={env.id}
              role="menuitemradio"
              aria-checked={env.id === environment}
              className={styles.item}
              disabled={isLocal}
              onSelect={() => {
                if (env.id !== environment) onEnvironmentChange(env.id);
              }}
            >
              <span>{env.label}</span>
              <span className={styles.host}>{env.host}</span>
            </DropdownMenu.Item>
          ))}
          {isLocal && (
            <p id={hintId} className={styles.hint}>
              Running locally against {envLabel}. Open the deployed app to
              switch environment.
            </p>
          )}
        </DropdownMenu.Content>
      </DropdownMenu>

      {/* GraphiQL's top bar has no slot after Run, so these are portalled
          to its end. Standalone (in tests) they render in place. */}
      {topBar ? createPortal(actions, topBar) : actions}
    </>
  );
};

export default EnturBrand;
