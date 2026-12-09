import { describe, expect, test } from 'vitest';
import { hasMapData } from './mapData';

const trip = {
  data: {
    trip: {
      tripPatterns: [
        {
          legs: [
            { mode: 'bus', pointsOnLink: { points: '_p~iF~ps|U_ulLnnqC' } },
          ],
        },
      ],
    },
  },
};

describe('hasMapData', () => {
  test('is true for a trip with a leg the map can draw', () => {
    expect(hasMapData(trip)).toBe(true);
  });

  test('is true for vehicles with coordinates', () => {
    expect(hasMapData({ data: { vehicles: [{ lat: 59.9, lon: 10.7 }] } })).toBe(
      true
    );
  });

  test.each([
    ['nothing', undefined],
    ['errors only', { errors: [{ message: 'x' }] }],
    ['null data', { data: null }],
    ['data without coordinates', { data: { lines: [{ id: 'RUT:Line:1' }] } }],
    ['incremental payloads', [{ data: {} }]],
    ['a trip with malformed legs', { data: { trip: { tripPatterns: [{}] } } }],
  ])('is false for %s', (_, response) => {
    expect(hasMapData(response)).toBe(false);
  });
});
