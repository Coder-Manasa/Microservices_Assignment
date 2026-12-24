import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Download,
  MessageSquare,
  Plus,
  Route,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { Trip } from '../types';
import { formatCurrency, formatShortDate } from '../lib/dateUtils';
import { markTripCompleted, removeTrip, updateTripProgress } from '../lib/db';
import {
  getChecklistCategoryTextColor,
  getDayPalette,
  getStopStyle,
} from '../lib/itineraryTheme';
import { StopCategoryIcon } from './StopCategoryIcon';
import { TripsOrbitGraphic } from './CockpitGraphics';

interface TripsLibraryViewProps {
  trips: Trip[];
  selectedTripId: string | null;
  onSelectTrip: (id: string | null) => void;
  onPlanNew: () => void;
  onAskAboutTrip: (prompt: string) => void;
  onError: (msg: string) => void;
}

export function TripsLibraryView({
  trips,
  selectedTripId,
  onSelectTrip,
  onPlanNew,
  onAskAboutTrip,
  onError,
}: TripsLibraryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trips.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.origin.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q) ||
        t.vehicleMode.toLowerCase().includes(q)
      );
    });
  }, [trips, search, statusFilter]);

  const activeTrip = trips.find((t) => t.id === selectedTripId) || filtered[0] || null;

  const handleToggleChecklist = async (trip: Trip, itemId: string) => {
    if (trip.status === 'completed') return;
    setBusyId(trip.id);
    try {
      const nextChecklist = trip.checklist.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item
      );
      await updateTripProgress(trip.id, nextChecklist, trip.itineraryDays);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update checklist.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleStop = async (trip: Trip, dayNumber: number, stopIdx: number) => {
    if (trip.status === 'completed') return;
    setBusyId(trip.id);
    try {
      const nextDays = trip.itineraryDays.map((day) => {
        if (day.day !== dayNumber) return day;
        return {
          ...day,
          stops: day.stops.map((s, idx) =>
            idx === stopIdx ? { ...s, completed: !s.completed } : s
          ),
        };
      });
      await updateTripProgress(trip.id, trip.checklist, nextDays);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update stop status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleComplete = async (trip: Trip) => {
    setBusyId(trip.id);
    try {
      await markTripCompleted(trip.id);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not mark trip completed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (trip: Trip) => {
    setBusyId(trip.id);
    try {
      await removeTrip(trip.id);
      if (selectedTripId === trip.id) {
        onSelectTrip(null);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete trip.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportMarkdown = (trip: Trip) => {
    const lines = [
      `# ${trip.title}`,
      `${trip.origin} to ${trip.destination} | ${trip.days} days | ${trip.travelers} travelers | ${trip.vehicleMode}`,
      `Distance: ${trip.totalDistance} | Drive time: ${trip.estimatedDuration} | Budget: ${formatCurrency(trip.estimatedBudget, trip.currency)}`,
      '',
      trip.summary,
      '',
      '## Itinerary',
      ...trip.itineraryDays.flatMap((d) => [
        `### Day ${d.day}: ${d.theme}`,
        ...d.stops.map(
          (s) => `- **${s.time} — ${s.name}** (${s.category}): ${s.description}`
        ),
        '',
      ]),
      '## Checklist',
      ...trip.checklist.map((c) => `- [${c.done ? 'x' : ' '}] ${c.label} (${c.category})`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${trip.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (trips.length === 0) {
    return (
      <div className="bg-cyber-card border border-[#185142] rounded-2xl p-12 text-center space-y-4 card-3d">
        <TripsOrbitGraphic className="w-28 h-20 mx-auto animate-float-gentle" />
        <div>
          <h2 className="font-display text-lg font-semibold text-[#E6FFF4]">No saved trips yet</h2>
          <p className="text-sm text-[#7FB6A4] mt-1">
            Generate your first itinerary in the AI Trip Planner to store it here.
          </p>
        </div>
        <button
          type="button"
          onClick={onPlanNew}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-mint-btn rounded-full whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Plan New Trip</span>
        </button>
      </div>
    );
  }

  const activeChecklistDone = activeTrip ? activeTrip.checklist.filter((c) => c.done).length : 0;
  const activeChecklistPct =
    activeTrip && activeTrip.checklist.length > 0
      ? Math.round((activeChecklistDone / activeTrip.checklist.length) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-cyber-card border border-[#185142] rounded-full w-fit">
          {(['all', 'upcoming', 'completed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-4 py-1.5 text-xs font-semibold rounded-full capitalize transition-colors whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-mint-btn text-[#003825]'
                  : 'text-[#7FB6A4] hover:text-[#E6FFF4]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#7FB6A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search routes or vehicles..."
            className="w-full pl-9 pr-3.5 py-2 text-sm cockpit-input rounded-full"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Trip List */}
        <div className="lg:col-span-4 bg-cyber-card border border-[#185142] rounded-2xl divide-y divide-[#185142]/70 overflow-hidden card-3d">
          {filtered.length === 0 ? (
            <p className="p-6 text-sm text-[#7FB6A4] text-center">No matching trips found.</p>
          ) : (
            filtered.map((trip) => {
              const selected = activeTrip?.id === trip.id;
              const doneCount = trip.checklist.filter((c) => c.done).length;
              return (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => onSelectTrip(trip.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    selected ? 'bg-grad-emerald/60' : 'hover:bg-[#00251C]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[#E6FFF4] leading-snug">{trip.title}</p>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        trip.status === 'completed' ? 'text-[#00FEB4]' : 'text-[#6CD3F7]'
                      }`}
                    >
                      {trip.status === 'completed' ? 'Done' : 'Upcoming'}
                    </span>
                  </div>
                  <p className="text-xs text-[#7FB6A4] mt-1">
                    {trip.origin} → {trip.destination} · {trip.vehicleMode}
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-2 text-xs font-mono tabular-nums text-[#C1FAE6]">
                    <span>
                      {trip.days}d · {formatCurrency(trip.estimatedBudget, trip.currency)}
                    </span>
                    <span>
                      {doneCount}/{trip.checklist.length} ready
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Active Trip Detail */}
        {activeTrip && (
          <div className="lg:col-span-8 space-y-6 animate-card-enter">
            <div className="rounded-2xl overflow-hidden border border-[#185142] bg-cyber-card card-3d">
              <div className="bg-grad-emerald cockpit-shimmer p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-xs text-[#00FEB4] font-medium flex items-center gap-2 flex-wrap">
                      <span>{activeTrip.origin} → {activeTrip.destination}</span>
                      <span aria-hidden="true">·</span>
                      <span>Starts {formatShortDate(activeTrip.startDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeTrip.vehicleMode}</span>
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#E6FFF4] leading-tight">
                      {activeTrip.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onAskAboutTrip(
                          `Review my saved trip "${activeTrip.title}" (${activeTrip.origin} to ${activeTrip.destination}, ${activeTrip.days} days, ${activeTrip.vehicleMode}). Are any of my saved documents expiring before or during this trip, and what should I double-check?`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#E6FFF4] bg-[#001711]/55 border border-[#00E29F]/30 rounded-full hover:bg-[#001711]/80 whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Check Readiness</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportMarkdown(activeTrip)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#E6FFF4] bg-[#001711]/55 border border-[#00E29F]/30 rounded-full hover:bg-[#001711]/80 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export</span>
                    </button>
                    {activeTrip.status === 'upcoming' && (
                      <button
                        type="button"
                        disabled={busyId === activeTrip.id}
                        onClick={() => handleComplete(activeTrip)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-mint-btn rounded-full whitespace-nowrap disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Complete</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === activeTrip.id}
                      onClick={() => handleDelete(activeTrip)}
                      aria-label="Delete trip"
                      className="p-2 text-[#FFEFEF] bg-rose-btn rounded-full transition-colors disabled:opacity-60"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-sm text-[#C8FFE1]/95 leading-relaxed">{activeTrip.summary}</p>
              </div>

              <div className="p-5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl bg-grad-emerald/70 border border-[#00E29F]/25 p-3.5 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-mint-btn text-[#003825] flex items-center justify-center shrink-0">
                      <Route className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs text-[#C8FFE1]/80">Distance</p>
                      <p className="font-mono tabular-nums text-sm font-semibold text-[#E6FFF4]">
                        {activeTrip.totalDistance}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-grad-cyan p-3.5 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#6CD3F7] text-[#002430] flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs text-[#E2F6FF]/80">Drive time</p>
                      <p className="font-mono tabular-nums text-sm font-semibold text-[#E6FFF4]">
                        {activeTrip.estimatedDuration}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-grad-rose p-3.5 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#FFEFEF] text-[#920028] flex items-center justify-center shrink-0">
                      <Wallet className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs text-[#FFEFEF]/80">Budget</p>
                      <p className="font-mono tabular-nums text-sm font-semibold text-[#FFEFEF]">
                        {formatCurrency(activeTrip.estimatedBudget, activeTrip.currency)}
                      </p>
                    </div>
                  </div>
                </div>

                {activeTrip.status === 'completed' && (
                  <p className="text-xs text-[#00FEB4] bg-[#00251C] border border-[#00E29F]/30 rounded-lg px-3 py-2">
                    This trip is marked completed and locked as read-only.
                  </p>
                )}
              </div>
            </div>

            {/* Day-by-Day Timeline */}
            <div className="space-y-5">
              {activeTrip.itineraryDays.map((day) => {
                const palette = getDayPalette(day.day);
                const daySubtotal = day.stops.reduce((sum, s) => sum + (Number(s.estimatedCost) || 0), 0);
                return (
                  <div
                    key={day.day}
                    className={`rounded-2xl overflow-hidden border ${palette.border} bg-cyber-card card-3d`}
                  >
                    <div
                      className={`bg-gradient-to-r ${palette.headerGradient} px-6 py-4 text-[#E6FFF4] flex flex-wrap items-center justify-between gap-2`}
                    >
                      <div>
                        <p className="text-xs text-[#E6FFF4]/80 font-mono tabular-nums">
                          Day {day.day} · {day.stops.length} stops
                        </p>
                        <h3 className="font-display text-lg font-semibold leading-snug">
                          {day.theme}
                        </h3>
                      </div>
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#E6FFF4] bg-[#00110C]/40 border border-white/20 rounded-full px-3.5 py-1.5 shrink-0">
                        Est. {formatCurrency(daySubtotal, activeTrip.currency)}
                      </span>
                    </div>

                    <div className="p-6">
                      <div className="relative space-y-4">
                        {day.stops.length > 1 && (
                          <div
                            aria-hidden="true"
                            className={`absolute left-[15px] top-4 bottom-4 w-0.5 ${palette.line}`}
                          />
                        )}
                        {day.stops.map((stop, idx) => {
                          const stopStyle = getStopStyle(stop.category);
                          return (
                            <div key={idx} className="relative flex items-start gap-3.5">
                              <button
                                type="button"
                                disabled={activeTrip.status === 'completed' || busyId === activeTrip.id}
                                onClick={() => handleToggleStop(activeTrip, day.day, idx)}
                                aria-label={`Toggle stop ${stop.name}`}
                                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors disabled:opacity-70 ${
                                  stop.completed ? 'bg-[#00FEB4] text-[#003825]' : stopStyle.iconBg
                                }`}
                              >
                                {stop.completed ? (
                                  <Check className="w-4 h-4" strokeWidth={2.75} />
                                ) : (
                                  <StopCategoryIcon categoryKey={stopStyle.key} />
                                )}
                              </button>

                              <div className="flex-1 min-w-0">
                                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                                  <div className="min-w-0">
                                    <p
                                      className={`text-sm font-semibold ${
                                        stop.completed ? 'line-through text-[#7FB6A4]/60' : 'text-[#E6FFF4]'
                                      }`}
                                    >
                                      {stop.name}
                                    </p>
                                    <p className="text-xs flex items-center gap-2 flex-wrap mt-0.5">
                                      <span className="font-mono tabular-nums text-[#7FB6A4]">
                                        {stop.time}
                                      </span>
                                      <span aria-hidden="true" className="text-[#185142]">·</span>
                                      <span className={`font-medium ${stopStyle.labelText}`}>
                                        {stop.category}
                                      </span>
                                    </p>
                                  </div>
                                  <span
                                    className={`text-xs font-mono tabular-nums font-semibold shrink-0 ${
                                      stop.estimatedCost > 0 ? stopStyle.costText : 'text-[#00FEB4]'
                                    }`}
                                  >
                                    {stop.estimatedCost > 0
                                      ? formatCurrency(stop.estimatedCost, activeTrip.currency)
                                      : 'Free'}
                                  </span>
                                </div>
                                <p className="text-xs sm:text-sm text-[#9bd1be] mt-1 leading-relaxed">
                                  {stop.description}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Checklist */}
            <div className="bg-cyber-card border border-[#185142] rounded-2xl overflow-hidden card-3d">
              <div className="bg-grad-cyan px-6 py-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-[#E6FFF4]">
                    Trip checklist
                  </h3>
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#00FEB4]">
                    {activeChecklistDone}/{activeTrip.checklist.length} checked
                  </span>
                </div>
                <div className="h-2 w-full bg-[#001711]/55 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#00FEB4] transition-all duration-200"
                    style={{ width: `${activeChecklistPct}%` }}
                  />
                </div>
              </div>
              <div className="p-6 divide-y divide-[#185142]/70">
                {activeTrip.checklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={activeTrip.status === 'completed' || busyId === activeTrip.id}
                    onClick={() => handleToggleChecklist(activeTrip, item.id)}
                    className="w-full py-2.5 first:pt-0 last:pb-0 flex items-start gap-3 text-left disabled:opacity-70"
                  >
                    <span
                      className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        item.done
                          ? 'bg-[#00FEB4] border-[#00FEB4] text-[#003825]'
                          : 'bg-[#00251C] border-[#185142]'
                      }`}
                    >
                      {item.done && <Check className="w-3 h-3" strokeWidth={2.75} />}
                    </span>
                    <div>
                      <p
                        className={`text-sm ${
                          item.done ? 'line-through text-[#7FB6A4]/60' : 'text-[#E6FFF4]'
                        }`}
                      >
                        {item.label}
                      </p>
                      <p className={`text-xs font-medium ${getChecklistCategoryTextColor(item.category)}`}>
                        {item.category}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
