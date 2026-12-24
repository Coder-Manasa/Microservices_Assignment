import crypto from 'crypto';
import { EventEmitter } from 'events';
import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';

export interface MsUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface MsPublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface MsNotification {
  id: string;
  userId: string;
  type: 'USER_CREATED';
  message: string;
  createdAt: string;
}

export type MsEventSubject = 'user.created' | 'notification.dispatched' | 'user.deleted';

export interface MsEvent {
  id: string;
  seq?: number;
  subject: MsEventSubject;
  producer?: string;
  consumer?: string;
  replayedFromId?: string;
  payload: Record<string, unknown>;
  status: 'delivered' | 'queued' | 'failed';
  latencyMs: number | null;
  publishedAt: string;
  processedAt: string | null;
  error?: string;
}

export interface MsTrace {
  id: string;
  method: string;
  path: string;
  service: 'api-gateway' | 'user-service' | 'nats-broker' | 'notification-service' | 'postgres';
  statusCode: number;
  latencyMs: number;
  timestamp: string;
  summary: string;
  responseBody?: unknown;
}

export interface MsFaultState {
  userService: boolean;
  nats: boolean;
  notificationService: boolean;
}

interface MsStore {
  users: MsUser[];
  notifications: MsNotification[];
  events: MsEvent[];
  traces: MsTrace[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'microservices-store.json');

function toPublicUser(u: MsUser): MsPublicUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function hashPasswordInput(raw: string): string {
  // Keep readable demonstration format while avoiding storing short plaintext
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32);
}

function createInitialStore(): MsStore {
  const now = Date.now();
  const u1Id = '9c4e2b80-7f12-4d3a-9e8b-1a2b3c4d5e6f';
  const u2Id = '2f8d1a40-3c6e-4b92-8a11-7e5d4c3b2a10';
  const t1 = new Date(now - 1000 * 60 * 18).toISOString();
  const t1n = new Date(now - 1000 * 60 * 18 + 34).toISOString();
  const t2 = new Date(now - 1000 * 60 * 6).toISOString();
  const t2n = new Date(now - 1000 * 60 * 6 + 27).toISOString();

  return {
    users: [
      {
        id: u2Id,
        name: 'Aarav Mehta',
        email: 'aarav.mehta@example.com',
        passwordHash: hashPasswordInput('demo-hash-2'),
        createdAt: t2,
        updatedAt: t2,
      },
      {
        id: u1Id,
        name: 'NATS Demo User',
        email: 'nats-demo@example.com',
        passwordHash: hashPasswordInput('test-hash'),
        createdAt: t1,
        updatedAt: t1,
      },
    ],
    notifications: [
      {
        id: 'b82f9d10-4c22-47d9-b0f4-998877665544',
        userId: u2Id,
        type: 'USER_CREATED',
        message: 'Welcome Aarav Mehta! Your account has been created successfully.',
        createdAt: t2n,
      },
      {
        id: 'a71e8c00-3b11-46c8-a0e3-112233445566',
        userId: u1Id,
        type: 'USER_CREATED',
        message: 'Welcome NATS Demo User! Your account has been created successfully.',
        createdAt: t1n,
      },
    ],
    events: [
      {
        id: 'evt_2f8d1a40',
        subject: 'user.created',
        payload: { id: u2Id, name: 'Aarav Mehta', email: 'aarav.mehta@example.com' },
        status: 'delivered',
        latencyMs: 27,
        publishedAt: t2,
        processedAt: t2n,
      },
      {
        id: 'evt_9c4e2b80',
        subject: 'user.created',
        payload: { id: u1Id, name: 'NATS Demo User', email: 'nats-demo@example.com' },
        status: 'delivered',
        latencyMs: 34,
        publishedAt: t1,
        processedAt: t1n,
      },
    ],
    traces: [
      {
        id: 'tr_init_2',
        method: 'PUB',
        path: 'user.created',
        service: 'nats-broker',
        statusCode: 200,
        latencyMs: 27,
        timestamp: t2n,
        summary: 'Consumed by notification-service and persisted USER_CREATED row',
      },
      {
        id: 'tr_init_1',
        method: 'POST',
        path: '/users',
        service: 'api-gateway',
        statusCode: 201,
        latencyMs: 18,
        timestamp: t2,
        summary: 'Created Aarav Mehta (aarav.mehta@example.com)',
      },
    ],
  };
}

function loadStore(): MsStore {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8')) as Partial<MsStore>;
      if (Array.isArray(parsed.users) && Array.isArray(parsed.notifications)) {
        return {
          users: parsed.users,
          notifications: parsed.notifications,
          events: Array.isArray(parsed.events) ? parsed.events : [],
          traces: Array.isArray(parsed.traces) ? parsed.traces : [],
        };
      }
    }
  } catch {
    // Fallback to clean seed if file unreadable
  }
  return createInitialStore();
}

function persistStore(store: MsStore): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch {
    // Non-fatal on read-only environments
  }
}

export function mountMicroservicesRoutes(app: Express): void {
  let store: MsStore = loadStore();
  const faults: MsFaultState = {
    userService: true,
    nats: true,
    notificationService: true,
  };

  // Internal NATS-compatible EventEmitter bus + SSE broadcast hub
  const natsBus = new EventEmitter();
  const sseClients = new Set<Response>();
  const queuedEventIds: string[] = store.events
    .filter((e) => e.status === 'queued')
    .map((e) => e.id);

  const broadcast = (event: string, data: unknown) => {
    const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of sseClients) {
      if (!client.writableEnded) {
        client.write(frame);
      }
    }
  };

  const addTrace = (trace: Omit<MsTrace, 'id' | 'timestamp'>) => {
    const entry: MsTrace = {
      id: `tr_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      ...trace,
    };
    store.traces = [entry, ...store.traces].slice(0, 120);
    persistStore(store);
    broadcast('trace', entry);
    return entry;
  };

  const getSnapshot = () => ({
    services: {
      apiGateway: { name: 'api-gateway', port: 3000, status: 'ok' as const, up: true },
      userService: {
        name: 'user-service',
        port: 3001,
        status: faults.userService ? ('ok' as const) : ('down' as const),
        up: faults.userService,
      },
      natsBroker: {
        name: 'nats-broker',
        port: 4222,
        monitorPort: 8222,
        status: faults.nats ? ('ok' as const) : ('down' as const),
        up: faults.nats,
        queuedCount: queuedEventIds.length,
      },
      notificationService: {
        name: 'notification-service',
        port: 3002,
        status: faults.notificationService ? ('ok' as const) : ('down' as const),
        up: faults.notificationService,
      },
      postgres: { name: 'postgresql', port: 5433, status: 'ok' as const, up: true },
    },
    faults: { ...faults },
    users: store.users.map(toPublicUser),
    notifications: store.notifications,
    events: store.events,
    traces: store.traces,
  });

  const processQueuedEvent = (eventId: string) => {
    const evt = store.events.find((e) => e.id === eventId);
    if (!evt || evt.status !== 'queued') return;

    const startMs = Date.now();
    const processedAt = new Date().toISOString();
    const elapsed = Math.max(
      12,
      new Date(processedAt).getTime() - new Date(evt.publishedAt).getTime()
    );

    const payloadName =
      typeof evt.payload.name === 'string' && evt.payload.name.trim()
        ? evt.payload.name.trim()
        : 'User';
    const payloadUserId =
      typeof evt.payload.id === 'string' && evt.payload.id.trim()
        ? evt.payload.id.trim()
        : typeof evt.payload.userId === 'string' && evt.payload.userId.trim()
          ? evt.payload.userId.trim()
          : crypto.randomUUID();

    if (evt.subject === 'user.created') {
      const notif: MsNotification = {
        id: crypto.randomUUID(),
        userId: payloadUserId,
        type: 'USER_CREATED',
        message: `Welcome ${payloadName}! Your account has been created successfully.`,
        createdAt: processedAt,
      };

      store.notifications = [notif, ...store.notifications].slice(0, 200);
      evt.status = 'delivered';
      evt.processedAt = processedAt;
      evt.latencyMs = elapsed;
      persistStore(store);

      broadcast('flow', {
        phase: 'notification_saved',
        eventId: evt.id,
        userId: payloadUserId,
        name: payloadName,
        notificationId: notif.id,
        latencyMs: Date.now() - startMs,
      });

      addTrace({
        method: 'SUB',
        path: evt.subject,
        service: 'notification-service',
        statusCode: 200,
        latencyMs: elapsed,
        summary: `Saved USER_CREATED notification for ${payloadName}`,
        responseBody: notif,
      });
    } else {
      evt.status = 'delivered';
      evt.processedAt = processedAt;
      evt.latencyMs = elapsed;
      persistStore(store);

      addTrace({
        method: 'SUB',
        path: evt.subject,
        service: 'nats-broker',
        statusCode: 200,
        latencyMs: elapsed,
        summary: `Delivered ${evt.subject} (${evt.id})`,
        responseBody: evt.payload,
      });
    }

    broadcast('state', getSnapshot());
  };

  // NATS subscriber mirroring services/notification-service/src/lib/nats.ts
  natsBus.on('user.created', (eventRecord: MsEvent) => {
    if (!faults.notificationService) {
      eventRecord.status = 'queued';
      queuedEventIds.push(eventRecord.id);
      persistStore(store);
      addTrace({
        method: 'QUEUE',
        path: 'user.created',
        service: 'nats-broker',
        statusCode: 202,
        latencyMs: 4,
        summary: `Notification service paused — queued event for ${eventRecord.payload.name}`,
      });
      broadcast('flow', {
        phase: 'queued',
        eventId: eventRecord.id,
        name: eventRecord.payload.name,
      });
      broadcast('state', getSnapshot());
      return;
    }

    // Small async delay to make event-driven choreography observable
    setTimeout(() => {
      if (!faults.notificationService) {
        eventRecord.status = 'queued';
        queuedEventIds.push(eventRecord.id);
        persistStore(store);
        broadcast('state', getSnapshot());
        return;
      }
      processQueuedEvent(eventRecord.id);
    }, 380);
  });

  const drainQueue = () => {
    if (!faults.notificationService || !faults.nats) return;
    while (queuedEventIds.length > 0) {
      const nextId = queuedEventIds.shift();
      if (nextId) {
        processQueuedEvent(nextId);
      }
    }
  };

  // SSE stream endpoint for real-time packet tracing
  app.get('/api/ms/events/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(`event: state\ndata: ${JSON.stringify(getSnapshot())}\n\n`);

    const ping = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': ping\n\n');
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(ping);
      sseClients.delete(res);
    });
  });

  // Full state snapshot
  app.get('/api/ms/state', (_req: Request, res: Response) => {
    res.json(getSnapshot());
  });

  // Health endpoints matching README.md
  app.get('/api/ms/gateway/health', (_req: Request, res: Response) => {
    const start = Date.now();
    const body = { status: 'ok', service: 'api-gateway' };
    addTrace({
      method: 'GET',
      path: '/health',
      service: 'api-gateway',
      statusCode: 200,
      latencyMs: Math.max(1, Date.now() - start + 3),
      summary: 'API Gateway health check OK',
      responseBody: body,
    });
    res.status(200).json(body);
  });

  app.get('/api/ms/users-svc/health', (_req: Request, res: Response) => {
    if (!faults.userService) {
      const body = { status: 'down', service: 'user-service', error: 'Service paused' };
      res.status(503).json(body);
      return;
    }
    const body = { status: 'ok', service: 'user-service' };
    addTrace({
      method: 'GET',
      path: '/health',
      service: 'user-service',
      statusCode: 200,
      latencyMs: 4,
      summary: 'User Service health check OK',
      responseBody: body,
    });
    res.status(200).json(body);
  });

  app.get('/api/ms/notifications-svc/health', (_req: Request, res: Response) => {
    if (!faults.notificationService) {
      res.status(503).json({ status: 'down', service: 'notification-service', error: 'Service paused' });
      return;
    }
    const body = { status: 'ok', service: 'notification-service' };
    addTrace({
      method: 'GET',
      path: '/health',
      service: 'notification-service',
      statusCode: 200,
      latencyMs: 4,
      summary: 'Notification Service health check OK',
      responseBody: body,
    });
    res.status(200).json(body);
  });

  // Notification Service endpoint matching API_DOCUMENTATION.md
  app.get('/api/ms/notifications', (_req: Request, res: Response) => {
    if (!faults.notificationService) {
      res.status(503).json({ error: 'Notification service unavailable' });
      return;
    }
    const body = {
      message: 'Notification service is working',
      count: store.notifications.length,
      notifications: store.notifications,
    };
    addTrace({
      method: 'GET',
      path: '/notifications',
      service: 'notification-service',
      statusCode: 200,
      latencyMs: 6,
      summary: `Returned ${store.notifications.length} notification record(s)`,
      responseBody: body,
    });
    res.status(200).json(body);
  });

  // API Gateway -> User Service GET /users
  app.get('/api/ms/gateway/users', (_req: Request, res: Response) => {
    if (!faults.userService) {
      const errBody = { error: 'User service unavailable' };
      addTrace({
        method: 'GET',
        path: '/users',
        service: 'api-gateway',
        statusCode: 503,
        latencyMs: 8,
        summary: 'Upstream user-service unreachable (503)',
        responseBody: errBody,
      });
      res.status(503).json(errBody);
      return;
    }
    const rows = store.users.map(toPublicUser);
    addTrace({
      method: 'GET',
      path: '/users',
      service: 'api-gateway',
      statusCode: 200,
      latencyMs: 9,
      summary: `Fetched ${rows.length} user(s) via API Gateway`,
      responseBody: rows,
    });
    res.status(200).json(rows);
  });

  // API Gateway -> User Service GET /users/:id
  app.get('/api/ms/gateway/users/:id', (req: Request, res: Response) => {
    if (!faults.userService) {
      res.status(503).json({ error: 'User service unavailable' });
      return;
    }
    const found = store.users.find((u) => u.id === req.params.id);
    if (!found) {
      const errBody = { error: 'User not found' };
      addTrace({
        method: 'GET',
        path: `/users/${req.params.id}`,
        service: 'user-service',
        statusCode: 404,
        latencyMs: 5,
        summary: `User ${req.params.id} not found`,
        responseBody: errBody,
      });
      res.status(404).json(errBody);
      return;
    }
    const publicUser = toPublicUser(found);
    addTrace({
      method: 'GET',
      path: `/users/${found.id.slice(0, 8)}...`,
      service: 'api-gateway',
      statusCode: 200,
      latencyMs: 6,
      summary: `Retrieved ${found.name} (${found.email})`,
      responseBody: publicUser,
    });
    res.status(200).json(publicUser);
  });

  // API Gateway -> User Service POST /users -> NATS user.created -> Notification Service -> DB
  app.post('/api/ms/gateway/users', (req: Request, res: Response) => {
    const start = Date.now();
    if (!faults.userService) {
      const errBody = { error: 'User service unavailable' };
      addTrace({
        method: 'POST',
        path: '/users',
        service: 'api-gateway',
        statusCode: 503,
        latencyMs: 10,
        summary: 'API Gateway returned 503 — user-service is offline',
        responseBody: errBody,
      });
      broadcast('flow', { phase: 'error_gateway' });
      res.status(503).json(errBody);
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const passwordHash =
      typeof req.body?.passwordHash === 'string' ? req.body.passwordHash.trim() : '';

    if (!name || !email || !passwordHash) {
      const errBody = { error: 'name, email and passwordHash are required' };
      addTrace({
        method: 'POST',
        path: '/users',
        service: 'user-service',
        statusCode: 400,
        latencyMs: Math.max(2, Date.now() - start + 3),
        summary: 'Rejected — missing required fields',
        responseBody: errBody,
      });
      res.status(400).json(errBody);
      return;
    }

    const duplicate = store.users.find((u) => u.email.toLowerCase() === email);
    if (duplicate) {
      const errBody = { error: 'User with this email already exists' };
      addTrace({
        method: 'POST',
        path: '/users',
        service: 'user-service',
        statusCode: 409,
        latencyMs: Math.max(4, Date.now() - start + 4),
        summary: `Conflict (409) — ${email} already registered`,
        responseBody: errBody,
      });
      res.status(409).json(errBody);
      return;
    }

    const nowIso = new Date().toISOString();
    const user: MsUser = {
      id: crypto.randomUUID(),
      name: name.slice(0, 120),
      email: email.slice(0, 200),
      passwordHash: hashPasswordInput(passwordHash),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    store.users = [user, ...store.users].slice(0, 200);
    const publicUser = toPublicUser(user);

    const eventRecord: MsEvent = {
      id: `evt_${user.id.slice(0, 8)}`,
      subject: 'user.created',
      payload: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      status: faults.nats ? 'queued' : 'failed',
      latencyMs: null,
      publishedAt: nowIso,
      processedAt: null,
      error: faults.nats ? undefined : 'NATS broker unavailable at publish time',
    };

    store.events = [eventRecord, ...store.events].slice(0, 120);
    persistStore(store);

    broadcast('flow', {
      phase: 'gateway_to_user',
      userId: user.id,
      name: user.name,
      eventId: eventRecord.id,
    });

    addTrace({
      method: 'POST',
      path: '/users',
      service: 'api-gateway',
      statusCode: 201,
      latencyMs: Math.max(8, Date.now() - start + 9),
      summary: `Created ${user.name} (${user.email})`,
      responseBody: publicUser,
    });

    if (faults.nats) {
      broadcast('flow', {
        phase: 'published_nats',
        eventId: eventRecord.id,
        name: user.name,
      });
      addTrace({
        method: 'PUB',
        path: 'user.created',
        service: 'nats-broker',
        statusCode: 200,
        latencyMs: 5,
        summary: `Published user.created for ${user.name}`,
        responseBody: eventRecord.payload,
      });
      natsBus.emit('user.created', eventRecord);
    } else {
      addTrace({
        method: 'PUB',
        path: 'user.created',
        service: 'nats-broker',
        statusCode: 503,
        latencyMs: 3,
        summary: `Failed to publish user.created — NATS offline`,
        responseBody: { error: eventRecord.error },
      });
    }

    broadcast('state', getSnapshot());
    res.status(201).json(publicUser);
  });

  // Delete a test user (utility action for workspace cleanup)
  app.delete('/api/ms/users/:id', (req: Request, res: Response) => {
    const before = store.users.length;
    store.users = store.users.filter((u) => u.id !== req.params.id);
    if (store.users.length === before) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    persistStore(store);
    broadcast('state', getSnapshot());
    res.status(200).json({ deleted: true, id: req.params.id });
  });

  // Fault injection toggle endpoint
  app.post('/api/ms/faults', (req: Request, res: Response) => {
    const { service, up } = req.body ?? {};
    if (
      (service === 'userService' || service === 'nats' || service === 'notificationService') &&
      typeof up === 'boolean'
    ) {
      const key: keyof MsFaultState = service;
      faults[key] = up;
      addTrace({
        method: 'CTL',
        path: `/services/${key}`,
        service:
          key === 'userService'
            ? 'user-service'
            : key === 'nats'
              ? 'nats-broker'
              : 'notification-service',
        statusCode: up ? 200 : 503,
        latencyMs: 2,
        summary: `${key} switched ${up ? 'online' : 'offline'}`,
      });
      if (up && (key === 'notificationService' || key === 'nats')) {
        drainQueue();
      }
      broadcast('state', getSnapshot());
      res.status(200).json(getSnapshot());
      return;
    }
    res.status(400).json({ error: 'Invalid service or state.' });
  });

  // Publish custom or replayed JetStream event
  app.post('/api/ms/events/publish', (req: Request, res: Response) => {
    const { subject, payload, replayedFromId } = req.body ?? {};
    const validSubjects: MsEventSubject[] = [
      'user.created',
      'notification.dispatched',
      'user.deleted',
    ];
    if (!validSubjects.includes(subject)) {
      res.status(400).json({ error: 'Invalid subject.' });
      return;
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      res.status(400).json({ error: 'Payload must be a JSON object.' });
      return;
    }

    const nextSeq =
      store.events.reduce((max, e, i) => Math.max(max, e.seq ?? store.events.length - i), 0) + 1;
    const nowIso = new Date().toISOString();
    const typedSubject = subject as MsEventSubject;
    const producer =
      typedSubject === 'notification.dispatched' ? 'notification-service' : 'user-service';
    const consumer =
      typedSubject === 'user.created'
        ? 'notification-service'
        : typedSubject === 'notification.dispatched'
          ? 'audit-log'
          : 'notification-service';

    const eventRecord: MsEvent = {
      id: `evt_${crypto.randomUUID().slice(0, 8)}`,
      seq: nextSeq,
      subject: typedSubject,
      producer,
      consumer,
      ...(typeof replayedFromId === 'string' && replayedFromId.trim()
        ? { replayedFromId: replayedFromId.trim().slice(0, 64) }
        : {}),
      payload: payload as Record<string, unknown>,
      status: faults.nats ? 'queued' : 'failed',
      latencyMs: null,
      publishedAt: nowIso,
      processedAt: null,
      error: faults.nats ? undefined : 'NATS broker unavailable at publish time',
    };

    store.events = [eventRecord, ...store.events].slice(0, 120);
    persistStore(store);

    addTrace({
      method: replayedFromId ? 'RPL' : 'PUB',
      path: typedSubject,
      service: 'nats-broker',
      statusCode: faults.nats ? 200 : 503,
      latencyMs: 4,
      summary: `${replayedFromId ? 'Replayed' : 'Published'} ${typedSubject} (seq #${nextSeq})`,
      responseBody: eventRecord.payload,
    });

    if (faults.nats) {
      broadcast('flow', {
        phase: 'published_nats',
        eventId: eventRecord.id,
        name: String((payload as Record<string, unknown>).name ?? typedSubject),
      });
      if (typedSubject === 'user.created') {
        natsBus.emit('user.created', eventRecord);
      } else {
        setTimeout(() => processQueuedEvent(eventRecord.id), 220);
      }
    }

    broadcast('state', getSnapshot());
    res.status(faults.nats ? 201 : 503).json({
      event: eventRecord,
      snapshot: getSnapshot(),
    });
  });

  // Reset store back to clean seeded state
  app.post('/api/ms/reset', (_req: Request, res: Response) => {
    queuedEventIds.length = 0;
    faults.userService = true;
    faults.nats = true;
    faults.notificationService = true;
    store = createInitialStore();
    persistStore(store);
    broadcast('state', getSnapshot());
    res.status(200).json(getSnapshot());
  });
}
