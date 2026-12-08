export type Environment = 'dev' | 'staging' | 'prod';

export const ENVIRONMENTS: { id: Environment; label: string; host: string }[] =
  [
    { id: 'prod', label: 'Prod', host: 'api.entur.io' },
    { id: 'staging', label: 'Staging', host: 'api.staging.entur.io' },
    { id: 'dev', label: 'Dev', host: 'api.dev.entur.io' },
  ];

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '0.0.0.0', '[::1]']);

export const isLocalhost = ({ hostname }: Pick<Location, 'hostname'>) =>
  LOCAL_HOSTNAMES.has(hostname) || hostname.endsWith('.localhost');

/**
 * Each environment is its own deployment, so switching moves the whole app to
 * the other host and keeps the service (path) and query (search). Returns null
 * when running locally, where the environment can't be switched.
 */
export function environmentUrl(
  env: Environment,
  location: Pick<Location, 'protocol' | 'hostname' | 'pathname' | 'search'>
): string | null {
  const host = ENVIRONMENTS.find((e) => e.id === env)?.host;
  if (!host || isLocalhost(location)) return null;
  return `${location.protocol}//${host}${location.pathname}${location.search}`;
}
