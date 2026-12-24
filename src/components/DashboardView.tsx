import {
  ArrowRight,
  AlertTriangle,
  Calendar,
  FileCheck2,
  Compass,
  Route,
  FolderArchive,
  Wrench,
  Map as MapIcon,
  Bell,
  Wallet,
  ShieldCheck,
  Navigation,
  FileScan,
} from 'lucide-react';
import { HERO_IMAGE, ROUTE_TEMPLATES } from '../lib/templates';
import { formatCurrency } from '../lib/dateUtils';
import type {
  ActiveView,
  AppNotification,
  SavedMap,
  TravelDocument,
  Trip,
  TripPlannerDraft,
  VehicleService,
} from '../types';
import { SafeImage } from './SafeImage';
import { AssistantPulseRings } from './CockpitGraphics';

interface DashboardViewProps {
  trips: Trip[];
  documents: TravelDocument[];
  services: VehicleService[];
  savedMaps: SavedMap[];
  notifications: AppNotification[];
  unreadAlerts: number;
  onNavigate: (view: ActiveView) => void;
  onStartPlanning: (template?: Partial<TripPlannerDraft>) => void;
  onOpenTrip: (trip: Trip) => void;
}

export function DashboardView({
  trips,
  documents,
  services,
  savedMaps,
  notifications,
  unreadAlerts,
  onNavigate,
  onStartPlanning,
  onOpenTrip,
}: DashboardViewProps) {
  const upcomingTrips = trips.filter((t) => t.status === 'upcoming');
  const nextTrip = upcomingTrips[0] || null;
  const totalBudget = upcomingTrips.reduce((sum, t) => sum + (Number(t.estimatedBudget) || 0), 0);
  const primaryCurrency = upcomingTrips[0]?.currency || 'INR';

  // Compute real checklist / workspace readiness percentage from actual user records
  const totalChecklist = trips.reduce((sum, t) => sum + t.checklist.length, 0);
  const doneChecklist = trips.reduce(
    (sum, t) => sum + t.checklist.filter((c) => c.done).length,
    0
  );
  const readinessPct =
    totalChecklist > 0
      ? Math.round((doneChecklist / totalChecklist) * 100)
      : unreadAlerts === 0 && (documents.length > 0 || services.length > 0)
      ? 100
      : Math.max(0, 100 - unreadAlerts * 20);
  const ringCircumference = 2 * Math.PI * 17;
  const ringDash = Math.round((readinessPct / 100) * ringCircumference);

  const maxActivity = Math.max(trips.length, documents.length, services.length, savedMaps.length, 1);

  const moduleShortcuts: Array<{
    view: ActiveView;
    label: string;
    detail: string;
    icon: typeof Compass;
    count: number;
    tileClass: string;
    iconBadge: string;
  }> = [
    {
      view: 'planner',
      label: 'AI Trip Planner',
      detail: 'Day-by-day plans',
      icon: Compass,
      count: upcomingTrips.length,
      tileClass: 'bg-grad-emerald border border-[#00E29F]/25',
      iconBadge: 'bg-mint-btn text-[#003825]',
    },
    {
      view: 'trips',
      label: 'Saved Trips',
      detail: 'Past & upcoming',
      icon: Route,
      count: trips.length,
      tileClass: 'bg-cyber-surface-low border border-[#185142]',
      iconBadge: 'bg-[#006948] text-[#C8FFE1]',
    },
    {
      view: 'documents',
      label: 'Document Vault',
      detail: 'RC, Insurance, PUC, DL',
      icon: FolderArchive,
      count: documents.length,
      tileClass: 'bg-grad-cyan border border-[#6CD3F7]/25',
      iconBadge: 'bg-[#6CD3F7] text-[#002430]',
    },
    {
      view: 'services',
      label: 'Service Logs',
      detail: 'Due dates & costs',
      icon: Wrench,
      count: services.length,
      tileClass: 'bg-cyber-surface-low border border-[#185142]',
      iconBadge: 'bg-[#B90035] text-[#FFEFEF]',
    },
    {
      view: 'maps',
      label: 'Offline Maps',
      detail: 'Dijkstra & packs',
      icon: MapIcon,
      count: savedMaps.length,
      tileClass: 'bg-cyber-surface-low border border-[#185142]',
      iconBadge: 'bg-[#006780] text-[#E2F6FF]',
    },
    {
      view: 'notifications',
      label: 'Alerts',
      detail: 'Expiry & trip cues',
      icon: Bell,
      count: unreadAlerts,
      tileClass: unreadAlerts > 0 ? 'bg-grad-rose border border-[#FF8890]/30' : 'bg-cyber-surface-low border border-[#185142]',
      iconBadge: unreadAlerts > 0 ? 'bg-[#FFEFEF] text-[#920028]' : 'bg-[#006948] text-[#C8FFE1]',
    },
  ];

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Cockpit Page Header Row */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#00E29F] tracking-wide">
            {todayLabel} · AutoCompanion Workspace
          </p>
          <h2 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-[#E6FFF4] [text-wrap:balance]">
            Ready for your next drive
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('documents')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-cyan-btn rounded-full transition-colors whitespace-nowrap shrink-0"
          >
            <FileScan className="w-4 h-4" />
            <span>Scan Document</span>
          </button>
          <button
            type="button"
            onClick={() => onStartPlanning()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-mint-btn rounded-full transition-colors whitespace-nowrap shrink-0 shadow-[0_8px_22px_-6px_rgba(0,254,180,0.45)]"
          >
            <Navigation className="w-4 h-4" />
            <span>Plan New Trip</span>
          </button>
        </div>
      </section>

      {/* 4-Column Colourful Cockpit KPI Ribbon */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="animate-card-enter stagger-1 card-3d cockpit-shimmer rounded-xl bg-grad-emerald p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#C8FFE1]/85">Saved trips</p>
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#E6FFF4] mt-1">
              {trips.length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-mint-btn text-[#003825] flex items-center justify-center shrink-0">
            <Route className="w-5 h-5" />
          </div>
        </div>

        <div className="animate-card-enter stagger-2 card-3d cockpit-shimmer rounded-xl bg-grad-cyan p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#E2F6FF]/85">Docs & services</p>
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#E6FFF4] mt-1">
              {documents.length + services.length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-mint-btn text-[#003825] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="animate-card-enter stagger-3 card-3d cockpit-shimmer rounded-xl bg-grad-rose p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#FFEFEF]/85">Pending alerts</p>
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#FFEFEF] mt-1">
              {unreadAlerts}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#24131c] text-[#FFEFEF] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
        </div>

        <div className="animate-card-enter stagger-4 card-3d cockpit-shimmer rounded-xl bg-grad-obsidian border border-[#185142] p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#6CD3F7]">Planned budget</p>
            <p className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#E6FFF4] mt-1 truncate">
              {formatCurrency(totalBudget, primaryCurrency)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-cyan-btn text-[#E2F6FF] flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>
      </section>

      {/* Asymmetric 7/5 Cockpit Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 7 COLUMNS: Glowing Route Graph + Quick-Start Routes + All Modules */}
        <section className="lg:col-span-7 flex flex-col gap-6">
          <article className="card-3d rounded-2xl bg-cyber-card border border-[#185142] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#E6FFF4]">
                  {nextTrip ? nextTrip.title : 'AI Trip & Route Preview'}
                </h3>
                <p className="text-xs text-[#7FB6A4] mt-0.5">
                  {nextTrip
                    ? `${nextTrip.origin} → ${nextTrip.destination} · ${nextTrip.days} days · ${nextTrip.vehicleMode}`
                    : 'Pick a scenic route below or open the planner for a custom itinerary.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => (nextTrip ? onOpenTrip(nextTrip) : onStartPlanning())}
                className="px-4 py-1.5 text-xs font-semibold bg-mint-btn rounded-full whitespace-nowrap shrink-0"
              >
                {nextTrip ? 'Open Trip' : 'Start Planning'}
              </button>
            </div>

            {/* Interactive Glowing SVG Route Canvas */}
            <div className="rounded-xl bg-grad-obsidian border border-[#185142] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#E6FFF4] flex items-center gap-2">
                  <Navigation className="w-3.5 h-3.5 text-[#00E29F]" />
                  <span>{nextTrip ? `${nextTrip.origin} → ${nextTrip.destination}` : 'Sample highway corridor'}</span>
                </span>
                <span className="font-mono tabular-nums text-[#00FEB4]">
                  {nextTrip ? nextTrip.totalDistance : '250–600 km'}
                </span>
              </div>

              <svg
                viewBox="0 0 640 180"
                className="w-full h-auto rounded-lg bg-[#050f12] border border-[#185142]/80"
                role="img"
                aria-label="Stylized glowing route path visualization"
              >
                <defs>
                  <linearGradient id="cockpitRouteGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#00E29F" />
                    <stop offset="52%" stopColor="#6CD3F7" />
                    <stop offset="100%" stopColor="#FF8890" />
                  </linearGradient>
                </defs>
                <g stroke="#185142" strokeWidth="0.75" strokeDasharray="4 4" opacity="0.65">
                  <line x1="0" y1="45" x2="640" y2="45" />
                  <line x1="0" y1="90" x2="640" y2="90" />
                  <line x1="0" y1="135" x2="640" y2="135" />
                  <line x1="160" y1="0" x2="160" y2="180" />
                  <line x1="320" y1="0" x2="320" y2="180" />
                  <line x1="480" y1="0" x2="480" y2="180" />
                </g>
                <path
                  d="M 0 124 Q 190 104, 340 130 T 640 116"
                  fill="none"
                  stroke="#006948"
                  strokeWidth="12"
                  opacity="0.32"
                />
                <path
                  d="M 64 140 C 155 140, 220 68, 345 76 C 455 82, 505 52, 572 42"
                  fill="none"
                  stroke="#6CD3F7"
                  strokeWidth="2.2"
                  strokeDasharray="6 5"
                  opacity="0.8"
                />
                <path
                  d="M 64 140 C 145 116, 200 94, 265 92 C 355 86, 440 56, 572 42"
                  fill="none"
                  stroke="url(#cockpitRouteGrad)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  opacity="0.35"
                />
                <path
                  id="dashActiveRoutePath"
                  className="animate-route-flow"
                  d="M 64 140 C 145 116, 200 94, 265 92 C 355 86, 440 56, 572 42"
                  fill="none"
                  stroke="#00FEB4"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                {/* Traveling glowing vehicle beacon along primary route */}
                <circle r="10" fill="#00FEB4" opacity="0.28">
                  <animateMotion dur="5.2s" repeatCount="indefinite" rotate="auto">
                    <mpath href="#dashActiveRoutePath" />
                  </animateMotion>
                </circle>
                <circle r="4.5" fill="#E6FFF4">
                  <animateMotion dur="5.2s" repeatCount="indefinite" rotate="auto">
                    <mpath href="#dashActiveRoutePath" />
                  </animateMotion>
                </circle>
                {/* Secondary traveling cyan beacon */}
                <circle r="3.5" fill="#6CD3F7" opacity="0.9">
                  <animateMotion dur="6.8s" begin="-2.4s" repeatCount="indefinite" rotate="auto">
                    <mpath href="#dashActiveRoutePath" />
                  </animateMotion>
                </circle>
                <circle cx="64" cy="140" r="14" stroke="#00FEB4" strokeWidth="1.5" fill="none" className="animate-ripple-expand" />
                <circle cx="64" cy="140" r="7.5" fill="#00FEB4" stroke="#00110C" strokeWidth="2.5" />
                <text x="64" y="164" textAnchor="middle" fill="#C1FAE6" fontFamily="DM Sans, sans-serif" fontSize="11" fontWeight="600">
                  {nextTrip ? nextTrip.origin.slice(0, 14) : 'Origin'}
                </text>
                <circle cx="265" cy="92" r="11" stroke="#FF8890" strokeWidth="1.2" fill="none" className="animate-ripple-expand" style={{ animationDelay: '-0.9s' }} />
                <circle cx="265" cy="92" r="6.5" fill="#FF8890" stroke="#00110C" strokeWidth="2.5" />
                <text x="265" y="116" textAnchor="middle" fill="#FF8890" fontFamily="DM Sans, sans-serif" fontSize="11" fontWeight="600">
                  Rest / Fuel Stop
                </text>
                <circle cx="400" cy="72" r="6.5" fill="#6CD3F7" stroke="#00110C" strokeWidth="2.5" />
                <text x="400" y="96" textAnchor="middle" fill="#6CD3F7" fontFamily="DM Sans, sans-serif" fontSize="11" fontWeight="600">
                  Scenic Leg
                </text>
                <circle cx="572" cy="42" r="14" stroke="#00FEB4" strokeWidth="1.5" fill="none" className="animate-ripple-expand" style={{ animationDelay: '-1.6s' }} />
                <circle cx="572" cy="42" r="8" fill="#00FEB4" stroke="#00110C" strokeWidth="2.5" />
                <text x="556" y="25" textAnchor="middle" fill="#E6FFF4" fontFamily="DM Sans, sans-serif" fontSize="11" fontWeight="600">
                  {nextTrip ? nextTrip.destination.slice(0, 14) : 'Destination'}
                </text>
              </svg>
            </div>

            {/* Quick-start Route Photo Cards */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm font-semibold text-[#E6FFF4]">
                  Quick-start itineraries
                </h4>
                <button
                  type="button"
                  onClick={() => onNavigate('maps')}
                  className="text-xs font-semibold text-[#6CD3F7] hover:text-[#00FEB4] transition-colors"
                >
                  Open route optimizer
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-stretch">
                {ROUTE_TEMPLATES.map((tpl, idx) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onStartPlanning(tpl.draft)}
                    className="group card-3d h-full rounded-xl bg-cyber-surface-low border border-[#185142] overflow-hidden text-left flex flex-col justify-between"
                  >
                    <div className="relative h-24 w-full overflow-hidden bg-[#001711]">
                      <SafeImage
                        src={tpl.image}
                        alt={tpl.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span
                        className={`absolute top-2 left-2 rounded-full px-2.5 py-0.5 font-mono tabular-nums text-[11px] font-semibold ${
                          idx === 0
                            ? 'bg-rose-btn text-[#FFEFEF]'
                            : idx === 1
                            ? 'bg-cyan-btn text-[#E2F6FF]'
                            : 'bg-mint-btn text-[#003825]'
                        }`}
                      >
                        {tpl.daysLabel}
                      </span>
                    </div>
                    <div className="p-3 space-y-1">
                      <p className="font-display text-sm font-semibold text-[#E6FFF4] truncate">
                        {tpl.title}
                      </p>
                      <p className="text-xs text-[#7FB6A4] font-mono tabular-nums">
                        {tpl.distance} · {tpl.draft.vehicleMode}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </article>

          {/* All Modules Cockpit Grid */}
          <article className="rounded-2xl bg-cyber-card border border-[#185142] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#E6FFF4]">All Modules</h3>
                <p className="text-xs text-[#7FB6A4]">
                  Every planning, vault, maintenance, and offline routing tool in one view.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {moduleShortcuts.map((mod) => {
                const Icon = mod.icon;
                return (
                  <button
                    key={mod.view}
                    type="button"
                    onClick={() => onNavigate(mod.view)}
                    className={`group card-3d rounded-xl p-4 text-left flex flex-col justify-between gap-3 ${mod.tileClass}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${mod.iconBadge}`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      {mod.count > 0 && (
                        <span className="font-mono tabular-nums text-sm font-semibold text-[#E6FFF4]">
                          {mod.count}
                        </span>
                      )}
                    </div>
                    <div className="flex items-end justify-between gap-1">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#E6FFF4] truncate">{mod.label}</p>
                        <p className="text-[11px] text-[#C1FAE6]/75 truncate">{mod.detail}</p>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-[#E6FFF4]/50 group-hover:text-[#00FEB4] group-hover:translate-x-0.5 transition-all shrink-0 mb-0.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          </article>
        </section>

        {/* RIGHT 5 COLUMNS: Workspace Visual + Radial Gauge + AI Assistant + Reminders */}
        <aside className="lg:col-span-5 flex flex-col gap-6">
          {/* Spotlight Card with Scenic Photo & Radial Readiness Gauge */}
          <article className="card-3d rounded-2xl bg-cyber-card border border-[#185142] overflow-hidden">
            <div className="relative h-44 bg-[#001711]">
              <SafeImage
                src={HERO_IMAGE}
                alt="Electric SUV cruising along a scenic mountain road"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#001E17] via-transparent to-transparent" />
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#E6FFF4]">
                    Workspace Readiness
                  </h3>
                  <p className="text-xs text-[#7FB6A4]">
                    Trips, vault records & service logs
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('services')}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-cyan-btn rounded-full whitespace-nowrap shrink-0"
                >
                  Service Logs
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-grad-cyan p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold text-[#E2F6FF]/85">Checklist</p>
                    <p className="font-mono tabular-nums text-xl font-semibold text-[#E6FFF4]">
                      {readinessPct}%
                    </p>
                  </div>
                  <svg viewBox="0 0 44 44" className="w-11 h-11 shrink-0" role="img" aria-label={`${readinessPct}% readiness`}>
                    <circle
                      cx="22"
                      cy="22"
                      r="20.5"
                      fill="none"
                      stroke="#6CD3F7"
                      strokeWidth="1"
                      strokeDasharray="3 5"
                      className="animate-orbit-slow"
                      opacity="0.65"
                    />
                    <circle cx="22" cy="22" r="17" fill="none" stroke="#FFFFFF" strokeWidth="4.5" opacity="0.22" />
                    <circle
                      cx="22"
                      cy="22"
                      r="17"
                      fill="none"
                      stroke="#00FEB4"
                      strokeWidth="4.5"
                      strokeDasharray={`${ringDash} ${Math.round(ringCircumference)}`}
                      strokeLinecap="round"
                      transform="rotate(-90 22 22)"
                    />
                  </svg>
                </div>

                <div className="rounded-xl bg-grad-emerald p-3.5 flex flex-col justify-center">
                  <p className="text-[11px] font-semibold text-[#C8FFE1]/85">Offline Maps</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-[#E6FFF4]">
                    {savedMaps.length} <span className="text-xs font-sans font-normal text-[#C8FFE1]/85">packs</span>
                  </p>
                </div>
              </div>

              {/* Workspace Activity Bars */}
              <div className="space-y-3 pt-1">
                {[
                  { label: 'Trips saved', value: trips.length, bar: 'bg-[#00FEB4]' },
                  { label: 'Documents stored', value: documents.length, bar: 'bg-[#6CD3F7]' },
                  { label: 'Service logs', value: services.length, bar: 'bg-[#FF8890]' },
                ].map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#7FB6A4]">{item.label}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#E6FFF4]">
                        {item.value}
                      </span>
                    </div>
                    <div className="h-2 bg-[#00251C] border border-[#185142] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full animate-bar-grow ${item.bar}`}
                        style={{
                          width: `${Math.max((item.value / maxActivity) * 100, item.value > 0 ? 10 : 0)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>

          {/* AI Assistant Cockpit Jump Card with Animated Waveform */}
          <article className="card-3d rounded-2xl bg-grad-obsidian border border-[#185142] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <AssistantPulseRings className="w-12 h-12 shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-semibold text-[#E6FFF4]">AI Co-pilot</h3>
                  <p className="text-xs text-[#7FB6A4] truncate">
                    Reads your trips, docs & service logs
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="px-4 py-1.5 text-xs font-semibold bg-mint-btn rounded-full whitespace-nowrap shrink-0"
              >
                Ask AI
              </button>
            </div>

            {/* Subtle animated waveform graphic */}
            <svg viewBox="0 0 260 40" className="w-full h-10 rounded-lg bg-[#001711] border border-[#185142]" aria-hidden="true">
              {[
                { x: 30, h: 10, fill: '#00E29F', d: '0s' },
                { x: 46, h: 18, fill: '#6CD3F7', d: '0.15s' },
                { x: 62, h: 26, fill: '#00FEB4', d: '0.3s' },
                { x: 78, h: 14, fill: '#6CD3F7', d: '0.45s' },
                { x: 94, h: 22, fill: '#00E29F', d: '0.6s' },
                { x: 110, h: 12, fill: '#FF8890', d: '0.2s' },
                { x: 126, h: 28, fill: '#00FEB4', d: '0.5s' },
                { x: 142, h: 18, fill: '#6CD3F7', d: '0.35s' },
                { x: 158, h: 12, fill: '#00E29F', d: '0.1s' },
                { x: 174, h: 24, fill: '#FF8890', d: '0.4s' },
                { x: 190, h: 16, fill: '#6CD3F7', d: '0.25s' },
                { x: 206, h: 20, fill: '#00FEB4', d: '0.55s' },
                { x: 222, h: 10, fill: '#00E29F', d: '0.3s' },
              ].map((bar) => (
                <rect
                  key={bar.x}
                  x={bar.x}
                  y={20 - bar.h / 2}
                  width="5"
                  height={bar.h}
                  rx="2.5"
                  fill={bar.fill}
                  className="wave-bar"
                  style={{ animationDelay: bar.d }}
                />
              ))}
            </svg>

            <div className="rounded-xl bg-[#00251C] border border-[#185142] p-3.5 text-xs text-[#C1FAE6] leading-relaxed">
              Ask about expiring RC, Insurance, PUC, or Driving License dates, pre-trip checks, or EV charging stops along your route.
            </div>
          </article>

          {/* Upcoming Reminders */}
          <article className="rounded-2xl bg-cyber-card border border-[#185142] p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-[#E6FFF4]">
                Upcoming Reminders
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="text-xs font-semibold text-[#FF8890] hover:text-[#FFEFEF] transition-colors"
              >
                Open alerts
              </button>
            </div>

            {notifications.length === 0 ? (
              <div className="p-4 rounded-xl bg-grad-emerald/40 border border-[#00E29F]/25 text-xs text-[#C8FFE1] flex items-center gap-3">
                <FileCheck2 className="w-5 h-5 shrink-0 text-[#00FEB4]" />
                <span>No overdue services, expiring documents, or urgent trip reminders.</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {notifications.slice(0, 4).map((alert) => {
                  const isExpired = alert.severity === 'expired';
                  const isExpiring = alert.severity === 'expiring';
                  return (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => onNavigate(alert.targetView)}
                      className={`w-full p-3.5 rounded-xl flex items-center justify-between gap-3 text-left transition-transform hover:-translate-y-0.5 ${
                        isExpired
                          ? 'bg-grad-rose border border-[#FF8890]/30'
                          : isExpiring
                          ? 'bg-grad-cyan border border-[#6CD3F7]/30'
                          : 'bg-cyber-surface-low border border-[#185142]'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-3">
                        {alert.type === 'trip' ? (
                          <Calendar className="w-4 h-4 text-[#00FEB4] shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-[#FFEFEF] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#E6FFF4] truncate">{alert.title}</p>
                          <p className="text-xs text-[#E2F6FF]/80 truncate">{alert.subtitle}</p>
                        </div>
                      </div>
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#E6FFF4] whitespace-nowrap shrink-0">
                        {alert.daysLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </article>
        </aside>
      </div>
    </div>
  );
}
