import { useMemo, useState } from 'react';
import {
  Download,
  Map as MapIcon,
  Navigation,
  Save,
  Search,
  Trash2,
  Loader2,
  WifiOff,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import type { SavedMap, Trip } from '../types';
import {
  findShortestPathDijkstra,
  formatDuration,
  ROAD_NETWORK_EDGES,
  ROAD_NETWORK_NODES,
} from '../lib/dijkstra';
import { createSavedMapRecord, removeSavedMapRecord } from '../lib/db';
import { downloadOfflineMapFile } from '../lib/offlineCache';
import { HighwayScannerGraphic } from './CockpitGraphics';

interface DownloadedMapsViewProps {
  uid: string;
  trips: Trip[];
  savedMaps: SavedMap[];
  onError: (msg: string) => void;
}

export function DownloadedMapsView({
  uid,
  trips,
  savedMaps,
  onError,
}: DownloadedMapsViewProps) {
  const [origin, setOrigin] = useState('Mysuru');
  const [destination, setDestination] = useState('Gokarna');
  const [routeSearch, setRouteSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [selectedMap, setSelectedMap] = useState<SavedMap | null>(null);

  const computedRoute = useMemo(
    () => findShortestPathDijkstra(origin, destination),
    [origin, destination]
  );

  const activeEdgeSet = useMemo(() => {
    const set = new Set<string>();
    if (!computedRoute) return set;
    for (const leg of computedRoute.legs) {
      set.add(`${leg.from}::${leg.to}`);
      set.add(`${leg.to}::${leg.from}`);
    }
    return set;
  }, [computedRoute]);

  const activeNodeSet = useMemo(
    () => new Set(computedRoute?.path ?? []),
    [computedRoute]
  );

  const filteredMaps = useMemo(() => {
    const q = routeSearch.trim().toLowerCase();
    if (!q) return savedMaps;
    return savedMaps.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.origin.toLowerCase().includes(q) ||
        m.destination.toLowerCase().includes(q) ||
        m.waypoints.some((w) => w.toLowerCase().includes(q))
    );
  }, [savedMaps, routeSearch]);

  const showNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleSaveComputedRoute = async () => {
    if (!computedRoute || computedRoute.path.length < 2) return;
    setSaving(true);
    try {
      const notes = computedRoute.legs
        .map(
          (l, i) =>
            `${i + 1}. ${l.from} to ${l.to} via ${l.highway} (${l.distanceKm} km, ~${formatDuration(
              l.minutes
            )})`
        )
        .join('\n');

      await createSavedMapRecord(uid, {
        title: `${origin} to ${destination} (Optimal Route)`,
        origin,
        destination,
        distanceText: `${computedRoute.distanceKm} km`,
        durationText: formatDuration(computedRoute.durationMinutes),
        waypoints: computedRoute.path,
        routeNotes: notes,
        sourceTripId: '',
      });
      showNotice('Route saved and cached for offline viewing.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save offline map.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTripOffline = async (trip: Trip) => {
    setSaving(true);
    try {
      const waypoints = Array.from(
        new Set([
          trip.origin,
          ...trip.itineraryDays.flatMap((d) => d.stops.map((s) => s.name)),
          trip.destination,
        ])
      ).slice(0, 20);

      const routeNotes = [
        trip.summary,
        ...trip.safetyTips.map((t) => `• ${t}`),
      ]
        .filter(Boolean)
        .join('\n')
        .slice(0, 1500);

      await createSavedMapRecord(uid, {
        title: trip.title,
        origin: trip.origin,
        destination: trip.destination,
        distanceText: trip.totalDistance || '—',
        durationText: trip.estimatedDuration || '—',
        waypoints,
        routeNotes,
        sourceTripId: trip.id,
      });
      showNotice(`"${trip.title}" downloaded for offline access.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save trip map.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await removeSavedMapRecord(id);
      if (selectedMap?.id === id) setSelectedMap(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete offline map.');
    }
  };

  const nodeMap = useMemo(
    () => new Map(ROAD_NETWORK_NODES.map((n) => [n.id, n])),
    []
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-grad-cyan cockpit-shimmer border border-[#6CD3F7]/25 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 card-3d">
        <div className="flex items-center gap-4 min-w-0">
          <HighwayScannerGraphic className="w-24 h-16 shrink-0 hidden sm:block" />
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#E6FFF4]">
              Downloaded Maps & Route Optimizer
            </h2>
            <p className="text-sm text-[#E2F6FF]/85 mt-0.5">
              Compute the shortest route with Dijkstra&apos;s algorithm and cache route packs for offline navigation.
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#003825] bg-mint-btn rounded-full px-4 py-2 shrink-0">
          <WifiOff className="w-3.5 h-3.5" />
          <span className="font-mono tabular-nums">{savedMaps.length} offline packs</span>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 text-xs font-semibold text-[#003825] bg-mint-btn rounded-xl px-4 py-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Shortest Path Visualizer */}
      <section className="bg-cyber-card border border-[#185142] rounded-2xl p-6 space-y-5 card-3d">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-lg">
            <div>
              <label htmlFor="mapOrigin" className="block text-xs font-medium text-[#C1FAE6] mb-1">
                Origin city
              </label>
              <select
                id="mapOrigin"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full px-3.5 py-2 text-sm cockpit-input rounded-lg"
              >
                {ROAD_NETWORK_NODES.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mapDest" className="block text-xs font-medium text-[#C1FAE6] mb-1">
                Destination city
              </label>
              <select
                id="mapDest"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full px-3.5 py-2 text-sm cockpit-input rounded-lg"
              >
                {ROAD_NETWORK_NODES.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={saving || !computedRoute || computedRoute.path.length < 2}
            onClick={handleSaveComputedRoute}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-mint-btn rounded-full disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save Route Offline</span>
          </button>
        </div>

        {/* Obsidian Cockpit SVG Highway Graph */}
        <div className="bg-[#050f12] border border-[#185142] rounded-2xl p-4 overflow-x-auto">
          <svg
            viewBox="0 0 900 425"
            className="w-full min-w-[600px] h-auto select-none"
            role="img"
            aria-label="Interactive highway network showing Dijkstra shortest path"
          >
            {/* Subtle cockpit grid lines */}
            <g stroke="#185142" strokeWidth="0.6" strokeDasharray="4 6" opacity="0.45">
              {[85, 170, 255, 340].map((y) => (
                <line key={`h-${y}`} x1="0" y1={y} x2="900" y2={y} />
              ))}
              {[180, 360, 540, 720].map((x) => (
                <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="425" />
              ))}
            </g>

            {/* Edges */}
            {ROAD_NETWORK_EDGES.map((edge) => {
              const a = nodeMap.get(edge.from);
              const b = nodeMap.get(edge.to);
              if (!a || !b) return null;
              const isActive = activeEdgeSet.has(`${edge.from}::${edge.to}`);
              return (
                <g key={`${edge.from}-${edge.to}-${isActive ? `${origin}-${destination}` : 'idle'}`}>
                  {isActive && (
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="#00FEB4"
                      strokeWidth={10}
                      strokeLinecap="round"
                      opacity={0.22}
                    />
                  )}
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={isActive ? '#00FEB4' : '#185142'}
                    strokeWidth={isActive ? 3.5 : 1.5}
                    strokeLinecap="round"
                    className={isActive ? 'animate-route-flow' : undefined}
                  />
                  {isActive && (
                    <circle r="3.5" fill="#E6FFF4">
                      <animateMotion
                        dur="2.8s"
                        repeatCount="indefinite"
                        path={`M ${a.x} ${a.y} L ${b.x} ${b.y}`}
                      />
                    </circle>
                  )}
                  {isActive && (
                    <text
                      x={(a.x + b.x) / 2}
                      y={(a.y + b.y) / 2 - 8}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                      fill="#6CD3F7"
                      fontWeight="600"
                    >
                      {edge.distanceKm} km
                    </text>
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {ROAD_NETWORK_NODES.map((node) => {
              const isStart = node.id === origin;
              const isEnd = node.id === destination;
              const onPath = activeNodeSet.has(node.id);
              return (
                <g
                  key={node.id}
                  onClick={() => {
                    if (origin !== node.id && destination !== node.id) {
                      setDestination(node.id);
                    }
                  }}
                  className="cursor-pointer"
                >
                  {(isStart || isEnd) && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={14}
                      fill="none"
                      stroke={isStart ? '#00FEB4' : '#FF8890'}
                      strokeWidth={1.6}
                      className="animate-ripple-expand"
                    />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isStart || isEnd ? 8.5 : onPath ? 6.5 : 4.5}
                    fill={
                      isStart
                        ? '#00FEB4'
                        : isEnd
                        ? '#FF8890'
                        : onPath
                        ? '#6CD3F7'
                        : '#001E17'
                    }
                    stroke={isStart ? '#00110C' : isEnd ? '#00110C' : onPath ? '#00110C' : '#2e6f5c'}
                    strokeWidth={2.5}
                  />
                  <text
                    x={node.x}
                    y={node.y + 19}
                    textAnchor="middle"
                    fontSize="11"
                    fontFamily="DM Sans, sans-serif"
                    fontWeight={onPath || isStart || isEnd ? '700' : '500'}
                    fill={onPath || isStart || isEnd ? '#E6FFF4' : '#7FB6A4'}
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Route Summary */}
        {computedRoute && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start border-t border-[#185142] pt-4">
            <div className="md:col-span-4 space-y-2">
              <p className="text-xs font-medium text-[#7FB6A4]">Shortest path (Dijkstra)</p>
              <p className="font-display text-sm font-semibold text-[#E6FFF4]">
                {computedRoute.path.join(' → ')}
              </p>
              <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#00FEB4] pt-1">
                <span>{computedRoute.distanceKm} km</span>
                <span aria-hidden="true" className="text-[#185142]">·</span>
                <span>~{formatDuration(computedRoute.durationMinutes)}</span>
                <span aria-hidden="true" className="text-[#185142]">·</span>
                <span>{computedRoute.legs.length} legs</span>
              </div>
            </div>
            <div className="md:col-span-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#9bd1be]">
              {computedRoute.legs.map((leg, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <Navigation className="w-3 h-3 text-[#6CD3F7] shrink-0" />
                  <span>
                    <strong className="font-semibold text-[#E6FFF4]">
                      {leg.from} → {leg.to}
                    </strong>{' '}
                    ({leg.highway} · {leg.distanceKm} km)
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Quick Download From Saved Trips */}
      {trips.length > 0 && (
        <section className="bg-cyber-card border border-[#185142] rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-[#E6FFF4]">
            Download from Saved Trips
          </h3>
          <div className="flex flex-wrap gap-2.5">
            {trips.slice(0, 6).map((trip) => {
              const alreadySaved = savedMaps.some((m) => m.sourceTripId === trip.id);
              return (
                <button
                  key={trip.id}
                  type="button"
                  disabled={saving || alreadySaved}
                  onClick={() => handleSaveTripOffline(trip)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#00251C] text-[#C1FAE6] border border-[#185142] rounded-full hover:border-[#00FEB4] hover:text-[#E6FFF4] disabled:opacity-60 transition-colors"
                >
                  {alreadySaved ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#00FEB4]" />
                  ) : (
                    <Plus className="w-3.5 h-3.5 text-[#6CD3F7]" />
                  )}
                  <span>{trip.title}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Offline Saved Maps Library */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display text-lg font-semibold text-[#E6FFF4]">
            Offline Route Library
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#7FB6A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={routeSearch}
              onChange={(e) => setRouteSearch(e.target.value)}
              placeholder="Search offline maps..."
              className="w-full pl-9 pr-3.5 py-2 text-sm cockpit-input rounded-full"
            />
          </div>
        </div>

        {savedMaps.length === 0 ? (
          <div className="bg-cyber-card border border-[#185142] rounded-2xl p-10 text-center space-y-2">
            <MapIcon className="w-7 h-7 mx-auto text-[#00E29F]" strokeWidth={1.6} />
            <p className="text-sm font-semibold text-[#E6FFF4]">No downloaded maps yet</p>
            <p className="text-xs text-[#7FB6A4]">
              Select a route above and click &ldquo;Save Route Offline&rdquo; to cache it in your browser and cloud vault.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredMaps.map((m) => (
              <div
                key={m.id}
                className="bg-cyber-card border border-[#185142] rounded-2xl p-5 flex flex-col justify-between gap-4 card-3d"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedMap(selectedMap?.id === m.id ? null : m)}
                      className="text-left font-display text-base font-semibold text-[#E6FFF4] hover:text-[#00FEB4] transition-colors"
                    >
                      {m.title}
                    </button>
                    <span className="text-xs font-semibold text-[#00FEB4] shrink-0 whitespace-nowrap">
                      Offline ready
                    </span>
                  </div>
                  <p className="text-xs text-[#7FB6A4] font-mono tabular-nums">
                    {m.origin} → {m.destination} · {m.distanceText} · {m.durationText}
                  </p>
                </div>

                {selectedMap?.id === m.id ? (
                  <div className="space-y-2 border-t border-[#185142] pt-3 text-xs text-[#C1FAE6]">
                    <p className="font-semibold text-[#E6FFF4]">Waypoints:</p>
                    <p className="leading-relaxed">{m.waypoints.join(' → ')}</p>
                    {m.routeNotes && (
                      <p className="whitespace-pre-line text-[#9bd1be] pt-1 leading-relaxed">
                        {m.routeNotes}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#9bd1be] line-clamp-1">
                    Stops: {m.waypoints.join(' · ')}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 border-t border-[#185142] pt-3">
                  <button
                    type="button"
                    onClick={() => downloadOfflineMapFile(m)}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-cyan-btn rounded-full whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Offline File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(m.id)}
                    aria-label={`Delete ${m.title}`}
                    className="p-1.5 text-[#FF8890] hover:text-white rounded-lg hover:bg-[#B90035] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
