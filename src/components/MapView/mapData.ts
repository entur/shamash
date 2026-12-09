import { lineString, point } from '@turf/helpers';
import lineToPolygon from '@turf/line-to-polygon';
import { toGeoJSON } from '@mapbox/polyline';
import { colors } from '@entur/tokens';

// What the map draws from a response. Kept apart from MapView so code that
// only needs to know whether there is anything to draw doesn't load MapLibre.

function getTransportColor(mode) {
  return colors.transport.default[mode] || colors.transport.default.walk;
}

function getLegLines(responseData) {
  if (!responseData) return;

  const tripPatterns = responseData.data?.trip?.tripPatterns;

  if (!tripPatterns) {
    return [];
  }

  return tripPatterns
    .flatMap(({ legs }) => legs)
    .filter((leg) => leg?.pointsOnLink?.points)
    .map((leg) =>
      lineString(toGeoJSON(leg.pointsOnLink.points).coordinates, {
        color: getTransportColor(leg.mode),
      })
    );
}

function getFlexibleAreas(responseData) {
  if (!responseData) return;

  const tripPatterns = responseData.data?.trip?.tripPatterns;

  if (!tripPatterns) {
    return [];
  }

  const quayAreas = tripPatterns
    .flatMap(({ legs }) => legs)
    .flatMap((leg) => leg?.line?.quays || [])
    .filter((quay) => quay.flexibleArea)
    .map((quay) => lineToPolygon(lineString(quay.flexibleArea)));

  const fromPlaceAreas = tripPatterns
    .flatMap(({ legs }) => legs)
    .map((leg) => leg?.fromPlace?.flexibleArea)
    .filter(Boolean)
    .map((area) => lineToPolygon(lineString(area)));

  return [...quayAreas, ...fromPlaceAreas];
}

function getServiceJourneyLines(responseData) {
  if (!responseData) return;

  const serviceJourney = responseData.data?.serviceJourney;

  if (!serviceJourney?.pointsOnLink?.points) {
    return [];
  }

  const polyline = lineString(
    toGeoJSON(serviceJourney.pointsOnLink.points).coordinates,
    {
      color: getTransportColor(serviceJourney.transportMode),
    }
  );

  return [polyline];
}

export function getMapData(responseData) {
  if (!responseData) return;

  return {
    legLines: getLegLines(responseData),
    flexibleAreas: getFlexibleAreas(responseData),
    serviceJourney: getServiceJourneyLines(responseData),
    vehiclePositions: getVehiclePositions(responseData),
  };
}

function getVehiclePositions(responseData) {
  if (!responseData) return [];

  const vehicles = responseData.data?.vehicles;

  if (!vehicles) {
    return [];
  }

  return vehicles
    .map((vehicle, index) => ({
      vehicle,
      index,
      location: vehicle?.location || {
        longitude: vehicle?.lon,
        latitude: vehicle?.lat,
      },
    }))
    .filter(({ location }) => location?.longitude && location?.latitude)
    .map(({ vehicle, index, location }) => {
      const systemName =
        vehicle?.system?.name?.translation?.[0]?.value || 'unknown';
      const vehicleKey = `${systemName}_vehicle_${index}`;

      return point([location.longitude, location.latitude], {
        vehicleKey,
        originalIndex: index,
        systemName,
      });
    });
}

export function hasFeatures(mapData) {
  return Object.values(mapData ?? {}).some(
    (features) => Array.isArray(features) && features.length > 0
  );
}

/** Whether the map has anything to draw for this response. Never throws. */
export function hasMapData(response: unknown): boolean {
  try {
    return hasFeatures(getMapData(response));
  } catch {
    // The extractors expect well-formed responses
    return false;
  }
}
