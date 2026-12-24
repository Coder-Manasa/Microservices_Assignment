import React, { useMemo, useState } from 'react';
import { RotateCw, Search, Send, Zap } from 'lucide-react';
import { msApi } from './api';
import type { MsEvent, MsEventSubject, MsSnapshot } from './types';

interface Props {
  snapshot: MsSnapshot;
  onSnapshot?: (next: MsSnapshot) => void;
}

type SubjectFilter = 'all' | MsEventSubject;
type StatusFilter = 'all' | 'delivered' | 'queued' | 'failed';

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return `${Math.round(diffMin / 60)}h ago`;
}

function formatClockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString();
}

export function EventsView({ snapshot, onSnapshot }: Props) {
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(snapshot.events[0]?.id ?? null);

  const [customSubject, setCustomSubject] = useState<MsEventSubject>('user.created');
  const [customJson, setCustomJson] = useState(
    JSON.stringify(
      {
        userId: 'usr_manual_01',
        name: 'Smoke Test User',
        email: 'smoke@eventflow.app',
        source: 'nats-console',
      },
      null,
      2
    )
  );
  const [publishing, setPublishing] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [publishFeedback, setPublishFeedback] = useState('');

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.events.filter((evt) => {
      if (subjectFilter !== 'all' && evt.subject !== subjectFilter) return false;
      if (statusFilter !== 'all' && evt.status !== statusFilter) return false;
      if (!q) return true;
      return (
        evt.subject.toLowerCase().includes(q) ||
        (evt.producer ?? '').toLowerCase().includes(q) ||
        evt.id.toLowerCase().includes(q) ||
        evt.status.toLowerCase().includes(q) ||
        JSON.stringify(evt.payload).toLowerCase().includes(q)
      );
    });
  }, [snapshot.events, subjectFilter, statusFilter, search]);

  const selectedEvent: MsEvent | null =
    filteredEvents.find((e) => e.id === selectedId) ?? filteredEvents[0] ?? null;

  const subjectTabs: Array<{ id: SubjectFilter; label: string }> = [
    { id: 'all', label: 'All Subjects' },
    { id: 'user.created', label: 'user.created' },
    { id: 'notification.dispatched', label: 'notification.dispatched' },
    { id: 'user.deleted', label: 'user.deleted' },
  ];

  const subjectColor = (subject: MsEventSubject) => {
    if (subject === 'user.deleted') return 'text-[#FFB4AB]';
    if (subject === 'notification.dispatched') return 'text-[#8FD5FF]';
    return 'text-[#4FDBC8]';
  };

  const statusColor = (status: MsEvent['status']) => {
    if (status === 'delivered') return 'text-[#34D399]';
    if (status === 'queued') return 'text-[#FBBF24]';
    return 'text-[#FFB4AB]';
  };

  const handleReplay = async (evt: MsEvent) => {
    setReplaying(true);
    setPublishError('');
    try {
      const res = await msApi.publishEvent({
        subject: evt.subject,
        payload: evt.payload,
        replayedFromId: evt.id,
      });
      if (res.data?.snapshot && onSnapshot) {
        onSnapshot(res.data.snapshot);
      }
      if (res.ok && res.data?.event) {
        setSelectedId(res.data.event.id);
        setPublishFeedback(`Replayed ${evt.id} → ${res.data.event.subject}`);
        setTimeout(() => setPublishFeedback(''), 2500);
      } else {
        setPublishError('NATS broker unavailable — could not replay event.');
      }
    } finally {
      setReplaying(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishError('');
    setPublishFeedback('');
    let parsed: Record<string, unknown>;
    try {
      const raw = JSON.parse(customJson);
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        setPublishError('Payload must be a JSON object.');
        return;
      }
      parsed = raw as Record<string, unknown>;
    } catch {
      setPublishError('Invalid JSON payload syntax.');
      return;
    }

    setPublishing(true);
    try {
      const res = await msApi.publishEvent({ subject: customSubject, payload: parsed });
      if (res.data?.snapshot && onSnapshot) {
        onSnapshot(res.data.snapshot);
      }
      if (res.ok && res.data?.event) {
        setSelectedId(res.data.event.id);
        setPublishFeedback(`Published to ${customSubject}`);
        setTimeout(() => setPublishFeedback(''), 2500);
      } else {
        setPublishError('NATS broker unavailable — message recorded as failed.');
      }
    } finally {
      setPublishing(false);
    }
  };

  const queuedCount = snapshot.services.natsBroker.queuedCount;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="ms-font-headline text-[24px] leading-[30px] font-semibold text-[#E5E2E0]">
            NATS JetStream Events
          </h1>
          <p className="text-[14px] text-[#D8C3AD] max-w-prose">
            Stream EVENTFLOW_JS on nats://broker:4222. Inspect payloads, replay deliveries, or
            publish directly to a subject.
          </p>
        </div>

        <span className="ms-font-mono text-[12px] text-[#4FDBC8] tabular-nums">
          {snapshot.events.length} total messages · {queuedCount} queued
        </span>
      </section>

      {/* Filter Row: Subject Tabs + Status Chips + Payload Search */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {subjectTabs.map((tab) => {
            const active = subjectFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubjectFilter(tab.id)}
                className={`px-3 py-1.5 rounded border ms-font-mono text-[12px] transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#2A2A29] border-[#4FDBC8] text-[#4FDBC8]'
                    : 'bg-[#1C1C1A] border-[#534434] text-[#D8C3AD] hover:text-[#E5E2E0]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-0.5 bg-[#0E0E0D] border border-[#534434] rounded">
            {(['all', 'delivered', 'queued', 'failed'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setStatusFilter(opt)}
                className={`px-2.5 py-1 text-[12px] font-semibold rounded capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === opt
                    ? 'bg-[#2A2A29] text-[#FFC174]'
                    : 'text-[#D8C3AD] hover:text-[#E5E2E0]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-56">
            <Search
              className="w-4 h-4 text-[#A08E7A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden={true}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter payloads..."
              aria-label="Filter NATS events"
              className="w-full pl-9 pr-3 py-1.5 rounded bg-[#0E0E0D] border border-[#534434] text-[#E5E2E0] placeholder:text-[#A08E7A] text-[13px] focus:outline-none focus:border-[#4FDBC8]"
            />
          </div>
        </div>
      </section>

      {/* Main Split: Event Stream + Inspector & Publisher */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 ms-surface rounded-lg overflow-hidden">
          {filteredEvents.length === 0 ? (
            <div className="p-10 flex flex-col items-center gap-2 text-center">
              <Zap className="w-7 h-7 text-[#A08E7A]" aria-hidden={true} />
              <p className="text-[14px] text-[#D8C3AD]">
                No JetStream messages match your filter.
              </p>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-[#534434]">
              {filteredEvents.map((evt, idx) => {
                const isSelected = selectedEvent?.id === evt.id;
                const seq = evt.seq ?? Math.max(1, snapshot.events.length - idx);
                const producer =
                  evt.producer ??
                  (evt.subject === 'notification.dispatched'
                    ? 'notification-service'
                    : 'user-service');
                const consumer =
                  evt.consumer ??
                  (evt.subject === 'notification.dispatched'
                    ? 'audit-log'
                    : 'notification-service');

                return (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => setSelectedId(evt.id)}
                    className={`w-full text-left px-5 py-4 flex items-start justify-between gap-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#2A2A29]' : 'hover:bg-[#20201E]'
                    }`}
                  >
                    <div className="min-w-0 flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`ms-font-mono text-[13px] font-semibold ${subjectColor(evt.subject)}`}
                        >
                          {evt.subject}
                        </span>
                        <span className="ms-font-mono text-[12px] text-[#A08E7A] tabular-nums">
                          seq #{seq}
                        </span>
                        <span className={`ms-font-mono text-[12px] capitalize ${statusColor(evt.status)}`}>
                          · {evt.status}
                        </span>
                        {evt.replayedFromId && (
                          <span className="ms-font-mono text-[12px] text-[#FFC174]">
                            · replay of {evt.replayedFromId}
                          </span>
                        )}
                      </div>
                      <div className="ms-font-mono text-[12px] text-[#D8C3AD] truncate">
                        {producer} → {consumer}
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex flex-col gap-0.5">
                      <span className="ms-font-mono text-[12px] text-[#E5E2E0] tabular-nums">
                        {evt.latencyMs !== null ? `${evt.latencyMs.toFixed(1)} ms ack` : 'pending'}
                      </span>
                      <span className="ms-font-mono text-[12px] text-[#D8C3AD] tabular-nums">
                        {formatRelativeTime(evt.publishedAt)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="xl:col-span-5 flex flex-col gap-6">
          {/* Selected Event Payload Inspector */}
          <div className="ms-surface rounded-lg p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#534434]">
              <div className="min-w-0">
                <h2 className="ms-font-headline text-[18px] font-semibold text-[#E5E2E0]">
                  Message Payload
                </h2>
                <p className="ms-font-mono text-[12px] text-[#4FDBC8] truncate">
                  {selectedEvent
                    ? `${selectedEvent.id} · ${formatClockTime(selectedEvent.publishedAt)}`
                    : 'None selected'}
                </p>
              </div>
              {selectedEvent && (
                <button
                  type="button"
                  disabled={replaying}
                  onClick={() => handleReplay(selectedEvent)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#20201E] border border-[#534434] hover:border-[#4FDBC8] disabled:opacity-60 text-[#E5E2E0] text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCw
                    className={`w-3.5 h-3.5 text-[#4FDBC8] ${replaying ? 'animate-spin' : ''}`}
                    aria-hidden={true}
                  />
                  <span>{replaying ? 'Replaying...' : 'Replay Event'}</span>
                </button>
              )}
            </div>

            {selectedEvent ? (
              <>
                <pre className="p-4 rounded bg-[#0E0E0D] border border-[#534434] ms-font-mono text-[12px] text-[#E5E2E0] overflow-x-auto leading-relaxed">
                  {JSON.stringify(selectedEvent.payload, null, 2)}
                </pre>
                {selectedEvent.error && (
                  <div className="p-3 rounded bg-[#93000A]/30 border border-[#93000A] text-[12px] text-[#FFB4AB]">
                    {selectedEvent.error}
                  </div>
                )}
              </>
            ) : (
              <p className="text-[14px] text-[#D8C3AD]">
                Select a message from the stream to inspect its JSON body.
              </p>
            )}
          </div>

          {/* Publish Custom Event */}
          <form onSubmit={handlePublish} className="ms-surface rounded-lg p-5 flex flex-col gap-3">
            <h2 className="ms-font-headline text-[18px] font-semibold text-[#E5E2E0]">
              Publish to Subject
            </h2>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="nats-subject-select"
                className="text-[12px] font-semibold text-[#D8C3AD]"
              >
                Subject
              </label>
              <select
                id="nats-subject-select"
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value as MsEventSubject)}
                className="w-full px-3 py-2 rounded bg-[#0E0E0D] border border-[#534434] text-[#E5E2E0] ms-font-mono text-[12px] focus:outline-none focus:border-[#4FDBC8]"
              >
                <option value="user.created">user.created</option>
                <option value="notification.dispatched">notification.dispatched</option>
                <option value="user.deleted">user.deleted</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="nats-payload-json"
                className="text-[12px] font-semibold text-[#D8C3AD]"
              >
                JSON Payload
              </label>
              <textarea
                id="nats-payload-json"
                rows={5}
                value={customJson}
                onChange={(e) => setCustomJson(e.target.value)}
                className="w-full p-3 rounded bg-[#0E0E0D] border border-[#534434] text-[#E5E2E0] ms-font-mono text-[12px] focus:outline-none focus:border-[#4FDBC8] resize-y"
              />
            </div>

            {publishError && <p className="text-[13px] text-[#FFB4AB]">{publishError}</p>}
            {publishFeedback && (
              <p className="ms-font-mono text-[12px] text-[#34D399]">{publishFeedback}</p>
            )}

            <button
              type="submit"
              disabled={publishing}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-[#04B4A2] text-[#003F38] hover:bg-[#4FDBC8] disabled:opacity-60 text-[13px] font-semibold transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden={true} />
              <span>{publishing ? 'Publishing...' : 'Publish Event'}</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
