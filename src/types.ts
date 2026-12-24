export type VehicleMode = 'EV' | 'Hybrid' | 'Petrol/Diesel' | 'Motorcycle' | 'Transit/Flight';
export type BudgetTier = 'Budget' | 'Moderate' | 'Comfort' | 'Luxury';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'AUD' | 'CAD';
export type TripStatus = 'upcoming' | 'completed';
export type DocumentCategory = 'Vehicle' | 'Personal ID' | 'Insurance' | 'Travel Booking' | 'Other';
export type ExpiryStatus = 'valid' | 'expiring' | 'expired' | 'none';
export type ActiveView =
  | 'dashboard'
  | 'planner'
  | 'trips'
  | 'documents'
  | 'services'
  | 'maps'
  | 'notifications'
  | 'assistant';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  defaultVehicle: VehicleMode;
  defaultCurrency: CurrencyCode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ItineraryStop {
  time: string;
  name: string;
  description: string;
  category: string;
  estimatedCost: number;
  completed?: boolean;
}

export interface ItineraryDay {
  day: number;
  theme: string;
  stops: ItineraryStop[];
}

export interface ChecklistItem {
  id: string;
  label: string;
  category: string;
  done: boolean;
}

export interface BudgetBreakdown {
  fuelOrTransit: number;
  stays: number;
  food: number;
  activitiesAndTolls: number;
}

export interface Trip {
  id: string;
  ownerId: string;
  title: string;
  origin: string;
  destination: string;
  startDate: string;
  days: number;
  travelers: number;
  vehicleMode: VehicleMode;
  budgetTier: BudgetTier;
  currency: CurrencyCode;
  status: TripStatus;
  summary: string;
  totalDistance: string;
  estimatedDuration: string;
  estimatedBudget: number;
  budgetBreakdown: BudgetBreakdown;
  itineraryDays: ItineraryDay[];
  checklist: ChecklistItem[];
  safetyTips: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TravelDocument {
  id: string;
  ownerId: string;
  title: string;
  category: DocumentCategory;
  docNumber: string;
  holderName: string;
  issuer: string;
  issueDate: string;
  expiryDate: string;
  notes: string;
  keyDetails: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VehicleService {
  id: string;
  ownerId: string;
  vehicleName: string;
  serviceName: string;
  serviceDate: string;
  expiryDate: string;
  odometerKm: number;
  cost: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedMap {
  id: string;
  ownerId: string;
  title: string;
  origin: string;
  destination: string;
  distanceText: string;
  durationText: string;
  waypoints: string[];
  routeNotes: string;
  sourceTripId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  id: string;
  type: 'service' | 'document' | 'trip';
  severity: 'expired' | 'expiring' | 'upcoming';
  title: string;
  subtitle: string;
  daysLabel: string;
  targetView: ActiveView;
  targetId?: string;
}

export interface TripPlannerDraft {
  origin: string;
  destination: string;
  startDate: string;
  days: number;
  travelers: number;
  vehicleMode: VehicleMode;
  budgetTier: BudgetTier;
  currency: CurrencyCode;
  interests: string;
  notes: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}
