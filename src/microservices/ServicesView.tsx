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

  const { services } = snapshot;

  const cards = [
    {
      key: 'apiGateway',
      name: 'API Gateway',
      role: 'Public HTTP entry point proxying /users requests to User Service.',
      port: `:${services.apiGateway.port}`,
      up: services.apiGateway.up,
      onCheck: () => runHealth('apiGateway', msApi.checkGatewayHealth),
      faultKey: null,
    },
    {
      key: 'userService',
      name: 'User Service',
      role: 'Validates users, enforces unique email (409), stores rows, and publishes user.created.',
      port: `:${services.userService.port}`,
      up: services.userService.up,
      onCheck: () => runHealth('userService', msApi.checkUserHealth),
      faultKey: 'userService' as const,
    },
    {
      key: 'nats',
      name: 'NATS Broker',
      role: `Asynchronous pub/sub broker carrying user.created events (${services.natsBroker.queuedCount} queued).`,
      port: `:${services.natsBroker.port} · :${services.natsBroker.monitorPort}`,
      up: services.natsBroker.up,
      onCheck: null,
      faultKey: 'nats' as const,
    },
    {
      key: 'notificationService',
      name: 'Notification Service',
      role: 'Subscribes to user.created and persists USER_CREATED rows. Pausing queues incoming events.',
      port: `:${services.notificationService.port}`,
      up: services.notificationService.up,
      onCheck: () => runHealth('notificationService', msApi.checkNotificationHealth),
      faultKey: 'notificationService' as const,
    },
    {
      key: 'postgres',
      name: 'PostgreSQL Databases',
      role: `Hosts users (${snapshot.users.length} rows) and notifications_db (${snapshot.notifications.length} rows).`,
      port: `:${services.postgres.port}`,
      up: services.postgres.up,
      onCheck: null,
      faultKey: null,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="ms-font-headline text-[24px] leading-[30px] font-semibold text-[#E5E2E0]">
            Services &amp; Fault Controls
          </h2>
          <p className="mt-1 text-[14px] text-[#D8C3AD]">
            Ping each service health endpoint or pause a dependency to test 503 gateway responses
            and NATS queueing.
          </p>
        </div>
        <button
          type="button"
          onClick={checkAll}
          disabled={busyKey === 'all'}
          className="ms-btn-primary inline-flex items-center gap-2 px-4 py-2 text-[13px] font-semibold disabled:opacity-60 rounded whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busyKey === 'all' ? 'animate-spin' : ''}`} />
          Run All Health Checks
        </button>
      </div>

      <div className="ms-surface divide-y divide-[#534434] rounded-lg overflow-hidden">
        {cards.map((svc) => {
          const check = checks[svc.key];
          return (
            <div
              key={svc.key}
              className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#20201E] transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      svc.up ? 'bg-[#34D399]' : 'bg-[#FFB4AB]'
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="ms-font-headline text-[16px] font-semibold text-[#E5E2E0]">
                    {svc.name}
                  </h3>
                  <span className="ms-font-mono text-[12px] tabular-nums text-[#D8C3AD]">
                    {svc.port} · {svc.up ? 'Online' : 'Paused'}
                  </span>
                </div>
                <p className="mt-1.5 text-[14px] text-[#D8C3AD] max-w-2xl">{svc.role}</p>
                {check && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 ms-font-mono text-[12px] tabular-nums">
                    <span className={check.status < 400 ? 'text-[#34D399]' : 'text-[#FFB4AB]'}>
                      HTTP {check.status}
                    </span>
                    <span className="text-[#A08E7A]">·</span>
                    <span className="text-[#FFC174]">{check.latencyMs} ms</span>
                    <span className="text-[#A08E7A]">·</span>
                    <span className="text-[#D8C3AD]">Checked {check.checkedAt}</span>
                    <span className="text-[#A08E7A]">·</span>
                    <span className="text-[#8FD5FF] truncate max-w-md">
                      {JSON.stringify(check.body)}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {svc.onCheck && (
                  <button
                    type="button"
                    onClick={svc.onCheck}
                    disabled={busyKey === `health_${svc.key}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-semibold text-[#E5E2E0] bg-[#2A2A29] hover:bg-[#353533] border border-[#534434] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Activity className="w-3.5 h-3.5 text-[#FFC174]" />
                    Ping /health
                  </button>
                )}
                {svc.faultKey && (
                  <button
                    type="button"
                    onClick={() => runToggle(svc.faultKey!, !svc.up)}
                    disabled={busyKey === `toggle_${svc.faultKey}`}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-semibold rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      svc.up
                        ? 'text-[#FBBF24] bg-[#20201E] border-[#FBBF24]/50 hover:bg-[#2A2A29]'
                        : 'text-[#34D399] bg-[#20201E] border-[#34D399]/50 hover:bg-[#2A2A29]'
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
