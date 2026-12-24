import { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Database,
  LayoutGrid,
  Menu,
  Monitor,
  Network,
  Play,
  Plus,
  RotateCcw,
  Shield,
  Terminal,
  User,
  X,
  Zap,
} from 'lucide-react';
import { DatabaseView } from './DatabaseView';
import { EventsView } from './EventsView';
import { PlaygroundView } from './PlaygroundView';
import { ServicesView } from './ServicesView';
import { API_BASE_URL, apiUrl } from '../lib/api';
import { msApi } from './api';
import type { MsFlowPulse, MsSnapshot, MsView } from './types';

const TOPOLOGY_IMAGE = '/src/assets/images/stitch_topology_mesh_1798136858439.jpg';

type TopoNodeId = 'client' | 'gateway' | 'user-svc' | 'nats' | 'notif-svc' | 'postgres';
type TopoFilter = 'all' | 'sync' | 'async';

const NAV_ITEMS: Array<{ id: MsView; label: string; icon: typeof LayoutGrid }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'services', label: 'Services', icon: Activity },
  { id: 'database', label: 'Database', icon: Database },
  { id: 'events', label: 'NATS Events', icon: Zap },
  { id: 'playground', label: 'API Playground', icon: Terminal },
];

const VIEW_LABELS: Record<MsView, string> = {
  overview: 'Topology Graph',
  services: 'Services & Health',
  database: 'Database Explorer',
  events: 'NATS Event Stream',
  playground: 'API Playground',
};

const TRACE_ORDER: TopoNodeId[] = [
  'client',
  'gateway',
  'user-svc',
  'nats',
  'notif-svc',
  'postgres',
];

export function MicroservicesApp() {
  const [view, setView] = useState<MsView>('overview');
  const [snapshot, setSnapshot] = useState<MsSnapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [activePulse, setActivePulse] = useState<MsFlowPulse | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Topology Graph state (matches Stitch interaction)
  const [selectedNode, setSelectedNode] = useState<TopoNodeId>('nats');
  const [topoFilter, setTopoFilter] = useState<TopoFilter>('all');
  const [tracingNode, setTracingNode] = useState<TopoNodeId | null>(null);
  const [traceStatus, setTraceStatus] = useState<string>('6 nodes · 5 active edges');
  const [isTracing, setIsTracing] = useState(false);

  // Create user form / modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [passwordHash, setPasswordHash] = useState('test-hash');
  const [submitting, setSubmitting] = useState(false);
  const [createResult, setCreateResult] = useState<{
    status: number;
    ok: boolean;
    message: string;
  } | null>(null);

  const loadSnapshot = async (showSpinner = false) => {
    if (showSpinner) setRetrying(true);
    try {
      const res = await msApi.getState();
      if (res.ok && res.data && res.isJson) {
        setSnapshot(res.data);
        setLoadError(null);
      } else if (!res.isJson) {
        setLoadError(
          API_BASE_URL
            ? `Backend at ${API_BASE_URL} returned a non-JSON response (HTTP ${res.status}). Render may still be deploying or waking up—wait a few seconds and retry.`
            : 'API endpoint returned HTML instead of JSON. If deployed on Vercel, set VITE_API_BASE_URL to your Render backend URL and redeploy.'
        );
      } else {
        setLoadError(`Could not load microservices state (HTTP ${res.status}).`);
      }
    } catch {
      setLoadError(
        API_BASE_URL
          ? `Could not reach backend at ${API_BASE_URL}. Render may be waking up or blocking CORS—please retry in a few seconds.`
          : 'Server unreachable. If deployed on Vercel, set VITE_API_BASE_URL to your Render backend URL and redeploy.'
      );
    } finally {
      if (showSpinner) setRetrying(false);
    }
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!active) return;
      await loadSnapshot(false);
    };
    init();

    const source = new EventSource(apiUrl('/api/ms/events/stream'));
    source.addEventListener('state', (evt) => {
      try {
        const next = JSON.parse((evt as MessageEvent).data) as MsSnapshot;
        if (active) {
          setSnapshot(next);
          setLoadError(null);
        }
      } catch {
        // Ignore malformed SSE frame
      }
    });
    source.addEventListener('flow', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data) as {
          phase: MsFlowPulse['phase'];
          name?: string;
        };
        const pulse: MsFlowPulse = {
          id: `${Date.now()}_${Math.random()}`,
          phase: payload.phase,
          name: payload.name,
          timestamp: Date.now(),
        };
        setActivePulse(pulse);
        setTimeout(() => {
          setActivePulse((prev) => (prev?.id === pulse.id ? null : prev));
        }, 2000);
      } catch {
        // Ignore malformed frame
      }
    });

    return () => {
      active = false;
      source.close();
    };
  }, []);

  const handleTraceRequest = () => {
    if (isTracing) return;
    setIsTracing(true);
    setTraceStatus('Tracing POST /users -> user.created...');
    TRACE_ORDER.forEach((id, i) => {
      setTimeout(() => {
        setTracingNode(id);
      }, i * 180);
    });
    setTimeout(() => {
      setTracingNode(null);
      setIsTracing(false);
      const lastLatency = snapshot?.events[0]?.latencyMs ?? 26;
      setTraceStatus(`Trace complete · 6 hops · ${lastLatency} ms total`);
    }, TRACE_ORDER.length * 180 + 120);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setCreateResult(null);
    try {
      const res = await msApi.createUser({
        name: name.trim(),
        email: email.trim(),
        passwordHash: passwordHash.trim(),
      });
      if (res.ok) {
        const created = res.data as { name: string; email: string };
        setCreateResult({
          status: res.status,
          ok: true,
          message: `Created ${created.name} (${created.email}) · user.created dispatched to NATS.`,
        });
        setName('');
        setEmail('');
        handleTraceRequest();
        const fresh = await msApi.getState();
        if (fresh.ok && fresh.data) setSnapshot(fresh.data);
      } else {
        const err = res.data as { error?: string };
        setCreateResult({
          status: res.status,
          ok: false,
          message: err?.error || `Request failed with HTTP ${res.status}`,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemoUser = () => {
    const samples = ['Ananya Rao', 'Karthik Nair', 'Priya Verma', 'Rohan Kulkarni', 'Sneha Iyer'];
    const pick = samples[Math.floor(Math.random() * samples.length)];
    const slug = pick.toLowerCase().replace(/\s+/g, '.');
    setName(pick);
    setEmail(`${slug}.${Math.floor(Math.random() * 900 + 100)}@example.com`);
    setPasswordHash('demo-hash-2026');
    setCreateResult(null);
  };

  const handleReset = async () => {
    const res = await msApi.resetAll();
    if (res.ok && res.data) {
      setSnapshot(res.data);
      setTraceStatus('6 nodes · 5 active edges');
    }
  };

  const natsUp = snapshot?.services.natsBroker.up ?? true;
  const gwUp = snapshot?.services.apiGateway.up ?? true;
  const userUp = snapshot?.services.userService.up ?? true;
  const notifUp = snapshot?.services.notificationService.up ?? true;
  const dbUp = snapshot?.services.postgres.up ?? true;
  const servicesOnline = [gwUp, userUp, natsUp, notifUp, dbUp].filter(Boolean).length;
  const queuedCount = snapshot?.services.natsBroker.queuedCount ?? 0;

  const avgNatsLatency =
    snapshot && snapshot.events.length > 0
      ? (snapshot.events.find((e) => e.latencyMs !== null)?.latencyMs ?? 27).toFixed(1)
      : '4.2';

  const nodeDetails: Record<
    TopoNodeId,
    {
      name: string;
      role: string;
      roleColor: string;
      online: boolean;
      endpoint: string;
      health: string;
      latency: string;
      deps: string;
      subject: string;
      subjectColor: string;
      targetView: MsView;
      targetLabel: string;
    }
  > = {
    client: {
      name: 'Web Client',
      role: 'Ingress Consumer',
      roleColor: 'text-[#FFC174]',
      online: true,
      endpoint: 'https://microservices-assignment.vercel.app',
      health: 'Browser Session',
      latency: '8.0 ms',
      deps: 'API Gateway',
      subject: 'POST /api/ms/gateway/users',
      subjectColor: 'text-[#FFC174]',
      targetView: 'playground',
      targetLabel: 'Open API Playground',
    },
    gateway: {
      name: 'API Gateway',
      role: 'Fastify Edge Proxy',
      roleColor: 'text-[#FFC174]',
      online: gwUp,
      endpoint: `http://gateway:${snapshot?.services.apiGateway.port ?? 3000}`,
      health: 'GET /health · 200 OK',
      latency: '14.0 ms',
      deps: 'User Service',
      subject: 'POST /users -> :3001',
      subjectColor: 'text-[#FFC174]',
      targetView: 'services',
      targetLabel: 'Inspect Gateway Health',
    },
    'user-svc': {
      name: 'User Service',
      role: 'Domain Producer',
      roleColor: 'text-[#FFC174]',
      online: userUp,
      endpoint: `http://user-service:${snapshot?.services.userService.port ?? 3001}`,
      health: userUp ? 'GET /health · 200 OK' : 'GET /health · 503 DOWN',
      latency: '19.4 ms',
      deps: 'NATS, PostgreSQL',
      subject: 'PUB user.created',
      subjectColor: 'text-[#FFC174]',
      targetView: 'services',
      targetLabel: 'Manage Service State',
    },
    nats: {
      name: 'NATS Broker',
      role: 'Asynchronous Event Bus',
      roleColor: 'text-[#4FDBC8]',
      online: natsUp,
      endpoint: `nats://broker:${snapshot?.services.natsBroker.port ?? 4222}`,
      health: natsUp ? 'GET /varz · 200 OK' : 'BROKER PAUSED · 503',
      latency: `${avgNatsLatency} ms`,
      deps: 'User Svc -> Notif Svc',
      subject: 'user.created (JetStream)',
      subjectColor: 'text-[#4FDBC8]',
      targetView: 'events',
      targetLabel: 'Inspect NATS Stream',
    },
    'notif-svc': {
      name: 'Notification Svc',
      role: 'Async Subscriber',
      roleColor: 'text-[#4FDBC8]',
      online: notifUp,
      endpoint: `http://notification-svc:${snapshot?.services.notificationService.port ?? 3002}`,
      health: notifUp ? 'Worker Active · 200 OK' : 'PAUSED · QUEUING',
      latency: '27.0 ms',
      deps: 'NATS, PostgreSQL',
      subject: 'SUB user.created -> Prisma',
      subjectColor: 'text-[#4FDBC8]',
      targetView: 'services',
      targetLabel: 'Toggle Worker State',
    },
    postgres: {
      name: 'PostgreSQL Primary',
      role: 'Relational Store',
      roleColor: 'text-[#8FD5FF]',
      online: dbUp,
      endpoint: `postgres://db:${snapshot?.services.postgres.port ?? 5433}`,
      health: 'pg_isready · OK',
      latency: '3.1 ms',
      deps: 'User Svc, Notif Svc',
      subject: `users (${snapshot?.users.length ?? 0}), notifications (${snapshot?.notifications.length ?? 0})`,
      subjectColor: 'text-[#8FD5FF]',
      targetView: 'database',
      targetLabel: 'Explore Database Tables',
    },
  };

  const activeDetails = nodeDetails[selectedNode];

  const isPulseMatch = (id: TopoNodeId) => {
    if (tracingNode === id) return true;
    if (!activePulse) return false;
    if (activePulse.phase === 'gateway_to_user' && (id === 'gateway' || id === 'user-svc')) return true;
    if (activePulse.phase === 'published_nats' && id === 'nats') return true;
    if (activePulse.phase === 'notification_saved' && (id === 'notif-svc' || id === 'postgres')) return true;
    if (activePulse.phase === 'queued' && id === 'nats') return true;
    if (activePulse.phase === 'error_gateway' && (id === 'gateway' || id === 'user-svc')) return true;
    return false;
  };

  const nodeClass = (id: TopoNodeId, group: 'sync' | 'async') => {
    const selected = selectedNode === id;
    const pulsing = isPulseMatch(id);
    const dimmed = topoFilter !== 'all' && topoFilter !== group;
    const hoverColor =
      id === 'postgres'
        ? 'hover:border-[#8FD5FF]'
        : group === 'async'
          ? 'hover:border-[#4FDBC8]'
          : 'hover:border-[#FFC174]';

    return `text-left bg-[#20201E] rounded-lg p-4 transition-all duration-150 cursor-pointer border ${hoverColor} ${
      pulsing
        ? 'ring-2 ring-[#FFC174] border-[#FFC174]'
        : selected
          ? 'ring-1 ring-[#4FDBC8] border-[#4FDBC8]'
          : 'border-[#534434]'
    } ${dimmed ? 'opacity-35' : 'opacity-100'}`;
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full bg-[#0E0E0D] border-r border-[#534434]">
      <div className="p-5 flex flex-col gap-6">
        {/* Stitch Brand Header */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-[#2A2A29] border border-[#534434] flex items-center justify-center shrink-0">
            <Network className="w-4 h-4 text-[#FFC174]" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="ms-font-headline text-[15px] font-semibold text-[#E5E2E0]">
              EventFlow
            </span>
            <span className="ms-font-mono text-[12px] text-[#D8C3AD]">v2.4 · NATS</span>
          </div>
        </div>

        {/* Navigation Rail */}
        <nav aria-label="Primary" className="flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex items-center gap-3 px-3 py-2 rounded text-[13px] font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#2A2A29] border border-[#534434] text-[#FFC174]'
                    : 'border border-transparent text-[#D8C3AD] hover:bg-[#1C1C1A] hover:text-[#E5E2E0]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Footer */}
      <div className="flex flex-col gap-3 p-5 border-t border-[#534434]">
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded bg-[#1C1C1A] border border-[#534434]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
                natsUp ? 'bg-[#34D399]' : 'bg-[#FFB4AB]'
              }`}
              aria-hidden="true"
            />
            <span className="ms-font-mono text-[12px] text-[#E5E2E0] truncate">
              {natsUp ? 'NATS Connected' : 'NATS Paused'}
            </span>
          </div>
          <span className="ms-font-mono text-[12px] text-[#4FDBC8] tabular-nums shrink-0">
            4.2ms
          </span>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="flex items-center gap-2.5 px-3 py-2 rounded text-[13px] font-semibold text-[#D8C3AD] hover:bg-[#1C1C1A] hover:text-[#E5E2E0] transition-colors cursor-pointer text-left"
        >
          <RotateCcw className="w-4 h-4 shrink-0" />
          Reset Demo Data
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen ms-canvas flex flex-col lg:flex-row">
      {/* Desktop Left Rail */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-60 h-full">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close menu"
            className="flex-1 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 px-6 py-4 border-b border-[#534434] bg-[#131312] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 text-[#D8C3AD] hover:text-[#E5E2E0] rounded cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-[13px] font-semibold min-w-0">
              <span className="text-[#D8C3AD] hidden sm:inline whitespace-nowrap">
                Microservices
              </span>
              <span className="text-[#A08E7A] hidden sm:inline">/</span>
              <span className="text-[#E5E2E0] truncate whitespace-nowrap">
                {VIEW_LABELS[view]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1C1C1A] border border-[#534434] ms-font-mono text-[12px] text-[#D8C3AD] whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FFC174]" aria-hidden="true" />
              Coder-Manasa · Fastify &amp; NATS
            </span>
            <button
              type="button"
              onClick={() => {
                setCreateResult(null);
                setCreateOpen(true);
              }}
              className="ms-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2 rounded text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create User
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
          {loadError ? (
            <div className="p-6 border border-[#93000A] bg-[#93000A]/20 rounded-lg text-sm text-[#FFB4AB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="leading-relaxed">{loadError}</p>
              <button
                type="button"
                disabled={retrying}
                onClick={() => loadSnapshot(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#472A00] bg-[#F59E0B] hover:bg-[#FFC174] disabled:opacity-60 rounded whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
                {retrying ? 'Retrying...' : 'Retry'}
              </button>
            </div>
          ) : !snapshot ? (
            <div className="space-y-5">
              <div className="h-20 rounded-lg bg-[#1C1C1A] border border-[#534434] animate-pulse" />
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-8 h-96 rounded-lg bg-[#1C1C1A] border border-[#534434] animate-pulse" />
                <div className="xl:col-span-4 h-96 rounded-lg bg-[#1C1C1A] border border-[#534434] animate-pulse" />
              </div>
            </div>
          ) : (
            <div key={view} className="ms-view-enter flex flex-col gap-6">
              {view === 'overview' && (
                <>
                  {/* Page Title & Filter Controls */}
                  <section className="flex flex-wrap items-end justify-between gap-4">
                    <div className="flex flex-col gap-1">
                      <h1 className="ms-font-headline text-[24px] leading-[30px] tracking-[-0.25px] font-semibold text-[#E5E2E0]">
                        Microservice Topology Graph
                      </h1>
                      <p className="text-[14px] leading-[20px] text-[#D8C3AD] max-w-prose">
                        Inspect synchronous Fastify routes, asynchronous NATS JetStream
                        subscriptions, and PostgreSQL persistence edges.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(
                        [
                          { id: 'all', label: 'All Paths' },
                          { id: 'sync', label: 'Sync HTTP' },
                          { id: 'async', label: 'Async NATS' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setTopoFilter(f.id)}
                          className={`px-3 py-1.5 rounded text-[13px] font-semibold transition-colors cursor-pointer border whitespace-nowrap ${
                            topoFilter === f.id
                              ? 'bg-[#2A2A29] border-[#FFC174] text-[#FFC174]'
                              : 'bg-[#1C1C1A] border-[#534434] text-[#D8C3AD] hover:text-[#E5E2E0]'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={handleTraceRequest}
                        className="ms-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-[13px] font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Trace Request
                      </button>
                    </div>
                  </section>

                  {/* Topology Graph + Right Node Inspector */}
                  <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    {/* Interactive Topology Canvas */}
                    <div className="xl:col-span-8 ms-surface rounded-lg p-6 flex flex-col gap-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#534434]">
                        <div className="flex flex-wrap items-center gap-4">
                          <span className="inline-flex items-center gap-1.5 ms-font-mono text-[12px] text-[#FFC174]">
                            <span className="w-2.5 h-0.5 bg-[#FFC174] inline-block" />
                            HTTP / REST
                          </span>
                          <span className="inline-flex items-center gap-1.5 ms-font-mono text-[12px] text-[#4FDBC8]">
                            <span className="w-2.5 h-0.5 bg-[#4FDBC8] inline-block" />
                            NATS Pub/Sub
                          </span>
                          <span className="inline-flex items-center gap-1.5 ms-font-mono text-[12px] text-[#8FD5FF]">
                            <span className="w-2.5 h-0.5 bg-[#8FD5FF] inline-block" />
                            Prisma / SQL
                          </span>
                        </div>
                        <span className="ms-font-mono text-[12px] text-[#D8C3AD]">
                          {traceStatus}
                        </span>
                      </div>

                      {/* Tier 1: Ingress */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <button
                          type="button"
                          onClick={() => setSelectedNode('client')}
                          className={nodeClass('client', 'sync')}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#E5E2E0]">
                              <Monitor className="w-4 h-4 text-[#FFC174] shrink-0" />
                              Web Client
                            </span>
                            <span className="ms-font-mono text-[12px] text-[#FFC174] tabular-nums">
                              {snapshot.traces.length} req
                            </span>
                          </div>
                          <p className="mt-2 ms-font-mono text-[12px] text-[#D8C3AD]">
                            HTTPS -&gt; API Gateway (:3000)
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedNode('gateway')}
                          className={nodeClass('gateway', 'sync')}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#E5E2E0]">
                              <Shield className="w-4 h-4 text-[#FFC174] shrink-0" />
                              API Gateway
                            </span>
                            <span className="ms-font-mono text-[12px] text-[#34D399] tabular-nums">
                              14 ms p95
                            </span>
                          </div>
                          <p className="mt-2 ms-font-mono text-[12px] text-[#D8C3AD]">
                            Fastify · Port 3000 · {gwUp ? 'online' : 'offline'}
                          </p>
                        </button>
                      </div>

                      {/* Connector Row 1 */}
                      <div className="flex items-center justify-center">
                        <span className="px-3 py-1 rounded-full bg-[#2A2A29] border border-[#534434] ms-font-mono text-[12px] text-[#FFC174]">
                          POST /users · 99.98% 2xx
                        </span>
                      </div>

                      {/* Tier 2: Core Services & Broker */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <button
                          type="button"
                          onClick={() => setSelectedNode('user-svc')}
                          className={nodeClass('user-svc', 'sync')}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#E5E2E0]">
                              <User className="w-4 h-4 text-[#FFC174] shrink-0" />
                              User Service
                            </span>
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                userUp ? 'bg-[#34D399]' : 'bg-[#FFB4AB]'
                              }`}
                            />
                          </div>
                          <p className="mt-2 ms-font-mono text-[12px] text-[#D8C3AD]">
                            Port 3001 · Publishes user.created
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedNode('nats')}
                          className={nodeClass('nats', 'async')}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#E5E2E0]">
                              <Zap className="w-4 h-4 text-[#4FDBC8] shrink-0" />
                              NATS Broker
                            </span>
                            <span className="ms-font-mono text-[12px] text-[#4FDBC8] tabular-nums">
                              {avgNatsLatency} ms
                            </span>
                          </div>
                          <p className="mt-2 ms-font-mono text-[12px] text-[#D8C3AD]">
                            JetStream · Port 4222 · {queuedCount} queued
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedNode('notif-svc')}
                          className={nodeClass('notif-svc', 'async')}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#E5E2E0]">
                              <Bell className="w-4 h-4 text-[#4FDBC8] shrink-0" />
                              Notification Svc
                            </span>
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                notifUp ? 'bg-[#34D399]' : 'bg-[#FBBF24]'
                              }`}
                            />
                          </div>
                          <p className="mt-2 ms-font-mono text-[12px] text-[#D8C3AD]">
                            Subscribes user.created · 27 ms
                          </p>
                        </button>
                      </div>

                      {/* Connector Row 2 */}
                      <div className="flex items-center justify-center">
                        <span className="px-3 py-1 rounded-full bg-[#2A2A29] border border-[#534434] ms-font-mono text-[12px] text-[#8FD5FF]">
                          Prisma ORM · {snapshot.users.length} users ·{' '}
                          {snapshot.notifications.length} notifications
                        </span>
                      </div>

                      {/* Tier 3: Persistence */}
                      <button
                        type="button"
                        onClick={() => setSelectedNode('postgres')}
                        className={`${nodeClass('postgres', 'async')} flex flex-wrap items-center justify-between gap-4`}
                      >
                        <div className="flex items-center gap-3">
                          <Database className="w-5 h-5 text-[#8FD5FF] shrink-0" />
                          <div>
                            <p className="text-[15px] font-semibold text-[#E5E2E0]">
                              PostgreSQL Primary
                            </p>
                            <p className="ms-font-mono text-[12px] text-[#D8C3AD]">
                              Tables: users, notifications · Port 5433
                            </p>
                          </div>
                        </div>
                        <span className="ms-font-mono text-[12px] text-[#34D399]">
                          Synced · 0 replication lag
                        </span>
                      </button>
                    </div>

                    {/* Right Node Inspector Panel */}
                    <aside className="xl:col-span-4 ms-surface rounded-lg p-6 flex flex-col gap-5">
                      <img
                        src={TOPOLOGY_IMAGE}
                        alt="Distributed microservice mesh and database telemetry diagram"
                        referrerPolicy="no-referrer"
                        className="w-full h-36 object-cover rounded border border-[#534434]"
                      />
                      <header className="flex items-center justify-between gap-2 pb-4 border-b border-[#534434]">
                        <div className="min-w-0">
                          <h2 className="ms-font-headline text-[18px] font-semibold text-[#E5E2E0] truncate">
                            {activeDetails.name}
                          </h2>
                          <p className={`ms-font-mono text-[12px] ${activeDetails.roleColor}`}>
                            {activeDetails.role}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full bg-[#2A2A29] border border-[#534434] ms-font-mono text-[12px] shrink-0 ${
                            activeDetails.online ? 'text-[#34D399]' : 'text-[#FFB4AB]'
                          }`}
                        >
                          {activeDetails.online ? 'ONLINE' : 'PAUSED'}
                        </span>
                      </header>

                      <div className="flex flex-col">
                        <div className="flex items-center justify-between gap-3 py-2.5 border-b border-[#534434]">
                          <span className="text-[13px] font-semibold text-[#D8C3AD]">Endpoint</span>
                          <span className="ms-font-mono text-[12px] text-[#E5E2E0] truncate">
                            {activeDetails.endpoint}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-2.5 border-b border-[#534434]">
                          <span className="text-[13px] font-semibold text-[#D8C3AD]">
                            Health Check
                          </span>
                          <span className="ms-font-mono text-[12px] text-[#E5E2E0] truncate">
                            {activeDetails.health}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-2.5 border-b border-[#534434]">
                          <span className="text-[13px] font-semibold text-[#D8C3AD]">
                            Avg Latency
                          </span>
                          <span className="ms-font-mono text-[12px] text-[#FFC174] tabular-nums">
                            {activeDetails.latency}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-2.5">
                          <span className="text-[13px] font-semibold text-[#D8C3AD]">
                            Dependencies
                          </span>
                          <span className="ms-font-mono text-[12px] text-[#E5E2E0] truncate">
                            {activeDetails.deps}
                          </span>
                        </div>
                      </div>

                      <div className="ms-surface-card rounded p-4 flex flex-col gap-1.5">
                        <span className="text-[12px] font-semibold text-[#D8C3AD]">
                          Active Subject / Route
                        </span>
                        <span
                          className={`ms-font-mono text-[13px] font-medium ${activeDetails.subjectColor}`}
                        >
                          {activeDetails.subject}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setView(activeDetails.targetView)}
                        className="w-full py-2 px-4 rounded bg-[#2A2A29] hover:bg-[#353533] border border-[#534434] text-[13px] font-semibold text-[#E5E2E0] transition-colors cursor-pointer"
                      >
                        {activeDetails.targetLabel}
                      </button>
                    </aside>
                  </section>

                  {/* Compact KPI Summary Strip */}
                  <section className="ms-surface rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#534434] overflow-hidden">
                    <div className="ms-metric-card p-5">
                      <div className="text-[12px] font-semibold text-[#D8C3AD]">
                        Services Online
                      </div>
                      <div className="mt-1.5 ms-font-mono text-[28px] leading-[34px] font-semibold tabular-nums text-[#34D399]">
                        {servicesOnline}
                        <span className="text-[#A08E7A] text-[20px]">/5</span>
                      </div>
                    </div>
                    <div className="ms-metric-card p-5">
                      <div className="text-[12px] font-semibold text-[#D8C3AD]">Users Stored</div>
                      <div className="mt-1.5 ms-font-mono text-[28px] leading-[34px] font-semibold tabular-nums text-[#FFC174]">
                        {snapshot.users.length}
                      </div>
                    </div>
                    <div className="ms-metric-card p-5">
                      <div className="text-[12px] font-semibold text-[#D8C3AD]">
                        Notifications Saved
                      </div>
                      <div className="mt-1.5 ms-font-mono text-[28px] leading-[34px] font-semibold tabular-nums text-[#8FD5FF]">
                        {snapshot.notifications.length}
                      </div>
                    </div>
                    <div className="ms-metric-card p-5">
                      <div className="text-[12px] font-semibold text-[#D8C3AD]">Broker Queue</div>
                      <div
                        className={`mt-1.5 ms-font-mono text-[28px] leading-[34px] font-semibold tabular-nums ${
                          queuedCount > 0 ? 'text-[#FBBF24]' : 'text-[#4FDBC8]'
                        }`}
                      >
                        {queuedCount}
                      </div>
                    </div>
                  </section>

                  {/* Split: Quick Create User + Recent Activity */}
                  <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    <form
                      onSubmit={handleCreateUser}
                      className="xl:col-span-5 ms-surface rounded-lg p-6 flex flex-col gap-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h2 className="ms-font-headline text-[18px] font-semibold text-[#E5E2E0]">
                            Trigger POST /users
                          </h2>
                          <p className="text-[12px] text-[#D8C3AD] mt-0.5">
                            Emits user.created through NATS to PostgreSQL.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleQuickDemoUser}
                          className="text-[12px] font-semibold text-[#FFC174] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Fill sample
                        </button>
                      </div>
                      <div className="flex flex-col gap-3">
                        <input
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Full name (e.g., Priya Verma)"
                          className="w-full px-3.5 py-2.5 text-[14px] bg-[#0E0E0D] border border-[#534434] rounded text-[#E5E2E0] placeholder:text-[#A08E7A] focus:outline-none focus:border-[#FFC174]"
                        />
                        <input
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Email address (unique)"
                          className="w-full px-3.5 py-2.5 text-[14px] bg-[#0E0E0D] border border-[#534434] rounded text-[#E5E2E0] placeholder:text-[#A08E7A] focus:outline-none focus:border-[#FFC174]"
                        />
                        <input
                          required
                          value={passwordHash}
                          onChange={(e) => setPasswordHash(e.target.value)}
                          placeholder="passwordHash"
                          className="w-full px-3.5 py-2.5 text-[13px] bg-[#0E0E0D] border border-[#534434] rounded text-[#E5E2E0] ms-font-mono placeholder:text-[#A08E7A] focus:outline-none focus:border-[#FFC174]"
                        />
                      </div>
                      {createResult && (
                        <div
                          className={`p-3 rounded text-[12px] border ${
                            createResult.ok
                              ? 'bg-[#34D399]/10 border-[#34D399]/40 text-[#34D399]'
                              : 'bg-[#93000A]/30 border-[#93000A] text-[#FFB4AB]'
                          }`}
                        >
                          <span className="ms-font-mono font-semibold">
                            HTTP {createResult.status}
                          </span>{' '}
                          · {createResult.message}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={submitting}
                        className="ms-btn-primary w-full py-2.5 px-4 text-[13px] font-semibold rounded disabled:opacity-60 cursor-pointer"
                      >
                        {submitting ? 'Publishing event...' : 'Create User & Emit Event'}
                      </button>
                    </form>

                    <div className="xl:col-span-7 ms-surface rounded-lg overflow-hidden">
                      <div className="px-6 py-4 border-b border-[#534434] flex items-center justify-between">
                        <h2 className="ms-font-headline text-[18px] font-semibold text-[#E5E2E0]">
                          Recent Service Activity
                        </h2>
                        <button
                          type="button"
                          onClick={() => setView('events')}
                          className="text-[12px] font-semibold text-[#4FDBC8] hover:underline cursor-pointer"
                        >
                          Inspect event log
                        </button>
                      </div>
                      <div className="divide-y divide-[#534434] max-h-[300px] overflow-y-auto">
                        {snapshot.traces.slice(0, 10).map((trace) => (
                          <div
                            key={trace.id}
                            className="px-6 py-3.5 flex items-start justify-between gap-3 hover:bg-[#20201E] transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-[12px] ms-font-mono">
                                <span
                                  className={
                                    trace.statusCode >= 500
                                      ? 'text-[#FFB4AB]'
                                      : trace.statusCode >= 400
                                        ? 'text-[#FBBF24]'
                                        : 'text-[#34D399]'
                                  }
                                >
                                  {trace.statusCode}
                                </span>
                                <span className="text-[#FFC174]">{trace.method}</span>
                                <span className="text-[#E5E2E0] truncate">{trace.path}</span>
                                <span className="text-[#A08E7A]">·</span>
                                <span className="text-[#4FDBC8]">{trace.service}</span>
                              </div>
                              <p className="mt-1 text-[13px] text-[#D8C3AD] truncate">
                                {trace.summary}
                              </p>
                            </div>
                            <span className="ms-font-mono text-[12px] tabular-nums text-[#A08E7A] shrink-0">
                              {trace.latencyMs} ms
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                </>
              )}

              {view === 'services' && (
                <ServicesView
                  snapshot={snapshot}
                  onSnapshot={setSnapshot}
                  onNavigate={setView}
                  activePulse={activePulse}
                />
              )}
              {view === 'database' && (
                <DatabaseView
                  snapshot={snapshot}
                  onSnapshot={setSnapshot}
                  onOpenCreate={() => setCreateOpen(true)}
                />
              )}
              {view === 'events' && <EventsView snapshot={snapshot} onSnapshot={setSnapshot} />}
              {view === 'playground' && <PlaygroundView snapshot={snapshot} />}
            </div>
          )}
        </main>
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="w-full max-w-md ms-surface rounded-lg p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="ms-font-headline text-[18px] font-semibold text-[#E5E2E0]">
                Create User via API Gateway
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="text-[#D8C3AD] hover:text-[#E5E2E0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="flex flex-col gap-3">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3.5 py-2.5 text-[14px] bg-[#0E0E0D] border border-[#534434] rounded text-[#E5E2E0] placeholder:text-[#A08E7A] focus:outline-none focus:border-[#FFC174]"
              />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full px-3.5 py-2.5 text-[14px] bg-[#0E0E0D] border border-[#534434] rounded text-[#E5E2E0] placeholder:text-[#A08E7A] focus:outline-none focus:border-[#FFC174]"
              />
              <input
                required
                value={passwordHash}
                onChange={(e) => setPasswordHash(e.target.value)}
                placeholder="passwordHash"
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#0E0E0D] border border-[#534434] rounded text-[#E5E2E0] ms-font-mono placeholder:text-[#A08E7A] focus:outline-none focus:border-[#FFC174]"
              />
              {createResult && (
                <div
                  className={`p-3 rounded text-[12px] border ${
                    createResult.ok
                      ? 'bg-[#34D399]/10 border-[#34D399]/40 text-[#34D399]'
                      : 'bg-[#93000A]/30 border-[#93000A] text-[#FFB4AB]'
                  }`}
                >
                  <span className="ms-font-mono font-semibold">HTTP {createResult.status}</span> ·{' '}
                  {createResult.message}
                </div>
              )}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleQuickDemoUser}
                  className="text-[12px] font-semibold text-[#FFC174] hover:underline cursor-pointer"
                >
                  Fill sample user
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="px-3.5 py-2 text-[13px] text-[#D8C3AD] hover:text-[#E5E2E0] cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="ms-btn-primary px-4 py-2 text-[13px] font-semibold rounded disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Sending...' : 'Send POST /users'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
