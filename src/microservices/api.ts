import { apiUrl } from '../lib/api';
import type { MsEvent, MsEventSubject, MsPublicUser, MsSnapshot } from './types';

export interface ApiResult<T = unknown> {
  status: number;
  latencyMs: number;
  data: T;
  ok: boolean;
  isJson: boolean;
}

async function timedFetch<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  const started = performance.now();
  const res = await fetch(apiUrl(url), init);
  const latencyMs = Math.max(1, Math.round(performance.now() - started));
  const rawText = await res.text().catch(() => '');
  let data: unknown = null;
  let isJson = false;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
      isJson = true;
    } catch {
      data = { raw: rawText.slice(0, 240) };
    }
  }
  return {
    status: res.status,
    latencyMs,
    data: data as T,
    ok: res.ok && isJson,
    isJson,
  };
}

export const msApi = {
  getState: () => timedFetch<MsSnapshot>('/api/ms/state'),
  checkGatewayHealth: () => timedFetch('/api/ms/gateway/health'),
  checkUserHealth: () => timedFetch('/api/ms/users-svc/health'),
  checkNotificationHealth: () => timedFetch('/api/ms/notifications-svc/health'),
  listUsers: () => timedFetch<MsPublicUser[]>('/api/ms/gateway/users'),
  getUserById: (id: string) => timedFetch<MsPublicUser>(`/api/ms/gateway/users/${encodeURIComponent(id)}`),
  createUser: (payload: { name: string; email: string; passwordHash: string }) =>
    timedFetch<MsPublicUser | { error: string }>('/api/ms/gateway/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteUser: (id: string) =>
    timedFetch<{ deleted: boolean; id: string }>(`/api/ms/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getNotifications: () => timedFetch('/api/ms/notifications'),
  toggleFault: (service: 'userService' | 'nats' | 'notificationService', up: boolean) =>
    timedFetch<MsSnapshot>('/api/ms/faults', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service, up }),
    }),
  publishEvent: (payload: {
    subject: MsEventSubject;
    payload: Record<string, unknown>;
    replayedFromId?: string;
  }) =>
    timedFetch<{ event: MsEvent; snapshot: MsSnapshot }>('/api/ms/events/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  resetAll: () => timedFetch<MsSnapshot>('/api/ms/reset', { method: 'POST' }),
};
