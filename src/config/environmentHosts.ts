export type Environment = 'dev' | 'staging' | 'prod';

export const ENVIRONMENTS = [
  { id: 'prod', label: 'Prod', host: 'api.entur.io' },
  { id: 'staging', label: 'Staging', host: 'api.staging.entur.io' },
  { id: 'dev', label: 'Dev', host: 'api.dev.entur.io' },
] as const satisfies readonly {
  id: Environment;
  label: string;
  host: string;
}[];

// Where the deployed builds are served from (see firebase-hosting-merge.yml)
const DEPLOYED_BASE_PATH = '/graphql-explorer/';

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '0.0.0.0', '[::1]']);

export const isLocalhost = ({ hostname }: Pick<Location, 'hostname'>) =>
  LOCAL_HOSTNAMES.has(hostname) || hostname.endsWith('.localhost');

/** Other hosts, such as localhost and PR previews, use the dev backend. */
export const environmentOf = ({
  hostname,
}: Pick<Location, 'hostname'>): Environment =>
  ENVIRONMENTS.find((e) => e.host === hostname)?.id ?? 'dev';

/**
 * Each environment is its own deployment, so switching moves the whole app to
 * the other host and keeps the service (path) and query (search). Returns null
 * when running locally, where the environment can't be switched.
 */
export function environmentUrl(
  env: Environment,
  location: Pick<Location, 'protocol' | 'hostname' | 'pathname' | 'search'>,
  basePath: string
): string | null {
  if (isLocalhost(location)) return null;
  const { host } = ENVIRONMENTS.find((e) => e.id === env)!;
  // A PR preview is served from the root, the deployments are not
  const servicePath = location.pathname.startsWith(basePath)
    ? location.pathname.slice(basePath.length)
    : location.pathname.replace(/^\//, '');
  return `${location.protocol}//${host}${DEPLOYED_BASE_PATH}${servicePath}${location.search}`;
}
