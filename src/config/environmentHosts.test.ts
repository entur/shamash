import { describe, expect, test } from 'vitest';
import { environmentUrl, isLocalhost } from './environmentHosts';

const at = (hostname: string) => ({
  protocol: 'https:',
  hostname,
  pathname: '/journey-planner-v3',
  search: '?example=tripQuery',
});

describe('environmentUrl', () => {
  test('moves to the other host and keeps the service and query', () => {
    expect(environmentUrl('prod', at('api.dev.entur.io'))).toBe(
      'https://api.entur.io/journey-planner-v3?example=tripQuery'
    );
    expect(environmentUrl('staging', at('api.entur.io'))).toBe(
      'https://api.staging.entur.io/journey-planner-v3?example=tripQuery'
    );
    expect(environmentUrl('dev', at('api.staging.entur.io'))).toBe(
      'https://api.dev.entur.io/journey-planner-v3?example=tripQuery'
    );
  });

  test('does not switch when running locally', () => {
    expect(environmentUrl('prod', at('localhost'))).toBeNull();
    expect(environmentUrl('prod', at('127.0.0.1'))).toBeNull();
  });
});

describe('isLocalhost', () => {
  test('recognises local hosts only', () => {
    expect(isLocalhost({ hostname: 'localhost' })).toBe(true);
    expect(isLocalhost({ hostname: 'app.localhost' })).toBe(true);
    expect(isLocalhost({ hostname: '0.0.0.0' })).toBe(true);
    expect(isLocalhost({ hostname: 'api.dev.entur.io' })).toBe(false);
  });
});
