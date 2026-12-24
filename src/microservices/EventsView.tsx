import { useState } from 'react';
import type { MsEvent, MsSnapshot } from './types';

interface Props {
  snapshot: MsSnapshot;
}

export function EventsView({ snapshot }: Props) {
  const [filter, setFilter] = useState<'all' | 'delivered' | 'queued' | 'failed'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(snapshot.events[0]?.id ?? null);

  const visible = snapshot.events.filter((e) => filter === 'all' || e.status === filter);
  const selected: MsEvent | undefined =
    visible.find((e) => e.id === selectedId) ?? visible[0];

  const statusColor = (status: MsEvent['status']) => {
    if (status === 'delivered') return 'text-green-400';
    if (status === 'queued') return 'text-amber-400';
    return 'text-red-400';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-100" style={{ fontFamily: 'Outfit, sans-serif' }}>
            NATS Event Stream
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Live asynchronous pub/sub events published on subject <span className="font-mono text-slate-200">user.created</span>.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
          {(['all', 'delivered', 'queued', 'failed'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === opt ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 ms-surface rounded-2xl divide-y divide-slate-800/80 overflow-hidden">
          {visible.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No events match this status filter.
            </div>
          ) : (
            visible.map((evt) => {
              const isSelected = selected?.id === evt.id;
              return (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => setSelectedId(evt.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-slate-800/80' : 'hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span className="text-blue-400">{evt.subject}</span>
                      <span className="text-slate-600">·</span>
                      <span className={`capitalize ${statusColor(evt.status)}`}>{evt.status}</span>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {evt.latencyMs !== null ? `${evt.latencyMs} ms` : 'pending'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-200 truncate">
                    {evt.payload.name} <span className="text-slate-500">({evt.payload.email})</span>
                  </p>
                  <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-500">
                    {new Date(evt.publishedAt).toLocaleString()}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-5 border border-slate-800 rounded-xl bg-slate-950 p-5">
          {selected ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-100" style={{ fontFamily: 'Outfit, sans-serif' }}>
                  Event Inspector
                </h3>
                <p className="mt-0.5 text-xs font-mono text-slate-400">
                  {selected.id} · {selected.subject} ·{' '}
                  <span className={statusColor(selected.status)}>{selected.status}</span>
                </p>
              </div>

              <div>
                <div className="text-xs text-slate-400 mb-1.5">Event JSON Payload</div>
                <pre className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 overflow-x-auto">
                  {JSON.stringify(selected.payload, null, 2)}
                </pre>
              </div>

              <div className="divide-y divide-slate-800/80 text-xs font-mono tabular-nums">
                <div className="py-2 flex justify-between">
                  <span className="text-slate-400">Published</span>
                  <span className="text-slate-200">{new Date(selected.publishedAt).toLocaleTimeString()}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-400">Processed</span>
                  <span className="text-slate-200">
                    {selected.processedAt ? new Date(selected.processedAt).toLocaleTimeString() : 'Waiting in queue'}
                  </span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-400">Delivery latency</span>
                  <span className="text-slate-200">{selected.latencyMs !== null ? `${selected.latencyMs} ms` : '—'}</span>
                </div>
              </div>

              {selected.error && (
                <div className="p-3 rounded-lg bg-red-950/40 border border-red-900/60 text-xs text-red-300">
                  {selected.error}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-400">Select an event to inspect its payload and delivery timing.</p>
          )}
        </div>
      </div>
    </div>
  );
}
