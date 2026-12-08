// Lokasi dianggap "terputus" bila tidak ada sinyal dari HP penjual selama ini.
// HP penjual mengirim heartbeat minimal tiap 15 detik selama berbagi lokasi.
export const STALE_MS = 60 * 1000;

export function hasCoords(o) {
  return Boolean(o) && o.latitude != null && o.longitude != null;
}

export function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function formatDistance(m) {
  if (m == null || Number.isNaN(m)) return '-';
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}

export function timeAgo(ts, now = Date.now()) {
  if (!ts) return '-';
  const t = typeof ts === 'number' ? ts : Date.parse(ts);
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 5) return 'baru saja';
  if (s < 60) return `${s} detik lalu`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  return new Date(t).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatClock(ts) {
  if (!ts) return '-';
  return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/** live | stale | off | none */
export function computeLiveStatus(state, now = Date.now()) {
  if (!hasCoords(state)) return 'none';
  if (!state.is_sharing) return 'off';
  const t = Date.parse(state.location_updated_at || 0);
  return now - t > STALE_MS ? 'stale' : 'live';
}

export function findNearestStop(stops, lat, lng, maxMeters = 300) {
  let best = null;
  for (const s of stops || []) {
    if (!hasCoords(s)) continue;
    const d = haversine(lat, lng, s.latitude, s.longitude);
    if (d <= maxMeters && (!best || d < best.distance)) best = { stop: s, distance: d };
  }
  return best;
}

export function mapsLinkForStop(stop) {
  const q = hasCoords(stop) ? `${stop.latitude},${stop.longitude}` : `${stop.name}, Medan`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function directionsLink(lat, lng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
