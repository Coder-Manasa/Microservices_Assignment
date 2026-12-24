import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  Database,
  LayoutGrid,
  Menu,
  Plus,
  Radio,
  RotateCcw,
  Terminal,
  X,
} from 'lucide-react';
import { ArchitectureFlow } from './ArchitectureFlow';
import { DatabaseView } from './DatabaseView';
import { EventsView } from './EventsView';
import { PlaygroundView } from './PlaygroundView';
import { ServicesView } from './ServicesView';
import { API_BASE_URL, apiUrl } from '../lib/api';
import { msApi } from './api';
import type { MsFlowPulse, MsSnapshot, MsView } from './types';

interface Props {
  onOpenAutoCompanion: () => void;
}

const HERO_IMAGE = '/src/assets/images/microservices_hero_visual_1798128989570.jpg';

const NAV_ITEMS: Array<{ id: MsView; label: string; icon: typeof LayoutGrid }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'services', label: 'Services', icon: Activity },
  { id: 'database', label: 'Database', icon: Database },
  { id: 'events', label: 'NATS Events', icon: Radio },
  { id: 'playground', label: 'API Playground', icon: Terminal },
];

const VIEW_LABELS: Record<MsView, string> = {
  overview: 'Overview',
  services: 'Services & Health',
  database: 'Database Explorer',
  events: 'NATS Event Stream',
  playground: 'API Playground',
};

export function MicroservicesApp({ onOpenAutoCompanion }: Props) {
  const [view, setView] = useState<MsView>('overview');
  const [snapshot, setSnapshot] = useState<MsSnapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activePulse, setActivePulse] = useState<MsFlowPulse | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const [retrying, setRetrying] = useState(false);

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
    }
  };

  const servicesOnline = snapshot
    ? [
        snapshot.services.apiGateway.up,
        snapshot.services.userService.up,
        snapshot.services.natsBroker.up,
        snapshot.services.notificationService.up,
        snapshot.services.postgres.up,
      ].filter(Boolean).length
    : 5;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#080E1A]/95 backdrop-blur border-r border-slate-800/80">
      <div className="h-15 px-5 flex items-center border-b border-slate-800/80">
        <span
          className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap"
          style={{ fontFamily: 'Outfit, sans-serif' }}
        >
          EventFlow
        </span>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1">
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
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-blue-500/12 text-blue-300 border border-blue-500/25'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-400' : 'text-slate-500'}`} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="p-3.5 border-t border-slate-800/80 space-y-1.5">
        <button
          type="button"
          onClick={handleReset}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 rounded-lg transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Demo Data
        </button>
        <button
          type="button"
          onClick={onOpenAutoCompanion}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 rounded-lg transition-colors cursor-pointer"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          Switch to AutoCompanion
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen ms-canvas text-slate-200 flex">
      {/* Desktop Sidebar */}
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
            className="flex-1 bg-black/65 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-15 sticky top-0 z-30 bg-[#060B14]/85 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">Microservices</span>
              <span className="text-slate-700 hidden sm:inline">/</span>
              <span className="text-slate-100 font-medium truncate whitespace-nowrap">
                {VIEW_LABELS[view]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setCreateResult(null);
              setCreateOpen(true);
            }}
            className="ms-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Create User
          </button>
        </header>

        <main className="flex-1 px-4 lg:px-8 py-7 max-w-[1320px] w-full mx-auto">
          {loadError ? (
            <div className="p-6 border border-red-900/60 bg-red-950/30 rounded-xl text-sm text-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="leading-relaxed">{loadError}</p>
              <button
                type="button"
                disabled={retrying}
                onClick={() => loadSnapshot(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} />
                {retrying ? 'Retrying...' : 'Retry'}
              </button>
            </div>
          ) : !snapshot ? (
            <div className="space-y-5">
              <div className="h-56 rounded-2xl bg-slate-900/70 border border-slate-800 animate-pulse" />
              <div className="h-24 rounded-xl bg-slate-900/70 border border-slate-800 animate-pulse" />
              <div className="h-64 rounded-xl bg-slate-900/70 border border-slate-800 animate-pulse" />
            </div>
          ) : (
            <div key={view} className="ms-view-enter">
              {view === 'overview' && (
                <div className="space-y-6">
                  {/* Editorial Asymmetric Hero Split */}
                  <section className="ms-surface rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                    <div className="lg:col-span-6 p-7 lg:p-9 flex flex-col justify-center">
                      <p className="text-xs font-medium text-blue-400 tracking-wide">
                        Coder-Manasa · Node.js, Fastify, Prisma & NATS
                      </p>
                      <h1
                        className="mt-2.5 text-3xl lg:text-4xl font-bold tracking-tight text-slate-50 leading-[1.12] text-balance"
                        style={{ fontFamily: 'Outfit, sans-serif' }}
                      >
                        Event-driven services, observable in real time.
                      </h1>
                      <p className="mt-3.5 text-sm leading-relaxed text-slate-400 max-w-lg">
                        Dispatch POST /users through the API Gateway and watch user.created travel asynchronously across NATS to persist welcome notifications in PostgreSQL.
                      </p>
                      <div className="mt-6 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            handleQuickDemoUser();
                            setCreateOpen(true);
                          }}
                          className="ms-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Create Demo User
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setView('playground')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-200 bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Open API Playground
                        </button>
                      </div>
                    </div>

                    <div className="lg:col-span-6 relative min-h-[220px] lg:min-h-[280px] bg-[#060B14]">
                      <img
                        src={HERO_IMAGE}
                        alt="Isometric distributed microservices server cluster connected by cobalt and emerald conduits"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <div
                        className="absolute inset-0 bg-gradient-to-r from-[#0A101D] via-[#0A101D]/25 to-transparent hidden lg:block"
                        aria-hidden="true"
                      />
                      <div
                        className="absolute inset-0 bg-gradient-to-t from-[#0A101D] via-transparent to-transparent"
                        aria-hidden="true"
                      />
                    </div>
                  </section>

                  {/* 4-metric tabular strip */}
                  <div className="ms-surface rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80 overflow-hidden">
                    <div className="ms-metric-card p-5">
                      <div className="text-xs text-slate-400">Services Online</div>
                      <div className="mt-1.5 text-3xl font-semibold font-mono tabular-nums text-emerald-400">
                        {servicesOnline}<span className="text-slate-600 text-xl">/5</span>
                      </div>
                    </div>
                    <div className="ms-metric-card p-5">
                      <div className="text-xs text-slate-400">Users Stored</div>
                      <div className="mt-1.5 text-3xl font-semibold font-mono tabular-nums text-slate-100">
                        {snapshot.users.length}
                      </div>
                    </div>
                    <div className="ms-metric-card p-5">
                      <div className="text-xs text-slate-400">Notifications Created</div>
                      <div className="mt-1.5 text-3xl font-semibold font-mono tabular-nums text-blue-400">
                        {snapshot.notifications.length}
                      </div>
                    </div>
                    <div className="ms-metric-card p-5">
                      <div className="text-xs text-slate-400">Broker Queue</div>
                      <div
                        className={`mt-1.5 text-3xl font-semibold font-mono tabular-nums ${
                          snapshot.services.natsBroker.queuedCount > 0 ? 'text-amber-400' : 'text-slate-100'
                        }`}
                      >
                        {snapshot.services.natsBroker.queuedCount}
                      </div>
                    </div>
                  </div>

                  {/* Interactive Architecture Diagram */}
                  <section className="ms-surface rounded-2xl p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                      <div>
                        <h2
                          className="text-lg font-semibold text-slate-100"
                          style={{ fontFamily: 'Outfit, sans-serif' }}
                        >
                          Live Architecture Flow
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Click any service node to inspect health endpoints, database tables, or queued events.
                        </p>
                      </div>
                      {activePulse && (
                        <span className="text-xs font-mono text-emerald-400">
                          Flow active · {activePulse.phase.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>
                    <ArchitectureFlow
                      snapshot={snapshot}
                      activePulse={activePulse}
                      onSelectNode={(target) => setView(target)}
                    />
                  </section>

                  {/* Split: Quick Create User Form + Recent Traces */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <form
                      onSubmit={handleCreateUser}
                      className="lg:col-span-5 ms-surface rounded-2xl p-6 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h2
                            className="text-base font-semibold text-slate-100"
                            style={{ fontFamily: 'Outfit, sans-serif' }}
                          >
                            Trigger POST /users
                          </h2>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Emits user.created through NATS to PostgreSQL.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleQuickDemoUser}
                          className="text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer whitespace-nowrap"
                        >
                          Fill sample
                        </button>
                      </div>
                      <div className="space-y-3">
                        <input
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Full name (e.g., Priya Verma)"
                          className="w-full px-3.5 py-2.5 text-sm bg-slate-950/80 border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                        />
                        <input
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Email address (unique)"
                          className="w-full px-3.5 py-2.5 text-sm bg-slate-950/80 border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                        />
                        <input
                          required
                          value={passwordHash}
                          onChange={(e) => setPasswordHash(e.target.value)}
                          placeholder="passwordHash"
                          className="w-full px-3.5 py-2.5 text-sm bg-slate-950/80 border border-slate-800 rounded-lg text-slate-100 font-mono placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                        />
                      </div>
                      {createResult && (
                        <div
                          className={`p-3 rounded-lg text-xs border ${
                            createResult.ok
                              ? 'bg-emerald-950/40 border-emerald-800/70 text-emerald-300'
                              : 'bg-red-950/40 border-red-900/70 text-red-300'
                          }`}
                        >
                          <span className="font-mono font-medium">HTTP {createResult.status}</span> ·{' '}
                          {createResult.message}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={submitting}
                        className="ms-btn-primary w-full py-2.5 px-4 text-sm font-semibold text-white rounded-lg disabled:opacity-60 cursor-pointer"
                      >
                        {submitting ? 'Publishing event...' : 'Create User & Emit Event'}
                      </button>
                    </form>

                    <div className="lg:col-span-7 ms-surface rounded-2xl overflow-hidden">
                      <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between">
                        <h2
                          className="text-base font-semibold text-slate-100"
                          style={{ fontFamily: 'Outfit, sans-serif' }}
                        >
                          Recent Service Activity
                        </h2>
                        <button
                          type="button"
                          onClick={() => setView('events')}
                          className="text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                        >
                          Inspect event log
                        </button>
                      </div>
                      <div className="divide-y divide-slate-800/70 max-h-[328px] overflow-y-auto">
                        {snapshot.traces.slice(0, 10).map((trace) => (
                          <div
                            key={trace.id}
                            className="px-6 py-3.5 flex items-start justify-between gap-3 hover:bg-slate-800/30 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                                <span
                                  className={
                                    trace.statusCode >= 500
                                      ? 'text-red-400'
                                      : trace.statusCode >= 400
                                        ? 'text-amber-400'
                                        : 'text-emerald-400'
                                  }
                                >
                                  {trace.statusCode}
                                </span>
                                <span className="text-slate-200">{trace.method}</span>
                                <span className="text-slate-400 truncate">{trace.path}</span>
                                <span className="text-slate-700">·</span>
                                <span className="text-slate-500">{trace.service}</span>
                              </div>
                              <p className="mt-1 text-xs text-slate-300 truncate">{trace.summary}</p>
                            </div>
                            <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                              {trace.latencyMs} ms
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {view === 'services' && <ServicesView snapshot={snapshot} onSnapshot={setSnapshot} />}
              {view === 'database' && (
                <DatabaseView
                  snapshot={snapshot}
                  onSnapshot={setSnapshot}
                  onOpenCreate={() => setCreateOpen(true)}
                />
              )}
              {view === 'events' && <EventsView snapshot={snapshot} />}
              {view === 'playground' && <PlaygroundView snapshot={snapshot} />}
            </div>
          )}
        </main>
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-md ms-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3
                className="text-lg font-semibold text-slate-100"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                Create User via API Gateway
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="space-y-3">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-950/90 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-950/90 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <input
                required
                value={passwordHash}
                onChange={(e) => setPasswordHash(e.target.value)}
                placeholder="passwordHash"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-950/90 border border-slate-800 rounded-lg text-slate-100 font-mono focus:outline-none focus:border-blue-500"
              />
              {createResult && (
                <div
                  className={`p-3 rounded-lg text-xs border ${
                    createResult.ok
                      ? 'bg-emerald-950/40 border-emerald-800/70 text-emerald-300'
                      : 'bg-red-950/40 border-red-900/70 text-red-300'
                  }`}
                >
                  <span className="font-mono font-medium">HTTP {createResult.status}</span> ·{' '}
                  {createResult.message}
                </div>
              )}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleQuickDemoUser}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  Fill sample user
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="px-3.5 py-2 text-xs text-slate-300 hover:text-white cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="ms-btn-primary px-4 py-2 text-xs font-semibold text-white rounded-lg disabled:opacity-60 cursor-pointer"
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
