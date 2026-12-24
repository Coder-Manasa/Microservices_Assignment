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
  { key: 'post_user', method: 'POST', path: '/users', target: 'API Gateway :3000', description: 'Creates a user and publishes user.created to NATS.' },
  { key: 'get_users', method: 'GET', path: '/users', target: 'API Gateway :3000', description: 'Lists all users stored by User Service.' },
  { key: 'get_user_id', method: 'GET', path: '/users/:id', target: 'API Gateway :3000', description: 'Fetches a single user by UUID (returns 404 if missing).' },
  { key: 'get_notifications', method: 'GET', path: '/notifications', target: 'Notification Svc :3002', description: 'Checks Notification Service and lists stored notifications.' },
  { key: 'gw_health', method: 'GET', path: '/health', target: 'API Gateway :3000', description: 'Returns gateway health status.' },
  { key: 'usr_health', method: 'GET', path: '/health', target: 'User Service :3001', description: 'Returns User Service health status.' },
  { key: 'notif_health', method: 'GET', path: '/health', target: 'Notification Svc :3002', description: 'Returns Notification Service health status.' },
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

  const basePort = meta.target.includes('3001') ? '3001' : meta.target.includes('3002') ? '3002' : '3000';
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
      setTimeout(() => setCopiedMode(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-slate-100" style={{ fontFamily: 'Outfit, sans-serif' }}>
          API Playground
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Execute every documented endpoint live and copy matching curl or PowerShell commands for local Docker runs.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 ms-surface rounded-2xl divide-y divide-slate-800/80 overflow-hidden">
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
                  active ? 'bg-slate-800 text-slate-100' : 'text-slate-300 hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className={ep.method === 'POST' ? 'text-blue-400' : 'text-green-400'}>{ep.method}</span>
                  <span>{ep.path}</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{ep.target}</p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 space-y-5">
          <div className="ms-surface rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-mono text-slate-100">
                  <span className={meta.method === 'POST' ? 'text-blue-400' : 'text-green-400'}>{meta.method}</span>{' '}
                  {resolvedPath}
                </div>
                <p className="mt-1 text-xs text-slate-400">{meta.description}</p>
              </div>
              <button
                type="button"
                onClick={runRequest}
                disabled={running}
                className="ms-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                {running ? 'Sending...' : 'Send Request'}
              </button>
            </div>

            {selected === 'post_user' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name"
                  className="px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-blue-500"
                />
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-blue-500"
                />
                <input
                  value={passwordHash}
                  onChange={(e) => setPasswordHash(e.target.value)}
                  placeholder="passwordHash"
                  className="px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-slate-200 font-mono focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            {selected === 'get_user_id' && (
              <input
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
                placeholder="Enter user UUID..."
                className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-slate-200 font-mono focus:outline-none focus:border-blue-500"
              />
            )}

            {result && (
              <div className="border-t border-slate-800 pt-4 space-y-2">
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                  <span className={result.ok ? 'text-green-400' : 'text-red-400'}>
                    HTTP {result.status}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-300">{result.latencyMs} ms</span>
                </div>
                <pre className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 overflow-x-auto max-h-72">
                  {JSON.stringify(result.data, null, 2)}
                </pre>
              </div>
            )}
          </div>

          <div className="border border-slate-800 rounded-xl bg-slate-950 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">Local CLI Examples</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copySnippet('curl')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 bg-slate-900 border border-slate-800 rounded-md hover:text-white cursor-pointer"
                >
                  {copiedMode === 'curl' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                  curl
                </button>
                <button
                  type="button"
                  onClick={() => copySnippet('ps')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 bg-slate-900 border border-slate-800 rounded-md hover:text-white cursor-pointer"
                >
                  {copiedMode === 'ps' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                  PowerShell
                </button>
              </div>
            </div>
            <pre className="text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">{curlCmd}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
