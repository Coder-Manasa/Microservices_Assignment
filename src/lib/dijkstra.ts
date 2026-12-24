export interface GraphNode {
  id: string;
  label: string;
  region: 'South India' | 'Pacific Coast';
  x: number; // SVG coordinate 0..1000
  y: number; // SVG coordinate 0..420
}

export interface GraphEdge {
  from: string;
  to: string;
  distanceKm: number;
  minutes: number;
  highway: string;
}

export interface RouteResult {
  path: string[];
  distanceKm: number;
  durationMinutes: number;
  legs: Array<{
    from: string;
    to: string;
    distanceKm: number;
    minutes: number;
    highway: string;
  }>;
}

export const ROAD_NETWORK_NODES: GraphNode[] = [
  // South India corridor (matching AutoCompanion project report routes)
  { id: 'Bengaluru', label: 'Bengaluru', region: 'South India', x: 560, y: 185 },
  { id: 'Mysuru', label: 'Mysuru', region: 'South India', x: 430, y: 255 },
  { id: 'Hassan', label: 'Hassan', region: 'South India', x: 380, y: 170 },
  { id: 'Chikmagalur', label: 'Chikmagalur', region: 'South India', x: 300, y: 130 },
  { id: 'Coorg', label: 'Coorg', region: 'South India', x: 300, y: 245 },
  { id: 'Mangaluru', label: 'Mangaluru', region: 'South India', x: 185, y: 205 },
  { id: 'Udupi', label: 'Udupi', region: 'South India', x: 165, y: 135 },
  { id: 'Gokarna', label: 'Gokarna', region: 'South India', x: 185, y: 60 },
  { id: 'Goa', label: 'Goa', region: 'South India', x: 255, y: 30 },
  { id: 'Pune', label: 'Pune', region: 'South India', x: 460, y: 38 },
  { id: 'Ooty', label: 'Ooty', region: 'South India', x: 410, y: 345 },
  { id: 'Coimbatore', label: 'Coimbatore', region: 'South India', x: 530, y: 355 },
  { id: 'Kochi', label: 'Kochi', region: 'South India', x: 330, y: 390 },
  { id: 'Chennai', label: 'Chennai', region: 'South India', x: 785, y: 210 },
  { id: 'Hyderabad', label: 'Hyderabad', region: 'South India', x: 640, y: 55 },
];

export const ROAD_NETWORK_EDGES: GraphEdge[] = [
  { from: 'Bengaluru', to: 'Mysuru', distanceKm: 145, minutes: 150, highway: 'NH 275' },
  { from: 'Bengaluru', to: 'Hassan', distanceKm: 185, minutes: 195, highway: 'NH 75' },
  { from: 'Bengaluru', to: 'Chennai', distanceKm: 345, minutes: 360, highway: 'NH 48' },
  { from: 'Bengaluru', to: 'Hyderabad', distanceKm: 575, minutes: 540, highway: 'NH 44' },
  { from: 'Bengaluru', to: 'Coimbatore', distanceKm: 365, minutes: 390, highway: 'NH 44' },
  { from: 'Mysuru', to: 'Hassan', distanceKm: 118, minutes: 140, highway: 'SH 57' },
  { from: 'Mysuru', to: 'Coorg', distanceKm: 120, minutes: 155, highway: 'NH 275' },
  { from: 'Mysuru', to: 'Ooty', distanceKm: 125, minutes: 195, highway: 'NH 766' },
  { from: 'Hassan', to: 'Chikmagalur', distanceKm: 60, minutes: 75, highway: 'NH 173' },
  { from: 'Hassan', to: 'Mangaluru', distanceKm: 170, minutes: 240, highway: 'NH 75' },
  { from: 'Chikmagalur', to: 'Udupi', distanceKm: 165, minutes: 245, highway: 'SH 65' },
  { from: 'Coorg', to: 'Mangaluru', distanceKm: 140, minutes: 195, highway: 'NH 275' },
  { from: 'Mangaluru', to: 'Udupi', distanceKm: 58, minutes: 70, highway: 'NH 66' },
  { from: 'Udupi', to: 'Gokarna', distanceKm: 175, minutes: 225, highway: 'NH 66' },
  { from: 'Gokarna', to: 'Goa', distanceKm: 145, minutes: 205, highway: 'NH 66' },
  { from: 'Goa', to: 'Pune', distanceKm: 450, minutes: 525, highway: 'NH 48' },
  { from: 'Pune', to: 'Hyderabad', distanceKm: 560, minutes: 550, highway: 'NH 65' },
  { from: 'Ooty', to: 'Coimbatore', distanceKm: 88, minutes: 150, highway: 'NH 181' },
  { from: 'Ooty', to: 'Kochi', distanceKm: 280, minutes: 420, highway: 'NH 544' },
  { from: 'Coimbatore', to: 'Kochi', distanceKm: 190, minutes: 270, highway: 'NH 544' },
  { from: 'Coimbatore', to: 'Chennai', distanceKm: 505, minutes: 520, highway: 'NH 544' },
  { from: 'Mangaluru', to: 'Kochi', distanceKm: 425, minutes: 560, highway: 'NH 66' },
];

export function formatDuration(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Dijkstra's Shortest Path Algorithm (as specified in AutoCompanion Report §6.2.1).
 * Finds the minimum-distance route between origin and destination nodes.
 */
export function findShortestPathDijkstra(origin: string, destination: string): RouteResult | null {
  if (!origin || !destination) return null;
  if (origin === destination) {
    return { path: [origin], distanceKm: 0, durationMinutes: 0, legs: [] };
  }

  const adjacency = new Map<string, Array<{ to: string; distanceKm: number; minutes: number; highway: string }>>();
  for (const node of ROAD_NETWORK_NODES) {
    adjacency.set(node.id, []);
  }
  for (const edge of ROAD_NETWORK_EDGES) {
    adjacency.get(edge.from)?.push({
      to: edge.to,
      distanceKm: edge.distanceKm,
      minutes: edge.minutes,
      highway: edge.highway,
    });
    adjacency.get(edge.to)?.push({
      to: edge.from,
      distanceKm: edge.distanceKm,
      minutes: edge.minutes,
      highway: edge.highway,
    });
  }

  const distances = new Map<string, number>();
  const previous = new Map<string, { node: string; distanceKm: number; minutes: number; highway: string } | null>();
  const unvisited = new Set<string>();

  for (const node of ROAD_NETWORK_NODES) {
    distances.set(node.id, Infinity);
    previous.set(node.id, null);
    unvisited.add(node.id);
  }
  if (!distances.has(origin) || !distances.has(destination)) return null;
  distances.set(origin, 0);

  while (unvisited.size > 0) {
    let current: string | null = null;
    let smallest = Infinity;
    for (const candidate of unvisited) {
      const dist = distances.get(candidate) ?? Infinity;
      if (dist < smallest) {
        smallest = dist;
        current = candidate;
      }
    }

    if (!current || smallest === Infinity) break;
    if (current === destination) break;
    unvisited.delete(current);

    for (const neighbor of adjacency.get(current) ?? []) {
      if (!unvisited.has(neighbor.to)) continue;
      const alt = smallest + neighbor.distanceKm;
      if (alt < (distances.get(neighbor.to) ?? Infinity)) {
        distances.set(neighbor.to, alt);
        previous.set(neighbor.to, {
          node: current,
          distanceKm: neighbor.distanceKm,
          minutes: neighbor.minutes,
          highway: neighbor.highway,
        });
      }
    }
  }

  const totalDist = distances.get(destination) ?? Infinity;
  if (totalDist === Infinity) return null;

  const path: string[] = [];
  const legs: RouteResult['legs'] = [];
  let cursor: string | null = destination;

  while (cursor) {
    path.unshift(cursor);
    const prev = previous.get(cursor);
    if (prev) {
      legs.unshift({
        from: prev.node,
        to: cursor,
        distanceKm: prev.distanceKm,
        minutes: prev.minutes,
        highway: prev.highway,
      });
      cursor = prev.node;
    } else {
      cursor = null;
    }
  }

  const durationMinutes = legs.reduce((sum, l) => sum + l.minutes, 0);
  return { path, distanceKm: totalDist, durationMinutes, legs };
}
