import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  BudgetTier,
  ChecklistItem,
  CurrencyCode,
  DocumentCategory,
  ItineraryDay,
  SavedMap,
  TravelDocument,
  Trip,
  UserProfile,
  VehicleMode,
  VehicleService,
} from '../types';

const VEHICLES: VehicleMode[] = ['EV', 'Hybrid', 'Petrol/Diesel', 'Motorcycle', 'Transit/Flight'];
const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD'];
const BUDGETS: BudgetTier[] = ['Budget', 'Moderate', 'Comfort', 'Luxury'];
const DOC_CATEGORIES: DocumentCategory[] = [
  'Vehicle',
  'Personal ID',
  'Insurance',
  'Travel Booking',
  'Other',
];

function clip(value: unknown, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function clampNum(value: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

function safeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const profile: UserProfile = {
      uid: user.uid,
      displayName: clip(user.displayName || user.email?.split('@')[0] || 'Traveler', 120),
      email: clip(user.email || 'user@example.com', 200),
      photoURL: clip(user.photoURL || '', 600),
      defaultVehicle: 'EV',
      defaultCurrency: 'INR',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: {
    defaultVehicle: VehicleMode;
    defaultCurrency: CurrencyCode;
    displayName: string;
    photoURL: string;
    email: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clip(updates.displayName || 'Traveler', 120),
      photoURL: clip(updates.photoURL || '', 600),
      defaultVehicle: VEHICLES.includes(updates.defaultVehicle) ? updates.defaultVehicle : 'EV',
      defaultCurrency: CURRENCIES.includes(updates.defaultCurrency) ? updates.defaultCurrency : 'INR',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeTrips(
  uid: string,
  onData: (trips: Trip[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'trips';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: Trip[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<Trip, 'id'>),
        id: d.id,
      }));
      rows.sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return tb - ta;
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createTrip(
  uid: string,
  payload: Omit<Trip, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('trip');
  const path = `trips/${id}`;

  const cleanDays = payload.itineraryDays.slice(0, 14).map((d, idx) => ({
    day: Math.round(clampNum(d.day, 1, 14, idx + 1)),
    theme: clip(d.theme || `Day ${idx + 1}`, 120),
    stops: Array.isArray(d.stops)
      ? d.stops.slice(0, 10).map((s) => ({
          time: clip(s.time || '', 30),
          name: clip(s.name || 'Stop', 120),
          description: clip(s.description || '', 400),
          category: clip(s.category || 'Landmark', 40),
          estimatedCost: clampNum(s.estimatedCost, 0, 1000000, 0),
          completed: Boolean(s.completed),
        }))
      : [],
  }));

  const cleanChecklist = payload.checklist.slice(0, 40).map((item, idx) => ({
    id: clip(item.id || `item_${idx}`, 40),
    label: clip(item.label || 'Checklist item', 160),
    category: clip(item.category || 'Packing', 40),
    done: Boolean(item.done),
  }));

  const cleanTips = payload.safetyTips.slice(0, 12).map((t) => clip(t, 240)).filter(Boolean);

  const docData = {
    ownerId: uid,
    title: clip(payload.title || `${payload.origin} to ${payload.destination}`, 140),
    origin: clip(payload.origin, 120),
    destination: clip(payload.destination, 120),
    startDate: clip(payload.startDate || '', 20),
    days: Math.round(clampNum(payload.days, 1, 14, 1)),
    travelers: Math.round(clampNum(payload.travelers, 1, 20, 1)),
    vehicleMode: VEHICLES.includes(payload.vehicleMode) ? payload.vehicleMode : 'EV',
    budgetTier: BUDGETS.includes(payload.budgetTier) ? payload.budgetTier : 'Moderate',
    currency: CURRENCIES.includes(payload.currency) ? payload.currency : 'INR',
    status: 'upcoming' as const,
    summary: clip(payload.summary, 1000),
    totalDistance: clip(payload.totalDistance, 60),
    estimatedDuration: clip(payload.estimatedDuration, 60),
    estimatedBudget: clampNum(payload.estimatedBudget, 0, 100000000, 0),
    budgetBreakdown: {
      fuelOrTransit: clampNum(payload.budgetBreakdown?.fuelOrTransit, 0, 100000000, 0),
      stays: clampNum(payload.budgetBreakdown?.stays, 0, 100000000, 0),
      food: clampNum(payload.budgetBreakdown?.food, 0, 100000000, 0),
      activitiesAndTolls: clampNum(payload.budgetBreakdown?.activitiesAndTolls, 0, 100000000, 0),
    },
    itineraryDays: cleanDays,
    checklist: cleanChecklist,
    safetyTips: cleanTips,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'trips', id), docData);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTripProgress(
  tripId: string,
  checklist: ChecklistItem[],
  itineraryDays: ItineraryDay[]
): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    await updateDoc(doc(db, 'trips', tripId), {
      checklist: checklist.slice(0, 40),
      itineraryDays: itineraryDays.slice(0, 14),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markTripCompleted(tripId: string): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    await updateDoc(doc(db, 'trips', tripId), {
      status: 'completed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeTrip(tripId: string): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    await deleteDoc(doc(db, 'trips', tripId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeDocuments(
  uid: string,
  onData: (docs: TravelDocument[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'documents';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: TravelDocument[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<TravelDocument, 'id'>),
        id: d.id,
      }));
      rows.sort((a, b) => {
        if (a.expiryDate && b.expiryDate) return a.expiryDate.localeCompare(b.expiryDate);
        if (a.expiryDate) return -1;
        if (b.expiryDate) return 1;
        return a.title.localeCompare(b.title);
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createDocumentRecord(
  uid: string,
  payload: Omit<TravelDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('doc');
  const path = `documents/${id}`;
  const docData = {
    ownerId: uid,
    title: clip(payload.title || 'Untitled Document', 140),
    category: DOC_CATEGORIES.includes(payload.category) ? payload.category : 'Other',
    docNumber: clip(payload.docNumber, 80),
    holderName: clip(payload.holderName, 120),
    issuer: clip(payload.issuer, 120),
    issueDate: clip(payload.issueDate, 20),
    expiryDate: clip(payload.expiryDate, 20),
    notes: clip(payload.notes, 1000),
    keyDetails: (payload.keyDetails || []).slice(0, 12).map((k) => clip(k, 200)).filter(Boolean),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'documents', id), docData);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDocumentRecord(
  docId: string,
  payload: Omit<TravelDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `documents/${docId}`;
  try {
    await updateDoc(doc(db, 'documents', docId), {
      title: clip(payload.title || 'Untitled Document', 140),
      category: DOC_CATEGORIES.includes(payload.category) ? payload.category : 'Other',
      docNumber: clip(payload.docNumber, 80),
      holderName: clip(payload.holderName, 120),
      issuer: clip(payload.issuer, 120),
      issueDate: clip(payload.issueDate, 20),
      expiryDate: clip(payload.expiryDate, 20),
      notes: clip(payload.notes, 1000),
      keyDetails: (payload.keyDetails || []).slice(0, 12).map((k) => clip(k, 200)).filter(Boolean),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeDocumentRecord(docId: string): Promise<void> {
  const path = `documents/${docId}`;
  try {
    await deleteDoc(doc(db, 'documents', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Vehicle Service & Maintenance CRUD
export function subscribeServices(
  uid: string,
  onData: (rows: VehicleService[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'services';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: VehicleService[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<VehicleService, 'id'>),
        id: d.id,
      }));
      rows.sort((a, b) => {
        if (a.expiryDate && b.expiryDate) return a.expiryDate.localeCompare(b.expiryDate);
        if (a.expiryDate) return -1;
        if (b.expiryDate) return 1;
        return a.serviceName.localeCompare(b.serviceName);
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createServiceRecord(
  uid: string,
  payload: Omit<VehicleService, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('svc');
  const path = `services/${id}`;
  const docData = {
    ownerId: uid,
    vehicleName: clip(payload.vehicleName || 'My Vehicle', 100),
    serviceName: clip(payload.serviceName || 'General Service', 120),
    serviceDate: clip(payload.serviceDate, 20),
    expiryDate: clip(payload.expiryDate, 20),
    odometerKm: clampNum(payload.odometerKm, 0, 5000000, 0),
    cost: clampNum(payload.cost, 0, 10000000, 0),
    notes: clip(payload.notes, 600),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'services', id), docData);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateServiceRecord(
  serviceId: string,
  payload: Omit<VehicleService, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `services/${serviceId}`;
  try {
    await updateDoc(doc(db, 'services', serviceId), {
      vehicleName: clip(payload.vehicleName || 'My Vehicle', 100),
      serviceName: clip(payload.serviceName || 'General Service', 120),
      serviceDate: clip(payload.serviceDate, 20),
      expiryDate: clip(payload.expiryDate, 20),
      odometerKm: clampNum(payload.odometerKm, 0, 5000000, 0),
      cost: clampNum(payload.cost, 0, 10000000, 0),
      notes: clip(payload.notes, 600),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeServiceRecord(serviceId: string): Promise<void> {
  const path = `services/${serviceId}`;
  try {
    await deleteDoc(doc(db, 'services', serviceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Downloaded Maps / Offline Routes CRUD
export function subscribeSavedMaps(
  uid: string,
  onData: (rows: SavedMap[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'savedMaps';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: SavedMap[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<SavedMap, 'id'>),
        id: d.id,
      }));
      rows.sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return tb - ta;
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createSavedMapRecord(
  uid: string,
  payload: Omit<SavedMap, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = safeId('map');
  const path = `savedMaps/${id}`;
  const docData = {
    ownerId: uid,
    title: clip(payload.title || `${payload.origin} to ${payload.destination}`, 140),
    origin: clip(payload.origin, 120),
    destination: clip(payload.destination, 120),
    distanceText: clip(payload.distanceText, 60),
    durationText: clip(payload.durationText, 60),
    waypoints: (payload.waypoints || []).slice(0, 20).map((w) => clip(w, 80)).filter(Boolean),
    routeNotes: clip(payload.routeNotes, 1500),
    sourceTripId: clip(payload.sourceTripId, 128),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'savedMaps', id), docData);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeSavedMapRecord(mapId: string): Promise<void> {
  const path = `savedMaps/${mapId}`;
  try {
    await deleteDoc(doc(db, 'savedMaps', mapId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
