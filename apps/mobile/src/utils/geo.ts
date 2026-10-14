/**
 * Geographic Calculation Utilities
 * Implements the standard Haversine formula to compute great-circle distance between two GPS coordinates in metres.
 */

export function calculateDistanceMetres(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth's mean radius in metres
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return Math.round(distance * 10) / 10; // Round to 1 decimal place
}

export function formatAccuracy(accuracyMetres: number): {
  label: string;
  isHighAccuracy: boolean;
} {
  if (accuracyMetres <= 15) {
    return { label: `±${accuracyMetres.toFixed(1)}m (High Accuracy)`, isHighAccuracy: true };
  } else if (accuracyMetres <= 35) {
    return { label: `±${accuracyMetres.toFixed(1)}m (Moderate Accuracy)`, isHighAccuracy: true };
  } else {
    return { label: `±${accuracyMetres.toFixed(1)}m (Degraded GPS Fix)`, isHighAccuracy: false };
  }
}
