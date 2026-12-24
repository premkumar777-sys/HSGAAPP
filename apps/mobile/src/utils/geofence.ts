import { GeofencePlace, GeofenceValidationResult, LocationEvidence } from '@/services/types';
import { calculateDistanceMetres } from '@/utils/geo';

/**
 * How a location compares with the place, shown on screen before sending.
 * Only a hint: the server works it out again and decides.
 * `record` is what is being sent, in words: "check-in" or "camp roll".
 */
export function previewGeofence(
  evidence: LocationEvidence,
  place: GeofencePlace,
  record: string,
): GeofenceValidationResult {
  const accuracy = {
    accuracyAcceptable: evidence.accuracy <= 50,
    accuracyMetres: evidence.accuracy,
    fixTimestamp: new Date(evidence.timestamp).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
  const placeInfo = { geofenceRadiusMetres: place.radiusMetres, geofenceLocationName: place.name };
  if (place.latitude === null || place.longitude === null) {
    return {
      ...accuracy,
      ...placeInfo,
      isWithinGeofence: false,
      calculatedDistanceMetres: 0,
      statusMessage: `The location of ${place.name} has not been approved yet, so it cannot be checked. Your location is still recorded with the ${record}.`,
    };
  }
  const distance = calculateDistanceMetres(evidence.latitude, evidence.longitude, place.latitude, place.longitude);
  const inside = distance <= place.radiusMetres;
  const away = `About ${Math.round(distance)} m from ${place.name}`;
  let statusMessage = inside
    ? `${away}: inside the ${place.radiusMetres} m area.`
    : place.mode === 'block'
      ? `${away}, outside the ${place.radiusMetres} m area. HSGA policy will not accept this ${record} from here.`
      : `${away}, outside the ${place.radiusMetres} m area. You can still send it; it will be marked to be looked at.`;
  if (!accuracy.accuracyAcceptable) {
    statusMessage += ` GPS accuracy is low (±${Math.round(evidence.accuracy)} m); moving to an open area may help.`;
  }
  return { ...accuracy, ...placeInfo, isWithinGeofence: inside, calculatedDistanceMetres: distance, statusMessage };
}
