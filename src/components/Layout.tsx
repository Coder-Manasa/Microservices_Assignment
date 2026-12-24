import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  Route,
  FolderArchive,
  MessageSquare,
  Compass,
  Wrench,
  Map as MapIcon,
  Bell,
  Menu,
  X,
  LogOut,
  Plus,
  CarFront,
} from 'lucide-react';
import type { ActiveView, UserProfile } from '../types';
import { MovingAmbientBackdrop } from './CockpitGraphics';

interface LayoutProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onNewTrip: () => void;
  unreadAlerts: number;
  user: UserProfile;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: ActiveView;
  label: string;
  icon: typeof LayoutDashboard;
  iconColor: string;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, iconColor: 'text-[#00E29F]' },
  { id: 'planner', label: 'Trip Planner', icon: Compass, iconColor: 'text-[#6CD3F7]' },
  { id: 'trips', label: 'My Trips', icon: Route, iconColor: 'text-[#00E29F]' },
  { id: 'documents', label: 'Documents', icon: FolderArchive, iconColor: 'text-[#6CD3F7]' },
  { id: 'services', label: 'Service', icon: Wrench, iconColor: 'text-[#FF8890]' },
  { id: 'maps', label: 'Maps', icon: MapIcon, iconColor: 'text-[#00E29F]' },
  { id: 'notifications', label: 'Alerts', icon: Bell, iconColor: 'text-[#FF8890]' },
  { id: 'assistant', label: 'Assistant', icon: MessageSquare, iconColor: 'text-[#6CD3F7]' },
];

const VIEW_TITLES: Record<ActiveView, string> = {
  dashboard: 'Dashboard',
  planner: 'AI Trip Planner',
  trips: 'My Trips',
  documents: 'Document Vault & Scanner',
  services: 'Service & Maintenance',
  maps: 'Downloaded Maps',
  notifications: 'Notifications & Alerts',
  assistant: 'AI Assistant',
};

export function Layout({
  activeView,
  onNavigate,
  onNewTrip,
  unreadAlerts,
  user,
  onSignOut,
  children,
}: LayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const initials = (user.displayName || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleNav = (view: ActiveView) => {
    onNavigate(view);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen text-[#C1FAE6] flex relative">
      <MovingAmbientBackdrop />
      {/* Desktop Obsidian-Emerald Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-cyber-sidebar border-r border-[#185142] no-print z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-[#185142]">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
          >
            <span className="w-9 h-9 rounded-full bg-mint-btn flex items-center justify-center shadow-[0_0_20px_-4px_rgba(0,254,180,0.55)] group-hover:scale-105 transition-transform">
              <CarFront className="w-4 h-4 text-[#003825]" strokeWidth={2.2} />
            </span>
            <span className="flex flex-col text-left leading-tight">
              <span className="font-display text-base font-bold tracking-tight text-[#E6FFF4]">
                AutoCompanion
              </span>
              <span className="text-[11px] text-[#7FB6A4]">Smart Mobility Hub</span>
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const showCount = item.id === 'notifications' && unreadAlerts > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-full text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-mint-btn text-[#003825] shadow-[0_6px_18px_-6px_rgba(0,254,180,0.55)]'
                    : 'text-[#9bd1be] hover:bg-[#00251C] hover:text-[#E6FFF4]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-[#003825]' : item.iconColor}`}
                    strokeWidth={2}
                  />
                  <span>{item.label}</span>
                </span>
                {showCount && (
                  <span
                    className={`font-mono tabular-nums text-xs font-semibold ${
                      active ? 'text-[#003825]' : 'text-[#FF8890]'
                    }`}
                  >
                    {unreadAlerts}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#185142] space-y-3 bg-[#00110C]/50">
          <div className="flex items-center gap-3 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-[#00E29F]/40 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-grad-cyan text-[#E2F6FF] border border-[#6CD3F7]/40 text-xs font-semibold flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#E6FFF4] truncate">{user.displayName}</p>
              <p className="text-xs text-[#7FB6A4] truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#C1FAE6] hover:text-[#E6FFF4] bg-[#00251C] hover:bg-[#003327] border border-[#185142] rounded-full transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-[#00110C]/75 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[82vw] bg-cyber-sidebar h-full flex flex-col border-r border-[#185142]">
            <div className="h-14 px-5 flex items-center justify-between border-b border-[#185142]">
              <span className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-mint-btn flex items-center justify-center">
                  <CarFront className="w-4 h-4 text-[#003825]" />
                </span>
                <span className="font-display text-base font-bold text-[#E6FFF4]">
                  AutoCompanion
                </span>
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 text-[#7FB6A4] hover:text-[#E6FFF4] rounded-lg"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                const showCount = item.id === 'notifications' && unreadAlerts > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-full text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-mint-btn text-[#003825]'
                        : 'text-[#9bd1be] hover:bg-[#00251C] hover:text-[#E6FFF4]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#003825]' : item.iconColor}`} />
                      <span>{item.label}</span>
                    </span>
                    {showCount && (
                      <span className={`font-mono tabular-nums text-xs font-semibold ${active ? 'text-[#003825]' : 'text-[#FF8890]'}`}>
                        {unreadAlerts}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#185142] space-y-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#E6FFF4] truncate">{user.displayName}</p>
                <p className="text-xs text-[#7FB6A4] truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-[#C1FAE6] border border-[#185142] bg-[#00251C] rounded-full hover:bg-[#003327]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 min-h-screen relative z-10">
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-cyber-header border-b px-4 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#C1FAE6] hover:text-[#00FEB4] rounded-lg"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#7FB6A4] font-medium">AutoCompanion</span>
              <span className="hidden sm:inline text-[#185142]">/</span>
              <h1 className="font-display font-semibold text-[#E6FFF4] truncate">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('notifications')}
              aria-label="View alerts"
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-full border transition-colors whitespace-nowrap shrink-0 ${
                unreadAlerts > 0
                  ? 'bg-grad-rose border-[#FF8890]/40 text-[#FFEFEF] hover:opacity-95'
                  : 'bg-[#00251C] border-[#185142] text-[#C1FAE6] hover:border-[#00E29F]'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadAlerts > 0 && (
                <span className="font-mono tabular-nums font-semibold">
                  {unreadAlerts}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onNewTrip}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-mint-btn rounded-full transition-colors whitespace-nowrap shrink-0 shadow-[0_6px_18px_-6px_rgba(0,254,180,0.45)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Trip</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Cockpit Bottom Nav */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-cyber-header border-t grid grid-cols-5 z-20 no-print"
        aria-label="Mobile navigation"
      >
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
            activeView === 'dashboard' ? 'bg-mint-btn text-[#003825]' : 'text-[#7FB6A4]'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>Hub</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('planner')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
            activeView === 'planner' ? 'bg-mint-btn text-[#003825]' : 'text-[#7FB6A4]'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>Plan</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('documents')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
            activeView === 'documents' ? 'bg-mint-btn text-[#003825]' : 'text-[#7FB6A4]'
          }`}
        >
          <FolderArchive className="w-4 h-4" />
          <span>Docs</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('services')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
            activeView === 'services' ? 'bg-mint-btn text-[#003825]' : 'text-[#7FB6A4]'
          }`}
        >
          <Wrench className="w-4 h-4" />
          <span>Service</span>
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
            ['trips', 'maps', 'notifications', 'assistant'].includes(activeView)
              ? 'bg-mint-btn text-[#003825]'
              : 'text-[#7FB6A4]'
          }`}
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
