import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Loader2, X } from 'lucide-react';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  ensureUserProfile,
  subscribeDocuments,
  subscribeSavedMaps,
  subscribeServices,
  subscribeTrips,
} from './lib/db';
import { getDaysUntilExpiry, getExpiryStatus } from './lib/dateUtils';
import {
  loadDismissedAlerts,
  saveDismissedAlerts,
  saveOfflineMapCache,
} from './lib/offlineCache';
import type {
  ActiveView,
  AppNotification,
  SavedMap,
  TravelDocument,
  Trip,
  TripPlannerDraft,
  UserProfile,
  VehicleService,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingView } from './components/LandingView';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { TripPlannerView } from './components/TripPlannerView';
import { TripsLibraryView } from './components/TripsLibraryView';
import { DocumentsView } from './components/DocumentsView';
import { ServiceMaintenanceView } from './components/ServiceMaintenanceView';
import { DownloadedMapsView } from './components/DownloadedMapsView';
import { NotificationsView } from './components/NotificationsView';
import { AssistantView } from './components/AssistantView';
import { MicroservicesApp } from './microservices/MicroservicesApp';

function AutoCompanionApp() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [trips, setTrips] = useState<Trip[]>([]);
  const [documents, setDocuments] = useState<TravelDocument[]>([]);
  const [services, setServices] = useState<VehicleService[]>([]);
  const [savedMaps, setSavedMaps] = useState<SavedMap[]>([]);
  const [dismissedAlerts, setDismissedAlerts] = useState<Set<string>>(() => loadDismissedAlerts());

  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [plannerDraft, setPlannerDraft] = useState<Partial<TripPlannerDraft> | undefined>(undefined);
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          const loadedProfile = await ensureUserProfile(user);
          setProfile(loadedProfile);
        } catch (err) {
          console.error('Profile sync error:', err);
          setProfile({
            uid: user.uid,
            displayName: user.displayName || user.email?.split('@')[0] || 'Traveler',
            email: user.email || '',
            photoURL: user.photoURL || '',
            defaultVehicle: 'EV',
            defaultCurrency: 'INR',
          });
        }
      } else {
        setProfile(null);
        setTrips([]);
        setDocuments([]);
        setServices([]);
        setSavedMaps([]);
        setSelectedTripId(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const uid = authUser?.uid;

  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubTrips = subscribeTrips(uid, setTrips, (err) => setBannerError(err.message));
    const unsubDocs = subscribeDocuments(uid, setDocuments, (err) => setBannerError(err.message));
    const unsubServices = subscribeServices(uid, setServices, (err) => setBannerError(err.message));
    const unsubMaps = subscribeSavedMaps(
      uid,
      (rows) => {
        setSavedMaps(rows);
        saveOfflineMapCache(rows);
      },
      (err) => setBannerError(err.message)
    );
    return () => {
      unsubTrips();
      unsubDocs();
      unsubServices();
      unsubMaps();
    };
  }, [authReady, uid]);

  const notifications = useMemo<AppNotification[]>(() => {
    const list: AppNotification[] = [];

    for (const s of services) {
      const status = getExpiryStatus(s.expiryDate);
      if (status.status === 'expired' || status.status === 'expiring') {
        list.push({
          id: `svc_${s.id}_${s.expiryDate}`,
          type: 'service',
          severity: status.status,
          title: status.status === 'expired' ? 'Service Expired' : 'Service Expiring Soon',
          subtitle: `${s.vehicleName} · ${s.serviceName}`,
          daysLabel: status.label,
          targetView: 'services',
          targetId: s.id,
        });
      }
    }

    for (const d of documents) {
      const status = getExpiryStatus(d.expiryDate);
      if (status.status === 'expired' || status.status === 'expiring') {
        list.push({
          id: `doc_${d.id}_${d.expiryDate}`,
          type: 'document',
          severity: status.status,
          title: status.status === 'expired' ? 'Document Expired' : 'Document Expiring Soon',
          subtitle: `${d.title} (${d.category})`,
          daysLabel: status.label,
          targetView: 'documents',
          targetId: d.id,
        });
      }
    }

    for (const t of trips) {
      if (t.status !== 'upcoming' || !t.startDate) continue;
      const daysUntil = getDaysUntilExpiry(t.startDate);
      if (daysUntil !== null && daysUntil >= 0 && daysUntil <= 7) {
        list.push({
          id: `trip_${t.id}_${t.startDate}`,
          type: 'trip',
          severity: 'upcoming',
          title: `Upcoming Trip: ${t.title}`,
          subtitle: `${t.origin} → ${t.destination} · ${t.vehicleMode}`,
          daysLabel: daysUntil === 0 ? 'Starts today' : `In ${daysUntil}d`,
          targetView: 'trips',
          targetId: t.id,
        });
      }
    }

    const order = { expired: 0, expiring: 1, upcoming: 2 };
    list.sort((a, b) => order[a.severity] - order[b.severity]);
    return list;
  }, [services, documents, trips]);

  const unreadAlerts = notifications.filter((n) => !dismissedAlerts.has(n.id)).length;

  const handleDismissAlert = (id: string) => {
    const next = new Set(dismissedAlerts);
    next.add(id);
    setDismissedAlerts(next);
    saveDismissedAlerts(next);
  };

  const handleDismissAllAlerts = () => {
    const next = new Set(dismissedAlerts);
    notifications.forEach((n) => next.add(n.id));
    setDismissedAlerts(next);
    saveDismissedAlerts(next);
  };

  const handleRestoreAlerts = () => {
    const next = new Set<string>();
    setDismissedAlerts(next);
    saveDismissedAlerts(next);
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setActiveView('dashboard');
  };

  const handleStartPlanning = (template?: Partial<TripPlannerDraft>) => {
    setPlannerDraft(template);
    setActiveView('planner');
  };

  const handleOpenTrip = (trip: Trip) => {
    setSelectedTripId(trip.id);
    setActiveView('trips');
  };

  const handleAskAssistant = (prompt: string) => {
    setQueuedPrompt(prompt);
    setActiveView('assistant');
  };

  const handleNavigate = (view: ActiveView, targetId?: string) => {
    if (view === 'trips' && targetId) {
      setSelectedTripId(targetId);
    }
    setActiveView(view);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-7 h-7 text-[#00FEB4] animate-spin" />
      </div>
    );
  }

  if (!authUser || !profile) {
    return <LandingView onSignIn={handleSignIn} signingIn={signingIn} error={authError} />;
  }

  return (
    <Layout
      activeView={activeView}
      onNavigate={handleNavigate}
      onNewTrip={() => handleStartPlanning()}
      unreadAlerts={unreadAlerts}
      user={profile}
      onSignOut={handleSignOut}
    >
      {bannerError && (
        <div className="mb-5 flex items-start justify-between gap-3 text-xs text-[#FFEFEF] bg-grad-rose border border-[#FF8890]/40 rounded-xl px-4 py-3">
          <span className="break-words">{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            aria-label="Dismiss error"
            className="text-[#FFEFEF]/80 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div key={activeView} className="animate-view-enter">
        {activeView === 'dashboard' && (
          <DashboardView
            trips={trips}
            documents={documents}
            services={services}
            savedMaps={savedMaps}
            notifications={notifications.filter((n) => !dismissedAlerts.has(n.id))}
            unreadAlerts={unreadAlerts}
            onNavigate={handleNavigate}
            onStartPlanning={handleStartPlanning}
            onOpenTrip={handleOpenTrip}
          />
        )}

        {activeView === 'planner' && (
          <TripPlannerView
            uid={authUser.uid}
            initialDraft={plannerDraft}
            documents={documents}
            onSaved={(tripId) => {
              setSelectedTripId(tripId);
              setActiveView('trips');
            }}
          />
        )}

        {activeView === 'trips' && (
          <TripsLibraryView
            trips={trips}
            selectedTripId={selectedTripId}
            onSelectTrip={setSelectedTripId}
            onPlanNew={() => handleStartPlanning()}
            onAskAboutTrip={handleAskAssistant}
            onError={setBannerError}
          />
        )}

        {activeView === 'documents' && (
          <DocumentsView
            uid={authUser.uid}
            documents={documents}
            onAskAboutDocument={handleAskAssistant}
            onError={setBannerError}
          />
        )}

        {activeView === 'services' && (
          <ServiceMaintenanceView
            uid={authUser.uid}
            services={services}
            defaultCurrency={profile.defaultCurrency || 'INR'}
            onAskAboutService={handleAskAssistant}
            onError={setBannerError}
          />
        )}

        {activeView === 'maps' && (
          <DownloadedMapsView
            uid={authUser.uid}
            trips={trips}
            savedMaps={savedMaps}
            onError={setBannerError}
          />
        )}

        {activeView === 'notifications' && (
          <NotificationsView
            notifications={notifications}
            dismissedIds={dismissedAlerts}
            onDismiss={handleDismissAlert}
            onDismissAll={handleDismissAllAlerts}
            onRestoreAll={handleRestoreAlerts}
            onNavigate={handleNavigate}
            onAskAssistant={handleAskAssistant}
          />
        )}

        {activeView === 'assistant' && (
          <AssistantView
            trips={trips}
            documents={documents}
            services={services}
            savedMaps={savedMaps}
            queuedPrompt={queuedPrompt}
            onConsumeQueuedPrompt={() => setQueuedPrompt(null)}
          />
        )}
      </div>
    </Layout>
  );
}

export default function App() {
  const [workspaceMode, setWorkspaceMode] = useState<'microservices' | 'autocompanion'>('microservices');

  return (
    <ErrorBoundary>
      {workspaceMode === 'microservices' ? (
        <MicroservicesApp onOpenAutoCompanion={() => setWorkspaceMode('autocompanion')} />
      ) : (
        <div className="relative">
          <AutoCompanionApp />
          <button
            type="button"
            onClick={() => setWorkspaceMode('microservices')}
            className="fixed bottom-4 right-4 z-50 px-3.5 py-2 text-xs font-medium text-slate-100 bg-slate-900/95 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Back to Microservices Console
          </button>
        </div>
      )}
    </ErrorBoundary>
  );
}
