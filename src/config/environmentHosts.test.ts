import { describe, expect, test } from 'vitest';
import { environmentOf, environmentUrl, isLocalhost } from './environmentHosts';

const DEPLOYED = '/graphql-explorer/';

const at = (
  hostname: string,
  pathname = '/graphql-explorer/journey-planner-v3'
) => ({
  protocol: 'https:',
  hostname,
  pathname,
  search: '?example=tripQuery',
});

describe('environmentUrl', () => {
  test('moves to the other host and keeps the service and query', () => {
    expect(environmentUrl('prod', at('api.dev.entur.io'), DEPLOYED)).toBe(
      'https://api.entur.io/graphql-explorer/journey-planner-v3?example=tripQuery'
    );
    expect(environmentUrl('staging', at('api.entur.io'), DEPLOYED)).toBe(
      'https://api.staging.entur.io/graphql-explorer/journey-planner-v3?example=tripQuery'
    );
    expect(environmentUrl('dev', at('api.staging.entur.io'), DEPLOYED)).toBe(
      'https://api.dev.entur.io/graphql-explorer/journey-planner-v3?example=tripQuery'
    );
  });

  test('moves from a PR preview, served from the root, to the deployed path', () => {
    expect(
      environmentUrl(
        'staging',
        at('shamash--pr-695.web.app', '/journey-planner-v3'),
        '/'
      )
    ).toBe(
      'https://api.staging.entur.io/graphql-explorer/journey-planner-v3?example=tripQuery'
    );
  });

  test.each(['localhost', '127.0.0.1', '0.0.0.0', '[::1]'])(
    'does not switch when running on %s',
    (hostname) => {
      expect(environmentUrl('prod', at(hostname), '/')).toBeNull();
    }
  );
});

describe('isLocalhost', () => {
  test('recognises local hosts only', () => {
    expect(isLocalhost({ hostname: 'localhost' })).toBe(true);
    expect(isLocalhost({ hostname: 'app.localhost' })).toBe(true);
    expect(isLocalhost({ hostname: '[::1]' })).toBe(true);
    expect(isLocalhost({ hostname: 'api.dev.entur.io' })).toBe(false);
  });
});

describe('environmentOf', () => {
  test.each([
    ['api.entur.io', 'prod'],
    ['api.staging.entur.io', 'staging'],
    ['api.dev.entur.io', 'dev'],
    ['localhost', 'dev'],
    ['shamash--pr-695.web.app', 'dev'],
  ] as const)('%s uses %s', (hostname, env) => {
    expect(environmentOf({ hostname })).toBe(env);
  });
});
