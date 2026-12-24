import { useState } from 'react';
import { Check, Copy, Search, Trash2 } from 'lucide-react';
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
    (u) =>
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.id.toLowerCase().includes(q)
  );
  const filteredNotifications = snapshot.notifications.filter(
    (n) =>
      !q ||
      n.message.toLowerCase().includes(q) ||
      n.userId.toLowerCase().includes(q) ||
      n.type.toLowerCase().includes(q)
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="ms-font-headline text-[24px] leading-[30px] font-semibold text-[#E5E2E0]">
            PostgreSQL Table Explorer
          </h2>
          <p className="mt-1 text-[14px] text-[#D8C3AD]">
            Inspect the users and notifications tables matching the Prisma schemas in the
            repository.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-[#0E0E0D] border border-[#534434] rounded">
            <button
              type="button"
              onClick={() => setTable('users')}
              className={`px-3 py-1.5 text-[12px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                table === 'users'
                  ? 'bg-[#2A2A29] text-[#FFC174] border border-[#534434]'
                  : 'text-[#D8C3AD] hover:text-[#E5E2E0] border border-transparent'
              }`}
            >
              users ({snapshot.users.length})
            </button>
            <button
              type="button"
              onClick={() => setTable('notifications')}
              className={`px-3 py-1.5 text-[12px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                table === 'notifications'
                  ? 'bg-[#2A2A29] text-[#8FD5FF] border border-[#534434]'
                  : 'text-[#D8C3AD] hover:text-[#E5E2E0] border border-transparent'
              }`}
            >
              notifications ({snapshot.notifications.length})
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#A08E7A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${table}...`}
              className="pl-8 pr-3 py-1.5 text-[13px] bg-[#0E0E0D] border border-[#534434] rounded text-[#E5E2E0] placeholder:text-[#A08E7A] focus:outline-none focus:border-[#FFC174] w-56"
            />
          </div>
        </div>
      </div>

      <div className="ms-surface rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          {table === 'users' ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#534434] text-[12px] font-semibold text-[#D8C3AD] bg-[#0E0E0D]">
                  <th className="py-3 px-4">id (UUID)</th>
                  <th className="py-3 px-4">name</th>
                  <th className="py-3 px-4">email (unique)</th>
                  <th className="py-3 px-4">createdAt</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#534434] text-[14px]">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 px-4 text-center text-[#D8C3AD]">
                      <p>No users match your filter.</p>
                      <button
                        type="button"
                        onClick={onOpenCreate}
                        className="mt-3 ms-btn-primary px-4 py-2 text-[13px] font-semibold rounded cursor-pointer"
                      >
                        Create First User
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-[#20201E] transition-colors">
                      <td className="py-3 px-4 ms-font-mono tabular-nums text-[12px] text-[#D8C3AD] whitespace-nowrap">
                        {user.id}
                      </td>
                      <td className="py-3 px-4 text-[#E5E2E0] font-semibold whitespace-nowrap">
                        {user.name}
                      </td>
                      <td className="py-3 px-4 ms-font-mono text-[12px] text-[#8FD5FF] whitespace-nowrap">
                        {user.email}
                      </td>
                      <td className="py-3 px-4 ms-font-mono tabular-nums text-[12px] text-[#D8C3AD] whitespace-nowrap">
                        {new Date(user.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(user.id)}
                          aria-label={`Delete ${user.name}`}
                          className="p-1.5 text-[#A08E7A] hover:text-[#FFB4AB] rounded transition-colors cursor-pointer"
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
                <tr className="border-b border-[#534434] text-[12px] font-semibold text-[#D8C3AD] bg-[#0E0E0D]">
                  <th className="py-3 px-4">type</th>
                  <th className="py-3 px-4">message</th>
                  <th className="py-3 px-4">userId</th>
                  <th className="py-3 px-4 text-right">createdAt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#534434] text-[14px]">
                {filteredNotifications.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 px-4 text-center text-[#D8C3AD]">
                      No notifications saved yet. Create a user to trigger a user.created event.
                    </td>
                  </tr>
                ) : (
                  filteredNotifications.map((notif) => (
                    <tr key={notif.id} className="hover:bg-[#20201E] transition-colors">
                      <td className="py-3 px-4 ms-font-mono text-[12px] text-[#34D399] whitespace-nowrap">
                        {notif.type}
                      </td>
                      <td className="py-3 px-4 text-[#E5E2E0]">{notif.message}</td>
                      <td className="py-3 px-4 ms-font-mono tabular-nums text-[12px] text-[#8FD5FF] whitespace-nowrap">
                        {notif.userId.slice(0, 12)}…
                      </td>
                      <td className="py-3 px-4 ms-font-mono tabular-nums text-[12px] text-[#D8C3AD] text-right whitespace-nowrap">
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

      <div className="bg-[#0E0E0D] border border-[#534434] rounded-lg p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[12px] font-semibold text-[#D8C3AD]">
            Equivalent PostgreSQL query ({table === 'users' ? 'users_db' : 'notifications_db'})
          </span>
          <button
            type="button"
            onClick={copySql}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-semibold text-[#E5E2E0] bg-[#20201E] hover:bg-[#2A2A29] border border-[#534434] rounded cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#34D399]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#FFC174]" />
            )}
            {copied ? 'Copied' : 'Copy SQL'}
          </button>
        </div>
        <pre className="ms-font-mono text-[12px] text-[#8FD5FF] overflow-x-auto leading-relaxed">
          {sqlText}
        </pre>
      </div>
    </div>
  );
}
