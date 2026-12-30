import { distanceMeters, type GeoPoint } from '@buslive/shared';

/**
 * Distance (mètres) du point (lat, lng) à une polyligne (segments successifs).
 * Projection équirectangulaire locale — suffisant à l'échelle d'une ville.
 */
export function pointToPolylineMeters(points: GeoPoint[], lat: number, lng: number): number {
  if (points.length === 0) return Number.POSITIVE_INFINITY;
  if (points.length === 1) return distanceMeters(points[0], { latitude: lat, longitude: lng });

  const lat0 = (points[0].latitude * Math.PI) / 180;
  const R = 6371000;
  const toXY = (p: GeoPoint) => ({
    x: R * ((p.longitude * Math.PI) / 180) * Math.cos(lat0),
    y: R * ((p.latitude * Math.PI) / 180),
  });
  const p = toXY({ latitude: lat, longitude: lng });

  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = toXY(points[i]!);
    const b = toXY(points[i + 1]!);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t =
      len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    const cx = a.x + t * dx;
    const cy = a.y + t * dy;
    const d = Math.hypot(p.x - cx, p.y - cy);
    if (d < best) best = d;
  }
  return best;
}
