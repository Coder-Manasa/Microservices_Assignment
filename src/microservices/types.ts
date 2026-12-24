export type MsView =
  | 'overview'
  | 'services'
  | 'database'
  | 'events'
  | 'playground';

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

export interface MsSnapshot {
  services: {
    apiGateway: { name: string; port: number; status: 'ok' | 'down'; up: boolean };
    userService: { name: string; port: number; status: 'ok' | 'down'; up: boolean };
    natsBroker: {
      name: string;
      port: number;
      monitorPort: number;
      status: 'ok' | 'down';
      up: boolean;
      queuedCount: number;
    };
    notificationService: { name: string; port: number; status: 'ok' | 'down'; up: boolean };
    postgres: { name: string; port: number; status: 'ok' | 'down'; up: boolean };
  };
  faults: {
    userService: boolean;
    nats: boolean;
    notificationService: boolean;
  };
  users: MsPublicUser[];
  notifications: MsNotification[];
  events: MsEvent[];
  traces: MsTrace[];
}

export interface MsFlowPulse {
  id: string;
  phase: 'gateway_to_user' | 'published_nats' | 'notification_saved' | 'queued' | 'error_gateway';
  name?: string;
  timestamp: number;
}
