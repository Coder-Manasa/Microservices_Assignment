import { useState } from 'react';
import { Activity, Pause, Play, RefreshCw } from 'lucide-react';
import { msApi } from './api';
import type { MsSnapshot } from './types';

interface Props {
  snapshot: MsSnapshot;
  onSnapshot: (next: MsSnapshot) => void;
}

interface HealthCheckState {
  status: number;
  latencyMs: number;
  checkedAt: string;
  body: unknown;
}

export function ServicesView({ snapshot, onSnapshot }: Props) {
  const [checks, setChecks] = useState<Record<string, HealthCheckState>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const runHealth = async (key: string, fn: () => Promise<{ status: number; latencyMs: number; data: unknown }>) => {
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
        notificationService: { status: notif.status, latencyMs: notif.latencyMs, checkedAt: now, body: notif.data },
      });
    } finally {
      setBusyKey(null);
    }
  };

  const { services } = snapshot;

  const cards = [
    {
      key: 'apiGateway',
      name: 'API Gateway',
      role: 'Public HTTP entry point proxying /users requests to User Service.',
      port: `:${services.apiGateway.port}`,
      up: services.apiGateway.up,
      endpoint: 'GET /health',
      onCheck: () => runHealth('apiGateway', msApi.checkGatewayHealth),
      faultKey: null,
    },
    {
      key: 'userService',
      name: 'User Service',
      role: 'Validates users, enforces unique email (409), stores rows, and publishes user.created.',
      port: `:${services.userService.port}`,
      up: services.userService.up,
      endpoint: 'GET /health',
      onCheck: () => runHealth('userService', msApi.checkUserHealth),
      faultKey: 'userService' as const,
    },
    {
      key: 'nats',
      name: 'NATS Broker',
      role: `Asynchronous pub/sub broker carrying user.created events (${services.natsBroker.queuedCount} queued).`,
      port: `:${services.natsBroker.port} · :${services.natsBroker.monitorPort}`,
      up: services.natsBroker.up,
      endpoint: null,
      onCheck: null,
      faultKey: 'nats' as const,
    },
    {
      key: 'notificationService',
      name: 'Notification Service',
      role: 'Subscribes to user.created and persists USER_CREATED rows. Pausing queues incoming events.',
      port: `:${services.notificationService.port}`,
      up: services.notificationService.up,
      endpoint: 'GET /health',
      onCheck: () => runHealth('notificationService', msApi.checkNotificationHealth),
      faultKey: 'notificationService' as const,
    },
    {
      key: 'postgres',
      name: 'PostgreSQL Databases',
      role: `Hosts users (${snapshot.users.length} rows) and notifications_db (${snapshot.notifications.length} rows).`,
      port: `:${services.postgres.port}`,
      up: services.postgres.up,
      endpoint: null,
      onCheck: null,
      faultKey: null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-100" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Services & Fault Controls
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Ping each service health endpoint or pause a dependency to test 503 gateway responses and NATS queueing.
          </p>
        </div>
        <button
          type="button"
          onClick={checkAll}
          disabled={busyKey === 'all'}
          className="ms-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busyKey === 'all' ? 'animate-spin' : ''}`} />
          Run All Health Checks
        </button>
      </div>

      <div className="ms-surface divide-y divide-slate-800/80 rounded-2xl overflow-hidden">
        {cards.map((svc) => {
          const check = checks[svc.key];
          return (
            <div key={svc.key} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${svc.up ? 'bg-green-500' : 'bg-red-500'}`}
                    aria-hidden="true"
                  />
                  <h3 className="text-base font-semibold text-slate-100" style={{ fontFamily: 'Outfit, sans-serif' }}>
                    {svc.name}
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {svc.port} · {svc.up ? 'Online' : 'Paused'}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">{svc.role}</p>
                {check && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums">
                    <span className={check.status < 400 ? 'text-green-400' : 'text-red-400'}>
                      HTTP {check.status}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-300">{check.latencyMs} ms</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-500">Checked {check.checkedAt}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-400 truncate max-w-md">{JSON.stringify(check.body)}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {svc.onCheck && (
                  <button
                    type="button"
                    onClick={svc.onCheck}
                    disabled={busyKey === `health_${svc.key}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    Ping /health
                  </button>
                )}
                {svc.faultKey && (
                  <button
                    type="button"
                    onClick={() => runToggle(svc.faultKey!, !svc.up)}
                    disabled={busyKey === `toggle_${svc.faultKey}`}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      svc.up
                        ? 'text-amber-300 bg-amber-950/40 border-amber-900/70 hover:bg-amber-950/70'
                        : 'text-green-300 bg-green-950/40 border-green-900/70 hover:bg-green-950/70'
                    }`}
                  >
                    {svc.up ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Pause Service
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Restore Online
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
  );
}
