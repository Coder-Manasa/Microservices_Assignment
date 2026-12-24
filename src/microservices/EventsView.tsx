import { useState } from 'react';
import type { MsEvent, MsSnapshot } from './types';

interface Props {
  snapshot: MsSnapshot;
}

export function EventsView({ snapshot }: Props) {
  const [filter, setFilter] = useState<'all' | 'delivered' | 'queued' | 'failed'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(snapshot.events[0]?.id ?? null);

  const visible = snapshot.events.filter((e) => filter === 'all' || e.status === filter);
  const selected: MsEvent | undefined = visible.find((e) => e.id === selectedId) ?? visible[0];

  const statusColor = (status: MsEvent['status']) => {
    if (status === 'delivered') return 'text-[#34D399]';
    if (status === 'queued') return 'text-[#FBBF24]';
    return 'text-[#FFB4AB]';
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="ms-font-headline text-[24px] leading-[30px] font-semibold text-[#E5E2E0]">
            NATS Event Stream
          </h2>
          <p className="mt-1 text-[14px] text-[#D8C3AD]">
            Live asynchronous pub/sub events published on subject{' '}
            <span className="ms-font-mono text-[#4FDBC8]">user.created</span>.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0E0E0D] border border-[#534434] rounded">
          {(['all', 'delivered', 'queued', 'failed'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className={`px-3 py-1.5 text-[12px] font-semibold rounded capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === opt
                  ? 'bg-[#2A2A29] text-[#4FDBC8] border border-[#534434]'
                  : 'text-[#D8C3AD] hover:text-[#E5E2E0] border border-transparent'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 ms-surface rounded-lg divide-y divide-[#534434] overflow-hidden">
          {visible.length === 0 ? (
            <div className="p-10 text-center text-[14px] text-[#D8C3AD]">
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
                    isSelected ? 'bg-[#2A2A29]' : 'hover:bg-[#20201E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 ms-font-mono text-[12px]">
                      <span className="text-[#4FDBC8]">{evt.subject}</span>
                      <span className="text-[#A08E7A]">·</span>
                      <span className={`capitalize ${statusColor(evt.status)}`}>{evt.status}</span>
                    </div>
                    <span className="ms-font-mono text-[12px] tabular-nums text-[#FFC174]">
                      {evt.latencyMs !== null ? `${evt.latencyMs} ms` : 'pending'}
                    </span>
                  </div>
                  <p className="mt-1 text-[14px] text-[#E5E2E0] truncate">
                    {evt.payload.name}{' '}
                    <span className="text-[#D8C3AD]">({evt.payload.email})</span>
                  </p>
                  <p className="mt-0.5 ms-font-mono tabular-nums text-[12px] text-[#A08E7A]">
                    {new Date(evt.publishedAt).toLocaleString()}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-5 ms-surface rounded-lg p-5">
          {selected ? (
            <div className="flex flex-col gap-4">
              <div>
                <h3 className="ms-font-headline text-[16px] font-semibold text-[#E5E2E0]">
                  Event Inspector
                </h3>
                <p className="mt-0.5 ms-font-mono text-[12px] text-[#D8C3AD]">
                  {selected.id} · <span className="text-[#4FDBC8]">{selected.subject}</span> ·{' '}
                  <span className={statusColor(selected.status)}>{selected.status}</span>
                </p>
              </div>

              <div>
                <div className="text-[12px] font-semibold text-[#D8C3AD] mb-1.5">
                  Event JSON Payload
                </div>
                <pre className="p-3 rounded bg-[#0E0E0D] border border-[#534434] ms-font-mono text-[12px] text-[#4FDBC8] overflow-x-auto">
                  {JSON.stringify(selected.payload, null, 2)}
                </pre>
              </div>

              <div className="divide-y divide-[#534434] ms-font-mono tabular-nums text-[12px]">
                <div className="py-2 flex justify-between">
                  <span className="text-[#D8C3AD]">Published</span>
                  <span className="text-[#E5E2E0]">
                    {new Date(selected.publishedAt).toLocaleTimeString()}
                  </span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-[#D8C3AD]">Processed</span>
                  <span className="text-[#E5E2E0]">
                    {selected.processedAt
                      ? new Date(selected.processedAt).toLocaleTimeString()
                      : 'Waiting in queue'}
                  </span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-[#D8C3AD]">Delivery latency</span>
                  <span className="text-[#FFC174]">
                    {selected.latencyMs !== null ? `${selected.latencyMs} ms` : '—'}
                  </span>
                </div>
              </div>

              {selected.error && (
                <div className="p-3 rounded bg-[#93000A]/30 border border-[#93000A] text-[12px] text-[#FFB4AB]">
                  {selected.error}
                </div>
              )}
            </div>
          ) : (
            <p className="text-[14px] text-[#D8C3AD]">
              Select an event to inspect its payload and delivery timing.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
