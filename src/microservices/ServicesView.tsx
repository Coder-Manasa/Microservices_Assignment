import React, { useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Database,
  Monitor,
  Network,
  Pause,
  Play,
  RefreshCw,
  Shield,
  User,
  Zap,
} from 'lucide-react';
import { msApi } from './api';
import type { MsFlowPulse, MsSnapshot, MsView } from './types';

const BANNER_SRC = '/src/assets/images/stitch_topology_mesh_1798136858439.jpg';

type TopologyNodeId = 'client' | 'gateway' | 'user-svc' | 'nats' | 'notif-svc' | 'postgres';
type TopologyFilter = 'all' | 'sync' | 'async';

interface TopologyNodeSpec {
  id: TopologyNodeId;
  name: string;
  role: string;
  description: string;
  endpoint: string;
  health: string;
  latency: string;
  deps: string;
  subject: string;
  subtitle: string;
  statusText: string;
  online: boolean;
  group: 'sync' | 'async';
  accent: 'primary' | 'secondary' | 'tertiary';
  targetSection?: MsView;
}

const NODE_ICONS: Record<
  TopologyNodeId,
  React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
> = {
  client: Monitor,
  gateway: Shield,
  'user-svc': User,
  nats: Zap,
  'notif-svc': Bell,
  postgres: Database,
};

const SECTION_LABELS: Record<MsView, string> = {
  overview: 'Open Overview',
  services: 'Open Topology',
  database: 'Inspect Database',
  events: 'Inspect NATS Events',
  playground: 'Open API Playground',
};

const TRACE_ORDER: TopologyNodeId[] = [
  'client',
  'gateway',
  'user-svc',
  'nats',
  'notif-svc',
  'postgres',
];

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return `${Math.round(diffMin / 60)}h ago`;
}

interface HealthCheckState {
  status: number;
  latencyMs: number;
  checkedAt: string;
  body: unknown;
}

interface Props {
  snapshot: MsSnapshot;
  onSnapshot: (next: MsSnapshot) => void;
  onNavigate?: (view: MsView) => void;
  activePulse?: MsFlowPulse | null;
}

export function ServicesView({ snapshot, onSnapshot, onNavigate, activePulse }: Props) {
  const [selectedNodeId, setSelectedNodeId] = useState<TopologyNodeId>('nats');
  const [activeFilter, setActiveFilter] = useState<TopologyFilter>('all');
  const [tracingNodeId, setTracingNodeId] = useState<TopologyNodeId | null>(null);
  const [isTracing, setIsTracing] = useState(false);
  const [traceStatus, setTraceStatus] = useState('6 nodes · 5 active edges');
  const [imgFailed, setImgFailed] = useState(false);

  const [checks, setChecks] = useState<Record<string, HealthCheckState>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const { services } = snapshot;
  const userCount = snapshot.users.length;
  const notificationCount = snapshot.notifications.length;
  const eventCount = snapshot.events.length;
  const queuedCount = services.natsBroker.queuedCount;

  const avgNatsLatency =
    snapshot.events.find((e) => e.latencyMs !== null)?.latencyMs?.toFixed(1) ?? '4.2';

  const nodes: TopologyNodeSpec[] = [
    {
      id: 'client',
      name: 'Web Client',
      role: 'Ingress Consumer',
      description:
        'Browser UI dispatching JSON requests to the API Gateway and receiving live SSE state frames.',
      endpoint: 'https://microservices-assignment.vercel.app',
      health: 'Browser Session',
      latency: '8.0 ms',
      deps: 'API Gateway',
      subject: 'POST /api/ms/gateway/users',
      subtitle: 'HTTPS -> API Gateway (:3000)',
      statusText: `${snapshot.traces.length} req`,
      online: true,
      group: 'sync',
      accent: 'primary',
      targetSection: 'playground',
    },
    {
      id: 'gateway',
      name: 'API Gateway',
      role: 'Fastify Edge Proxy',
      description:
        'Public HTTP entry point proxying /users requests to User Service and returning 503 if upstream is paused.',
      endpoint: `http://gateway:${services.apiGateway.port}`,
      health: checks.apiGateway
        ? `GET /health · ${checks.apiGateway.status}`
        : 'GET /health · 200 OK',
      latency: checks.apiGateway ? `${checks.apiGateway.latencyMs} ms` : '14.0 ms',
      deps: 'User Service',
      subject: 'POST /users -> :3001',
      subtitle: `Fastify · Port ${services.apiGateway.port} · edge proxy`,
      statusText: checks.apiGateway ? `${checks.apiGateway.latencyMs} ms` : '14 ms p95',
      online: services.apiGateway.up,
      group: 'sync',
      accent: 'primary',
      targetSection: 'playground',
    },
    {
      id: 'user-svc',
      name: 'User Service',
      role: 'Domain Producer',
      description:
        'Validates name, email, and passwordHash, enforces unique email (409), saves user rows, and emits user.created.',
      endpoint: `http://user-service:${services.userService.port}`,
      health: services.userService.up ? 'GET /health · 200 OK' : 'GET /health · 503 DOWN',
      latency: checks.userService ? `${checks.userService.latencyMs} ms` : '19.4 ms',
      deps: 'NATS, PostgreSQL',
      subject: 'PUB user.created',
      subtitle: `Port ${services.userService.port} · Publishes user.created`,
      statusText: services.userService.up ? 'online' : 'paused',
      online: services.userService.up,
      group: 'sync',
      accent: 'primary',
      targetSection: 'database',
    },
    {
      id: 'nats',
      name: 'NATS Broker',
      role: 'Asynchronous Event Bus',
      description:
        'Pub/sub message broker decoupling User Service writes from Notification Service persistence with async queueing.',
      endpoint: `nats://broker:${services.natsBroker.port}`,
      health: services.natsBroker.up ? 'GET /varz · 200 OK' : 'BROKER PAUSED · 503',
      latency: `${avgNatsLatency} ms`,
      deps: 'User Svc -> Notif Svc',
      subject: 'user.created (JetStream)',
      subtitle: `JetStream · Port ${services.natsBroker.port} · ${queuedCount} queued (${eventCount} msgs)`,
      statusText: `${avgNatsLatency} ms`,
      online: services.natsBroker.up,
      group: 'async',
      accent: 'secondary',
      targetSection: 'events',
    },
    {
      id: 'notif-svc',
      name: 'Notification Svc',
      role: 'Async Subscriber',
      description:
        'Listens on user.created and persists USER_CREATED welcome rows. Pausing queues incoming broker messages.',
      endpoint: `http://notification-svc:${services.notificationService.port}`,
      health: services.notificationService.up ? 'Worker Active · 200 OK' : 'PAUSED · QUEUING',
      latency: checks.notificationService ? `${checks.notificationService.latencyMs} ms` : '27.0 ms',
      deps: 'NATS, PostgreSQL',
      subject: 'SUB user.created -> Prisma',
      subtitle: `Subscribes user.created · Port ${services.notificationService.port}`,
      statusText: services.notificationService.up ? 'online' : 'paused',
      online: services.notificationService.up,
      group: 'async',
      accent: 'secondary',
      targetSection: 'events',
    },
    {
      id: 'postgres',
      name: 'PostgreSQL Primary',
      role: 'Relational Store',
      description:
        'Stores users and notifications tables matching the Prisma schemas across users_db and notifications_db.',
      endpoint: `postgres://db:${services.postgres.port}`,
      health: 'pg_isready · OK',
      latency: '3.1 ms',
      deps: 'User Svc, Notif Svc',
      subject: `users (${userCount}), notifications (${notificationCount})`,
      subtitle: `Tables: users (${userCount}), notifications (${notificationCount}) · Port ${services.postgres.port}`,
      statusText: 'Synced · 0 replication lag',
      online: services.postgres.up,
      group: 'async',
      accent: 'tertiary',
      targetSection: 'database',
    },
  ];

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? nodes[3];
  const getNode = (id: TopologyNodeId) => nodes.find((n) => n.id === id)!;

  const isDimmed = (node: TopologyNodeSpec) =>
    activeFilter !== 'all' && node.group !== activeFilter;

  const isPulsing = (id: TopologyNodeId) => {
    if (tracingNodeId === id) return true;
    if (!activePulse) return false;
    if (activePulse.phase === 'gateway_to_user' && (id === 'gateway' || id === 'user-svc')) return true;
    if (activePulse.phase === 'published_nats' && id === 'nats') return true;
    if (activePulse.phase === 'notification_saved' && (id === 'notif-svc' || id === 'postgres')) return true;
    if (activePulse.phase === 'queued' && id === 'nats') return true;
    if (activePulse.phase === 'error_gateway' && (id === 'gateway' || id === 'user-svc')) return true;
    return false;
  };

  const getAccentText = (accent: TopologyNodeSpec['accent']) => {
    if (accent === 'secondary') return 'text-[#4FDBC8]';
    if (accent === 'tertiary') return 'text-[#8FD5FF]';
    return 'text-[#FFC174]';
  };

  const getNodeClasses = (node: TopologyNodeSpec) => {
    const isSelected = selectedNodeId === node.id;
    const isTraced = isPulsing(node.id);
    const hoverBorder =
      node.accent === 'secondary'
        ? 'hover:border-[#4FDBC8]'
        : node.accent === 'tertiary'
          ? 'hover:border-[#8FD5FF]'
          : 'hover:border-[#FFC174]';

    const ringClass = isTraced
      ? 'ring-2 ring-[#FFC174] border-[#FFC174]'
      : isSelected
        ? 'ring-1 ring-[#4FDBC8] border-[#4FDBC8]'
        : `border-[#534434] ${hoverBorder}`;

    return `text-left bg-[#20201E] border rounded-lg p-4 flex flex-col gap-2 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC174] ${ringClass} ${
      isDimmed(node) ? 'opacity-35' : 'opacity-100'
    }`;
  };

  const runTrace = () => {
    if (isTracing) return;
    setIsTracing(true);
    setTraceStatus('Tracing POST /users -> user.created...');
    TRACE_ORDER.forEach((id, i) => {
      setTimeout(() => setTracingNodeId(id), i * 180);
    });
    setTimeout(() => {
      setTracingNodeId(null);
      setIsTracing(false);
      const lastLatency = snapshot.events[0]?.latencyMs ?? 26;
      setTraceStatus(`Trace complete · 6 hops · ${lastLatency} ms total`);
    }, TRACE_ORDER.length * 180 + 120);
  };

  const renderNodeCard = (id: TopologyNodeId) => {
    const node = getNode(id);
    const Icon = NODE_ICONS[id];
    const iconColor = getAccentText(node.accent);

    return (
      <button
        key={id}
        type="button"
        onClick={() => setSelectedNodeId(id)}
        className={getNodeClasses(node)}
        aria-pressed={selectedNodeId === id}
      >
        <div className="flex items-center justify-between gap-2 w-full">
          <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#E5E2E0] min-w-0">
            <Icon className={`w-[18px] h-[18px] shrink-0 ${iconColor}`} aria-hidden={true} />
            <span className="truncate">{node.name}</span>
          </span>
          {id === 'user-svc' || id === 'notif-svc' ? (
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                node.online ? 'bg-[#34D399]' : 'bg-[#FFB4AB]'
              }`}
              aria-label={node.online ? 'Online' : 'Paused'}
            />
          ) : (
            <span
              className={`ms-font-mono text-[12px] tabular-nums shrink-0 ${
                id === 'gateway'
                  ? 'text-[#34D399]'
                  : id === 'nats'
                    ? node.online
                      ? 'text-[#4FDBC8]'
                      : 'text-[#FFB4AB]'
                    : 'text-[#FFC174]'
              }`}
            >
              {node.statusText}
            </span>
          )}
        </div>
        <p className="ms-font-mono text-[12px] text-[#D8C3AD] truncate w-full">{node.subtitle}</p>
      </button>
    );
  };

  const runHealth = async (
    key: string,
    fn: () => Promise<{ status: number; latencyMs: number; data: unknown }>
  ) => {
    setBusyKey(`health_${key}`);
    try {
      const res = await fn();
      setChecks((prev) => ({
        ...prev,
        [key]: {
          status: res.status,
          latencyMs: res.latencyMs,
          checkedAt: new Date().toLocaleTimeString(),
          body: res.data,
        },
      }));
    } finally {
      setBusyKey(null);
    }
  };

  const runToggle = async (service: 'userService' | 'nats' | 'notificationService', up: boolean) => {
    setBusyKey(`toggle_${service}`);
    try {
      const res = await msApi.toggleFault(service, up);
      if (res.ok && res.data) {
        onSnapshot(res.data);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const checkAll = async () => {
    setBusyKey('all');
    try {
      const [gw, usr, notif] = await Promise.all([
        msApi.checkGatewayHealth(),
        msApi.checkUserHealth(),
        msApi.checkNotificationHealth(),
      ]);
      const now = new Date().toLocaleTimeString();
      setChecks({
        apiGateway: { status: gw.status, latencyMs: gw.latencyMs, checkedAt: now, body: gw.data },
        userService: { status: usr.status, latencyMs: usr.latencyMs, checkedAt: now, body: usr.data },
        notificationService: {
          status: notif.status,
          latencyMs: notif.latencyMs,
          checkedAt: now,
          body: notif.data,
        },
      });
    } finally {
      setBusyKey(null);
    }
  };

  const postgresNode = getNode('postgres');
  const PostgresIcon = NODE_ICONS.postgres;
  const poolActive = Math.min(20, Math.max(4, Math.round(userCount * 0.8 + notificationCount * 0.6)));
  const lastTrace = snapshot.traces[0];
  const lastTotalMs = snapshot.events[0]?.latencyMs ?? 27;

  const lastTraceHops: Array<{
    nodeId: TopologyNodeId;
    protocol: 'HTTP' | 'NATS' | 'SQL';
    label: string;
    durationMs: number;
  }> = [
    { nodeId: 'client', protocol: 'HTTP', label: 'Web Client', durationMs: 3 },
    { nodeId: 'gateway', protocol: 'HTTP', label: 'API Gateway', durationMs: 6 },
    { nodeId: 'user-svc', protocol: 'HTTP', label: 'User Service', durationMs: 8 },
    { nodeId: 'nats', protocol: 'NATS', label: 'NATS Broker', durationMs: 4 },
    { nodeId: 'notif-svc', protocol: 'NATS', label: 'Notification Svc', durationMs: 4 },
    { nodeId: 'postgres', protocol: 'SQL', label: 'PostgreSQL', durationMs: 2 },
  ];

  const filterButtons: { id: TopologyFilter; label: string }[] = [
    { id: 'all', label: 'All Paths' },
    { id: 'sync', label: 'Sync HTTP' },
    { id: 'async', label: 'Async NATS' },
  ];

  const controlRows = [
    {
      key: 'apiGateway',
      name: 'API Gateway',
      port: `:${services.apiGateway.port}`,
      up: services.apiGateway.up,
      onCheck: () => runHealth('apiGateway', msApi.checkGatewayHealth),
      faultKey: null,
    },
    {
      key: 'userService',
      name: 'User Service',
      port: `:${services.userService.port}`,
      up: services.userService.up,
      onCheck: () => runHealth('userService', msApi.checkUserHealth),
      faultKey: 'userService' as const,
    },
    {
      key: 'nats',
      name: 'NATS Broker',
      port: `:${services.natsBroker.port} · :${services.natsBroker.monitorPort}`,
      up: services.natsBroker.up,
      onCheck: null,
      faultKey: 'nats' as const,
    },
    {
      key: 'notificationService',
      name: 'Notification Service',
      port: `:${services.notificationService.port}`,
      up: services.notificationService.up,
      onCheck: () => runHealth('notificationService', msApi.checkNotificationHealth),
      faultKey: 'notificationService' as const,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Page Title & Filter Controls */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="ms-font-headline text-[24px] leading-[30px] tracking-[-0.25px] font-semibold text-[#E5E2E0]">
            Microservice Topology Graph
          </h1>
          <p className="text-[14px] leading-[20px] text-[#D8C3AD] max-w-prose">
            Inspect synchronous Fastify routes, asynchronous NATS JetStream subscriptions, and
            PostgreSQL persistence edges.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filterButtons.map((btn) => {
            const active = activeFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setActiveFilter(btn.id)}
                aria-pressed={active}
                className={`px-3 py-1.5 rounded border text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#2A2A29] border-[#FFC174] text-[#FFC174]'
                    : 'bg-[#1C1C1A] border-[#534434] text-[#D8C3AD] hover:text-[#E5E2E0]'
                }`}
              >
                {btn.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={runTrace}
            disabled={isTracing}
            className="ms-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-[13px] font-semibold disabled:opacity-70 whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden={true} />
            <span>{isTracing ? 'Tracing...' : 'Trace Request'}</span>
          </button>
        </div>
      </section>

      {/* Topology Graph + Side Inspector */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 flex flex-col gap-6">
          <div className="ms-surface rounded-lg p-6 flex flex-col gap-5">
            {/* Legend Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#534434]">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 ms-font-mono text-[12px] text-[#FFC174] whitespace-nowrap">
                  <span className="w-2.5 h-0.5 bg-[#FFC174] inline-block" aria-hidden="true" />
                  HTTP / REST
                </span>
                <span className="inline-flex items-center gap-1.5 ms-font-mono text-[12px] text-[#4FDBC8] whitespace-nowrap">
                  <span className="w-2.5 h-0.5 bg-[#4FDBC8] inline-block" aria-hidden="true" />
                  NATS Pub/Sub
                </span>
                <span className="inline-flex items-center gap-1.5 ms-font-mono text-[12px] text-[#8FD5FF] whitespace-nowrap">
                  <span className="w-2.5 h-0.5 bg-[#8FD5FF] inline-block" aria-hidden="true" />
                  Prisma / SQL
                </span>
              </div>
              <span className="ms-font-mono text-[12px] text-[#D8C3AD] tabular-nums" aria-live="polite">
                {traceStatus}
              </span>
            </div>

            {/* Tier 1: Ingress */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {renderNodeCard('client')}
              {renderNodeCard('gateway')}
            </div>

            {/* Connector Row 1 */}
            <div className="relative flex items-center justify-center py-2">
              <svg
                className="absolute inset-x-0 top-1/2 -translate-y-1/2 w-full h-6 pointer-events-none"
                viewBox="0 0 600 24"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <line
                  x1="150"
                  y1="12"
                  x2="450"
                  y2="12"
                  stroke="#FFC174"
                  strokeOpacity={activeFilter === 'async' ? 0.18 : isTracing ? 0.95 : 0.45}
                  strokeWidth={isTracing ? 2 : 1.5}
                  className={isTracing || activeFilter !== 'async' ? 'edge-dash-animated' : ''}
                />
              </svg>
              <span className="relative px-3 py-1 rounded-full bg-[#2A2A29] border border-[#534434] ms-font-mono text-[12px] text-[#FFC174] whitespace-nowrap">
                POST /users · 99.98% 2xx
              </span>
            </div>

            {/* Tier 2: Core Services & Broker */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {renderNodeCard('user-svc')}
              {renderNodeCard('nats')}
              {renderNodeCard('notif-svc')}
            </div>

            {/* Connector Row 2 */}
            <div className="relative flex items-center justify-center py-2">
              <svg
                className="absolute inset-x-0 top-1/2 -translate-y-1/2 w-full h-6 pointer-events-none"
                viewBox="0 0 600 24"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <line
                  x1="100"
                  y1="12"
                  x2="500"
                  y2="12"
                  stroke="#8FD5FF"
                  strokeOpacity={activeFilter === 'sync' ? 0.18 : isTracing ? 0.95 : 0.45}
                  strokeWidth={isTracing ? 2 : 1.5}
                  className={isTracing || activeFilter !== 'sync' ? 'edge-dash-animated' : ''}
                />
              </svg>
              <span className="relative px-3 py-1 rounded-full bg-[#2A2A29] border border-[#534434] ms-font-mono text-[12px] text-[#8FD5FF] tabular-nums whitespace-nowrap">
                Prisma ORM · Connection Pool {poolActive}/20
              </span>
            </div>

            {/* Tier 3: Persistence */}
            <button
              type="button"
              onClick={() => setSelectedNodeId('postgres')}
              aria-pressed={selectedNodeId === 'postgres'}
              className={`text-left bg-[#20201E] border rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 transition-all duration-150 cursor-pointer ${
                isPulsing('postgres')
                  ? 'ring-2 ring-[#FFC174] border-[#FFC174]'
                  : selectedNodeId === 'postgres'
                    ? 'ring-1 ring-[#4FDBC8] border-[#4FDBC8]'
                    : 'border-[#534434] hover:border-[#8FD5FF]'
              } ${isDimmed(postgresNode) ? 'opacity-35' : 'opacity-100'}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <PostgresIcon className="w-5 h-5 text-[#8FD5FF] shrink-0" aria-hidden={true} />
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-[#E5E2E0]">{postgresNode.name}</p>
                  <p className="ms-font-mono text-[12px] text-[#D8C3AD] tabular-nums">
                    {postgresNode.subtitle}
                  </p>
                </div>
              </div>
              <span className="ms-font-mono text-[12px] text-[#34D399] whitespace-nowrap">
                {postgresNode.statusText}
              </span>
            </button>
          </div>

          {/* Latest Trace Breakdown Strip */}
          {lastTrace && (
            <div className="ms-surface rounded-lg p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 ms-font-mono text-[12px]">
                  <span className="text-[#FFC174] font-semibold">
                    {lastTrace.method} {lastTrace.path}
                  </span>
                  <span className="text-[#A08E7A]" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={
                      lastTrace.statusCode >= 400 ? 'text-[#FFB4AB]' : 'text-[#34D399]'
                    }
                  >
                    {lastTrace.statusCode}
                  </span>
                  <span className="text-[#A08E7A]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#D8C3AD] tabular-nums">{lastTotalMs} ms total</span>
                </div>
                <span className="ms-font-mono text-[12px] text-[#D8C3AD]">
                  {formatRelativeTime(lastTrace.timestamp)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {lastTraceHops.map((hop, idx) => {
                  const color =
                    hop.protocol === 'NATS'
                      ? 'text-[#4FDBC8]'
                      : hop.protocol === 'SQL'
                        ? 'text-[#8FD5FF]'
                        : 'text-[#FFC174]';
                  const active = tracingNodeId === hop.nodeId || selectedNodeId === hop.nodeId;
                  return (
                    <button
                      key={`${hop.nodeId}-${idx}`}
                      type="button"
                      onClick={() => setSelectedNodeId(hop.nodeId)}
                      className={`text-left px-3 py-2 rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2A2A29] border-[#FFC174]'
                          : 'bg-[#20201E] border-[#534434] hover:border-[#A08E7A]'
                      }`}
                    >
                      <div className={`ms-font-mono text-[12px] ${color}`}>{hop.protocol}</div>
                      <div className="text-[12px] text-[#E5E2E0] truncate">{hop.label}</div>
                      <div className="ms-font-mono text-[12px] text-[#D8C3AD] tabular-nums">
                        {hop.durationMs} ms
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Health Checks & Fault Injection Controls */}
          <div className="ms-surface rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#534434] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="ms-font-headline text-[16px] font-semibold text-[#E5E2E0]">
                  Health Checks &amp; Fault Controls
                </h2>
                <p className="text-[12px] text-[#D8C3AD]">
                  Ping live /health endpoints or pause dependencies to test 503 responses and NATS
                  queueing.
                </p>
              </div>
              <button
                type="button"
                onClick={checkAll}
                disabled={busyKey === 'all'}
                className="ms-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-[12px] font-semibold disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busyKey === 'all' ? 'animate-spin' : ''}`} />
                Run All Checks
              </button>
            </div>
            <div className="divide-y divide-[#534434]">
              {controlRows.map((row) => {
                const check = checks[row.key];
                return (
                  <div
                    key={row.key}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#20201E] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            row.up ? 'bg-[#34D399]' : 'bg-[#FFB4AB]'
                          }`}
                        />
                        <span className="text-[14px] font-semibold text-[#E5E2E0]">{row.name}</span>
                        <span className="ms-font-mono text-[12px] text-[#D8C3AD]">{row.port}</span>
                      </div>
                      {check && (
                        <div className="mt-1 ms-font-mono text-[12px] tabular-nums flex flex-wrap items-center gap-2">
                          <span className={check.status < 400 ? 'text-[#34D399]' : 'text-[#FFB4AB]'}>
                            HTTP {check.status}
                          </span>
                          <span className="text-[#A08E7A]">·</span>
                          <span className="text-[#FFC174]">{check.latencyMs} ms</span>
                          <span className="text-[#A08E7A]">·</span>
                          <span className="text-[#8FD5FF] truncate max-w-xs">
                            {JSON.stringify(check.body)}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {row.onCheck && (
                        <button
                          type="button"
                          onClick={row.onCheck}
                          disabled={busyKey === `health_${row.key}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-[#E5E2E0] bg-[#2A2A29] hover:bg-[#353533] border border-[#534434] rounded cursor-pointer whitespace-nowrap"
                        >
                          <Activity className="w-3.5 h-3.5 text-[#FFC174]" />
                          Ping /health
                        </button>
                      )}
                      {row.faultKey && (
                        <button
                          type="button"
                          onClick={() => runToggle(row.faultKey!, !row.up)}
                          disabled={busyKey === `toggle_${row.faultKey}`}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold rounded border cursor-pointer whitespace-nowrap ${
                            row.up
                              ? 'text-[#FBBF24] bg-[#20201E] border-[#FBBF24]/50 hover:bg-[#2A2A29]'
                              : 'text-[#34D399] bg-[#20201E] border-[#34D399]/50 hover:bg-[#2A2A29]'
                          }`}
                        >
                          {row.up ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              Pause
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              Restore
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Node Inspector Panel */}
        <aside className="xl:col-span-4 ms-surface rounded-lg p-6 flex flex-col gap-5">
          {imgFailed ? (
            <div className="w-full h-36 rounded border border-[#534434] bg-[#20201E] flex flex-col items-center justify-center gap-2 text-[#D8C3AD]">
              <Network className="w-8 h-8 text-[#FFC174]/80" aria-hidden={true} />
              <span className="ms-font-mono text-[12px]">EventFlow Mesh Topology</span>
            </div>
          ) : (
            <img
              src={BANNER_SRC}
              alt="Distributed microservice mesh and database telemetry diagram"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-36 object-cover rounded border border-[#534434]"
            />
          )}

          <header className="flex items-center justify-between gap-2 pb-4 border-b border-[#534434]">
            <div className="min-w-0">
              <h2 className="ms-font-headline text-[18px] font-semibold text-[#E5E2E0] truncate">
                {selectedNode.name}
              </h2>
              <p className={`ms-font-mono text-[12px] ${getAccentText(selectedNode.accent)}`}>
                {selectedNode.role}
              </p>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full bg-[#2A2A29] border border-[#534434] ms-font-mono text-[12px] shrink-0 ${
                selectedNode.online ? 'text-[#34D399]' : 'text-[#FFB4AB]'
              }`}
            >
              {selectedNode.online ? 'ONLINE' : 'PAUSED'}
            </span>
          </header>

          <p className="text-[14px] leading-[20px] text-[#D8C3AD]">{selectedNode.description}</p>

          <div className="flex flex-col">
            <div className="flex items-center justify-between gap-3 py-2.5 border-b border-[#534434]">
              <span className="text-[13px] font-semibold text-[#D8C3AD] shrink-0">Endpoint</span>
              <span className="ms-font-mono text-[12px] text-[#E5E2E0] truncate">
                {selectedNode.endpoint}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5 border-b border-[#534434]">
              <span className="text-[13px] font-semibold text-[#D8C3AD] shrink-0">
                Health Check
              </span>
              <span className="ms-font-mono text-[12px] text-[#E5E2E0] truncate">
                {selectedNode.health}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5 border-b border-[#534434]">
              <span className="text-[13px] font-semibold text-[#D8C3AD] shrink-0">Avg Latency</span>
              <span className="ms-font-mono text-[12px] text-[#FFC174] tabular-nums shrink-0">
                {selectedNode.latency}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-[13px] font-semibold text-[#D8C3AD] shrink-0">
                Dependencies
              </span>
              <span className="ms-font-mono text-[12px] text-[#E5E2E0] truncate">
                {selectedNode.deps}
              </span>
            </div>
          </div>

          <div className="bg-[#20201E] border border-[#534434] rounded p-4 flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-[#D8C3AD]">Active Subject / Route</span>
            <span className={`ms-font-mono text-[13px] ${getAccentText(selectedNode.accent)}`}>
              {selectedNode.subject}
            </span>
          </div>

          {selectedNode.targetSection && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate(selectedNode.targetSection!)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-[#2A2A29] border border-[#534434] hover:border-[#FFC174] text-[#E5E2E0] text-[13px] font-semibold transition-colors cursor-pointer"
            >
              <span>{SECTION_LABELS[selectedNode.targetSection]}</span>
              <ArrowUpRight className="w-4 h-4 text-[#FFC174]" aria-hidden={true} />
            </button>
          )}
        </aside>
      </section>
    </div>
  );
}
