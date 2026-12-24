import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCheck,
  MessageSquare,
  RotateCcw,
  ArrowRight,
} from 'lucide-react';
import type { ActiveView, AppNotification } from '../types';
import { AlertRadarGraphic } from './CockpitGraphics';

interface NotificationsViewProps {
  notifications: AppNotification[];
  dismissedIds: Set<string>;
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
  onRestoreAll: () => void;
  onNavigate: (view: ActiveView, targetId?: string) => void;
  onAskAssistant: (prompt: string) => void;
}

export function NotificationsView({
  notifications,
  dismissedIds,
  onDismiss,
  onDismissAll,
  onRestoreAll,
  onNavigate,
  onAskAssistant,
}: NotificationsViewProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'service' | 'document' | 'trip'>('all');
  const [showDismissed, setShowDismissed] = useState(false);

  const visible = useMemo(() => {
    return notifications.filter((n) => {
      const isDismissed = dismissedIds.has(n.id);
      if (!showDismissed && isDismissed) return false;
      if (typeFilter !== 'all' && n.type !== typeFilter) return false;
      return true;
    });
  }, [notifications, dismissedIds, typeFilter, showDismissed]);

  const activeCount = notifications.filter((n) => !dismissedIds.has(n.id)).length;
  const expiredCount = notifications.filter(
    (n) => !dismissedIds.has(n.id) && n.severity === 'expired'
  ).length;
  const expiringCount = notifications.filter(
    (n) => !dismissedIds.has(n.id) && n.severity === 'expiring'
  ).length;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-grad-rose cockpit-shimmer border border-[#FF8890]/25 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 card-3d">
        <div className="flex items-center gap-4 min-w-0">
          <AlertRadarGraphic className="w-20 h-16 shrink-0 hidden sm:block" />
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FFEFEF]">
              Notifications & Alerts
            </h2>
            <p className="text-sm text-[#FFEFEF]/85 mt-0.5">
              Automated reminders generated from vehicle service dates, document expiries, and upcoming trips.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {dismissedIds.size > 0 && (
            <button
              type="button"
              onClick={onRestoreAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FFEFEF] bg-[#00110C]/45 border border-white/25 rounded-full hover:bg-[#00110C]/70 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore dismissed</span>
            </button>
          )}
          {activeCount > 0 && (
            <button
              type="button"
              onClick={onDismissAll}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white text-[#920028] rounded-full hover:bg-[#FFEFEF] whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark all read</span>
            </button>
          )}
        </div>
      </div>

      {/* Signature Counts Row */}
      <div className="grid grid-cols-3 gap-4">
        <div className="card-3d bg-grad-emerald border border-[#00E29F]/25 rounded-xl p-5">
          <p className="text-xs font-semibold text-[#C8FFE1]/85">Active alerts</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#E6FFF4] mt-1">
            {activeCount}
          </p>
        </div>
        <div className="card-3d bg-grad-rose border border-[#FF8890]/25 rounded-xl p-5">
          <p className="text-xs font-semibold text-[#FFEFEF]/85">Expired / Overdue</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#FFEFEF] mt-1">
            {expiredCount}
          </p>
        </div>
        <div className="card-3d bg-grad-cyan border border-[#6CD3F7]/25 rounded-xl p-5">
          <p className="text-xs font-semibold text-[#E2F6FF]/85">Expiring within 30d</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#E6FFF4] mt-1">
            {expiringCount}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-cyber-card border border-[#185142] rounded-full w-fit">
          {(
            [
              ['all', 'All'],
              ['service', 'Services'],
              ['document', 'Documents'],
              ['trip', 'Trips'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setTypeFilter(val)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
                typeFilter === val
                  ? 'bg-mint-btn text-[#003825]'
                  : 'text-[#7FB6A4] hover:text-[#E6FFF4]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#C1FAE6] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showDismissed}
            onChange={(e) => setShowDismissed(e.target.checked)}
            className="rounded border-[#185142] bg-[#00251C] text-[#00FEB4] focus:ring-[#00FEB4]"
          />
          <span>Show dismissed ({dismissedIds.size})</span>
        </label>
      </div>

      {/* Alerts List */}
      {visible.length === 0 ? (
        <div className="bg-cyber-card border border-[#185142] rounded-2xl p-12 text-center space-y-3 card-3d">
          <AlertRadarGraphic className="w-24 h-20 mx-auto" />
          <h3 className="font-display text-lg font-semibold text-[#E6FFF4]">All caught up</h3>
          <p className="text-sm text-[#7FB6A4] max-w-md mx-auto">
            No pending alerts match your filter. Add service logs or document expiry dates to receive automatic reminders here.
          </p>
        </div>
      ) : (
        <div className="bg-cyber-card border border-[#185142] rounded-2xl divide-y divide-[#185142]/70 overflow-hidden card-3d">
          {visible.map((alert) => {
            const isDismissed = dismissedIds.has(alert.id);
            const isExpired = alert.severity === 'expired';
            const isExpiring = alert.severity === 'expiring';

            return (
              <div
                key={alert.id}
                className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isDismissed ? 'opacity-55' : ''
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {alert.type === 'trip' ? (
                    <Calendar className="w-4 h-4 mt-1 text-[#00FEB4] shrink-0" />
                  ) : (
                    <AlertTriangle
                      className={`w-4 h-4 mt-1 shrink-0 ${
                        isExpired ? 'text-[#FF8890]' : isExpiring ? 'text-[#6CD3F7]' : 'text-[#00FEB4]'
                      }`}
                    />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-[#E6FFF4]">{alert.title}</p>
                      <span
                        className={`text-xs font-semibold font-mono tabular-nums ${
                          isExpired
                            ? 'text-[#FF8890]'
                            : isExpiring
                            ? 'text-[#6CD3F7]'
                            : 'text-[#00FEB4]'
                        }`}
                      >
                        {alert.daysLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#7FB6A4]">
                      {alert.type === 'service'
                        ? 'Service'
                        : alert.type === 'document'
                        ? 'Document'
                        : 'Trip'}{' '}
                      · {alert.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      onAskAssistant(
                        `Help me handle this AutoCompanion alert: "${alert.title}" (${alert.subtitle}, ${alert.daysLabel}). What steps should I take next?`
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#C1FAE6] bg-[#00251C] border border-[#185142] rounded-full hover:border-[#00FEB4] whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Ask AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(alert.targetView, alert.targetId)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold bg-cyan-btn rounded-full whitespace-nowrap"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  {!isDismissed && (
                    <button
                      type="button"
                      onClick={() => onDismiss(alert.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-[#7FB6A4] hover:text-[#E6FFF4] rounded-full hover:bg-[#00251C] whitespace-nowrap"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
