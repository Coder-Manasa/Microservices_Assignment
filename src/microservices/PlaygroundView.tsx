import { useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import { msApi, type ApiResult } from './api';
import type { MsSnapshot } from './types';

interface Props {
  snapshot: MsSnapshot;
}

type EndpointKey =
  | 'gw_health'
  | 'usr_health'
  | 'notif_health'
  | 'post_user'
  | 'get_users'
  | 'get_user_id'
  | 'get_notifications';

const ENDPOINTS: Array<{
  key: EndpointKey;
  method: 'GET' | 'POST';
  path: string;
  target: string;
  description: string;
}> = [
  {
    key: 'post_user',
    method: 'POST',
    path: '/users',
    target: 'API Gateway :3000',
    description: 'Creates a user and publishes user.created to NATS.',
  },
  {
    key: 'get_users',
    method: 'GET',
    path: '/users',
    target: 'API Gateway :3000',
    description: 'Lists all users stored by User Service.',
  },
  {
    key: 'get_user_id',
    method: 'GET',
    path: '/users/:id',
    target: 'API Gateway :3000',
    description: 'Fetches a single user by UUID (returns 404 if missing).',
  },
  {
    key: 'get_notifications',
    method: 'GET',
    path: '/notifications',
    target: 'Notification Svc :3002',
    description: 'Checks Notification Service and lists stored notifications.',
  },
  {
    key: 'gw_health',
    method: 'GET',
    path: '/health',
    target: 'API Gateway :3000',
    description: 'Returns gateway health status.',
  },
  {
    key: 'usr_health',
    method: 'GET',
    path: '/health',
    target: 'User Service :3001',
    description: 'Returns User Service health status.',
  },
  {
    key: 'notif_health',
    method: 'GET',
    path: '/health',
    target: 'Notification Svc :3002',
    description: 'Returns Notification Service health status.',
  },
];

export function PlaygroundView({ snapshot }: Props) {
  const [selected, setSelected] = useState<EndpointKey>('post_user');
  const [name, setName] = useState('Maya Patel');
  const [email, setEmail] = useState(`maya.${Math.floor(Math.random() * 900 + 100)}@example.com`);
  const [passwordHash, setPasswordHash] = useState('demo-hash-2026');
  const [lookupId, setLookupId] = useState(snapshot.users[0]?.id ?? '');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ApiResult | null>(null);
  const [copiedMode, setCopiedMode] = useState<'curl' | 'ps' | null>(null);

  const meta = ENDPOINTS.find((e) => e.key === selected)!;

  const runRequest = async () => {
    setRunning(true);
    try {
      let res: ApiResult;
      switch (selected) {
        case 'gw_health':
          res = await msApi.checkGatewayHealth();
          break;
        case 'usr_health':
          res = await msApi.checkUserHealth();
          break;
        case 'notif_health':
          res = await msApi.checkNotificationHealth();
          break;
        case 'get_users':
          res = await msApi.listUsers();
          break;
        case 'get_user_id':
          res = await msApi.getUserById(lookupId.trim() || 'missing-id');
          break;
        case 'get_notifications':
          res = await msApi.getNotifications();
          break;
        case 'post_user':
          res = await msApi.createUser({ name, email, passwordHash });
          break;
      }
      setResult(res);
    } finally {
      setRunning(false);
    }
  };

  const basePort = meta.target.includes('3001')
    ? '3001'
    : meta.target.includes('3002')
      ? '3002'
      : '3000';
  const resolvedPath = selected === 'get_user_id' ? `/users/${lookupId || '<uuid>'}` : meta.path;
  const bodyJson = JSON.stringify({ name, email, passwordHash });

  const curlCmd =
    selected === 'post_user'
      ? `curl -i -X POST http://localhost:3000/users -H "Content-Type: application/json" -d '${bodyJson}'`
      : `curl -i http://localhost:${basePort}${resolvedPath}`;

  const psCmd =
    selected === 'post_user'
      ? `Invoke-WebRequest -Uri http://localhost:3000/users -Method POST -ContentType "application/json" -Body '${bodyJson}' -UseBasicParsing`
      : `Invoke-WebRequest -Uri http://localhost:${basePort}${resolvedPath} -Method GET -UseBasicParsing`;

  const copySnippet = async (mode: 'curl' | 'ps') => {
    try {
      await navigator.clipboard.writeText(mode === 'curl' ? curlCmd : psCmd);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="ms-font-headline text-[24px] leading-[30px] font-semibold text-[#E5E2E0]">
          API Playground
        </h2>
        <p className="mt-1 text-[14px] text-[#D8C3AD]">
          Execute every documented endpoint live and copy matching curl or PowerShell commands for
          local Docker runs.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 ms-surface rounded-lg divide-y divide-[#534434] overflow-hidden">
          {ENDPOINTS.map((ep) => {
            const active = ep.key === selected;
            return (
              <button
                key={ep.key}
                type="button"
                onClick={() => {
                  setSelected(ep.key);
                  setResult(null);
                }}
                className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                  active ? 'bg-[#2A2A29] text-[#E5E2E0]' : 'text-[#D8C3AD] hover:bg-[#20201E]'
                }`}
              >
                <div className="flex items-center gap-2 ms-font-mono text-[12px]">
                  <span className={ep.method === 'POST' ? 'text-[#FFC174]' : 'text-[#4FDBC8]'}>
                    {ep.method}
                  </span>
                  <span className="text-[#E5E2E0]">{ep.path}</span>
                </div>
                <p className="mt-0.5 text-[12px] text-[#A08E7A]">{ep.target}</p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 flex flex-col gap-5">
          <div className="ms-surface rounded-lg p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[14px] ms-font-mono text-[#E5E2E0]">
                  <span className={meta.method === 'POST' ? 'text-[#FFC174]' : 'text-[#4FDBC8]'}>
                    {meta.method}
                  </span>{' '}
                  {resolvedPath}
                </div>
                <p className="mt-1 text-[12px] text-[#D8C3AD]">{meta.description}</p>
              </div>
              <button
                type="button"
                onClick={runRequest}
                disabled={running}
                className="ms-btn-primary inline-flex items-center gap-2 px-4 py-2 text-[13px] font-semibold disabled:opacity-60 rounded whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {running ? 'Sending...' : 'Send Request'}
              </button>
            </div>

            {selected === 'post_user' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name"
                  className="px-3 py-2 text-[13px] bg-[#0E0E0D] border border-[#534434] rounded text-[#E5E2E0] focus:outline-none focus:border-[#FFC174]"
                />
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="px-3 py-2 text-[13px] bg-[#0E0E0D] border border-[#534434] rounded text-[#E5E2E0] focus:outline-none focus:border-[#FFC174]"
                />
                <input
                  value={passwordHash}
                  onChange={(e) => setPasswordHash(e.target.value)}
                  placeholder="passwordHash"
                  className="px-3 py-2 text-[12px] bg-[#0E0E0D] border border-[#534434] rounded text-[#E5E2E0] ms-font-mono focus:outline-none focus:border-[#FFC174]"
                />
              </div>
            )}

            {selected === 'get_user_id' && (
              <input
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
                placeholder="Enter user UUID..."
                className="w-full px-3 py-2 text-[12px] bg-[#0E0E0D] border border-[#534434] rounded text-[#E5E2E0] ms-font-mono focus:outline-none focus:border-[#FFC174]"
              />
            )}

            {result && (
              <div className="border-t border-[#534434] pt-4 flex flex-col gap-2">
                <div className="flex items-center gap-3 ms-font-mono text-[12px] tabular-nums">
                  <span className={result.ok ? 'text-[#34D399]' : 'text-[#FFB4AB]'}>
                    HTTP {result.status}
                  </span>
                  <span className="text-[#A08E7A]">·</span>
                  <span className="text-[#FFC174]">{result.latencyMs} ms</span>
                </div>
                <pre className="p-3 rounded bg-[#0E0E0D] border border-[#534434] ms-font-mono text-[12px] text-[#4FDBC8] overflow-x-auto max-h-72">
                  {JSON.stringify(result.data, null, 2)}
                </pre>
              </div>
            )}
          </div>

          <div className="bg-[#0E0E0D] border border-[#534434] rounded-lg p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-[#D8C3AD]">Local CLI Examples</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copySnippet('curl')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-semibold text-[#E5E2E0] bg-[#20201E] hover:bg-[#2A2A29] border border-[#534434] rounded cursor-pointer"
                >
                  {copiedMode === 'curl' ? (
                    <Check className="w-3 h-3 text-[#34D399]" />
                  ) : (
                    <Copy className="w-3 h-3 text-[#FFC174]" />
                  )}
                  curl
                </button>
                <button
                  type="button"
                  onClick={() => copySnippet('ps')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-semibold text-[#E5E2E0] bg-[#20201E] hover:bg-[#2A2A29] border border-[#534434] rounded cursor-pointer"
                >
                  {copiedMode === 'ps' ? (
                    <Check className="w-3 h-3 text-[#34D399]" />
                  ) : (
                    <Copy className="w-3 h-3 text-[#FFC174]" />
                  )}
                  PowerShell
                </button>
              </div>
            </div>
            <pre className="ms-font-mono text-[12px] text-[#E5E2E0] overflow-x-auto leading-relaxed">
              {curlCmd}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
