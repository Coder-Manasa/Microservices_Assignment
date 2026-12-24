import { useState } from 'react';
import { Copy, Check, Search, Trash2 } from 'lucide-react';
import { msApi } from './api';
import type { MsSnapshot } from './types';

interface Props {
  snapshot: MsSnapshot;
  onSnapshot: (next: MsSnapshot) => void;
  onOpenCreate: () => void;
}

const SAMPLE_SQL_NOTIFICATIONS = `SELECT id, "userId", type, message, "createdAt"
FROM notifications
ORDER BY "createdAt" DESC
LIMIT 10;`;

const SAMPLE_SQL_USERS = `SELECT id, name, email, "createdAt", "updatedAt"
FROM users
ORDER BY "createdAt" DESC;`;

export function DatabaseView({ snapshot, onSnapshot, onOpenCreate }: Props) {
  const [table, setTable] = useState<'users' | 'notifications'>('users');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const q = query.trim().toLowerCase();
  const filteredUsers = snapshot.users.filter(
    (u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.id.toLowerCase().includes(q)
  );
  const filteredNotifications = snapshot.notifications.filter(
    (n) => !q || n.message.toLowerCase().includes(q) || n.userId.toLowerCase().includes(q) || n.type.toLowerCase().includes(q)
  );

  const sqlText = table === 'users' ? SAMPLE_SQL_USERS : SAMPLE_SQL_NOTIFICATIONS;

  const copySql = async () => {
    try {
      await navigator.clipboard.writeText(sqlText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDeleteUser = async (id: string) => {
    const res = await msApi.deleteUser(id);
    if (res.ok) {
      const fresh = await msApi.getState();
      if (fresh.ok && fresh.data) onSnapshot(fresh.data);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-100" style={{ fontFamily: 'Outfit, sans-serif' }}>
            PostgreSQL Table Explorer
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Inspect the users and notifications tables matching the Prisma schemas in the repository.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setTable('users')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                table === 'users' ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              users ({snapshot.users.length})
            </button>
            <button
              type="button"
              onClick={() => setTable('notifications')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                table === 'notifications' ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              notifications ({snapshot.notifications.length})
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${table}...`}
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 w-56"
            />
          </div>
        </div>
      </div>

      {/* Table container */}
      <div className="ms-surface rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          {table === 'users' ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 bg-slate-950/60">
                  <th className="py-3 px-4">id (UUID)</th>
                  <th className="py-3 px-4">name</th>
                  <th className="py-3 px-4">email (unique)</th>
                  <th className="py-3 px-4">createdAt</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 px-4 text-center text-slate-400">
                      <p>No users match your filter.</p>
                      <button
                        type="button"
                        onClick={onOpenCreate}
                        className="mt-3 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer"
                      >
                        Create First User
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
                        {user.id}
                      </td>
                      <td className="py-3 px-4 text-slate-100 font-medium whitespace-nowrap">{user.name}</td>
                      <td className="py-3 px-4 font-mono text-xs text-blue-300 whitespace-nowrap">{user.email}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
                        {new Date(user.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(user.id)}
                          aria-label={`Delete ${user.name}`}
                          className="p-1.5 text-slate-500 hover:text-red-400 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 bg-slate-950/60">
                  <th className="py-3 px-4">type</th>
                  <th className="py-3 px-4">message</th>
                  <th className="py-3 px-4">userId</th>
                  <th className="py-3 px-4 text-right">createdAt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-sm">
                {filteredNotifications.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 px-4 text-center text-slate-400">
                      No notifications saved yet. Create a user to trigger a user.created event.
                    </td>
                  </tr>
                ) : (
                  filteredNotifications.map((notif) => (
                    <tr key={notif.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-green-400 whitespace-nowrap">
                        {notif.type}
                      </td>
                      <td className="py-3 px-4 text-slate-200">{notif.message}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
                        {notif.userId.slice(0, 12)}…
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-400 text-right whitespace-nowrap">
                        {new Date(notif.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Equivalent SQL query bar */}
      <div className="border border-slate-800 rounded-xl bg-slate-950 p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-medium text-slate-400">
            Equivalent PostgreSQL query ({table === 'users' ? 'users_db' : 'notifications_db'})
          </span>
          <button
            type="button"
            onClick={copySql}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-slate-900 border border-slate-800 rounded-md cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy SQL'}
          </button>
        </div>
        <pre className="text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">{sqlText}</pre>
      </div>
    </div>
  );
}
