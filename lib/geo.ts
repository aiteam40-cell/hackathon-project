export function haversineM(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Round to ~1.1km grid so exact positions are not exposed publicly. */
export function fuzz(n: number, places = 2): number {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}

export function etaMinutes(distanceKm: number, speedKmh = 28): number {
  return Math.max(2, Math.round((distanceKm / speedKmh) * 60));
}
