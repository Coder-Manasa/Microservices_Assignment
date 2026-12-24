import type { SavedMap } from '../types';

const MAPS_CACHE_KEY = 'autocompanion_offline_maps_v1';
const DISMISSED_ALERTS_KEY = 'autocompanion_dismissed_alerts_v1';

export function saveOfflineMapCache(maps: SavedMap[]): void {
  try {
    const compact = maps.map((m) => ({
      id: m.id,
      title: m.title,
      origin: m.origin,
      destination: m.destination,
      distanceText: m.distanceText,
      durationText: m.durationText,
      waypoints: m.waypoints,
      routeNotes: m.routeNotes,
      sourceTripId: m.sourceTripId,
      cachedAt: new Date().toISOString(),
    }));
    localStorage.setItem(MAPS_CACHE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage quota errors
  }
}

export function loadOfflineMapCache(): Array<SavedMap & { cachedAt?: string }> {
  try {
    const raw = localStorage.getItem(MAPS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadDismissedAlerts(): Set<string> {
  try {
    const raw = localStorage.getItem(DISMISSED_ALERTS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function saveDismissedAlerts(ids: Set<string>): void {
  try {
    localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(Array.from(ids).slice(0, 200)));
  } catch {
    // ignore storage errors
  }
}

export function downloadOfflineMapFile(map: SavedMap): void {
  const waypointsList = (map.waypoints || [])
    .map((wp, idx) => `<li><strong>Stop ${idx + 1}:</strong> ${escapeHtml(wp)}</li>`)
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(map.title)} — AutoCompanion Offline Map</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 720px; margin: 2rem auto; padding: 0 1rem; color: #0f172a; line-height: 1.5; }
  h1 { font-size: 1.5rem; margin-bottom: 0.25rem; }
  .meta { color: #475569; font-size: 0.9rem; margin-bottom: 1.5rem; }
  .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 1.25rem; margin-bottom: 1rem; }
  ol, ul { padding-left: 1.25rem; }
  li { margin-bottom: 0.35rem; }
</style>
</head>
<body>
  <h1>${escapeHtml(map.title)}</h1>
  <p class="meta">${escapeHtml(map.origin)} → ${escapeHtml(map.destination)} · ${escapeHtml(map.distanceText || '—')} · ${escapeHtml(map.durationText || '—')}</p>
  <div class="card">
    <h2>Waypoints & Route Order</h2>
    <ol>${waypointsList || '<li>Direct route</li>'}</ol>
  </div>
  <div class="card">
    <h2>Offline Route Notes</h2>
    <p>${escapeHtml(map.routeNotes || 'No extra notes saved.').replace(/\n/g, '<br/>')}</p>
  </div>
  <p class="meta">Saved for offline viewing via AutoCompanion.</p>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${map.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-offline-map.html`;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
