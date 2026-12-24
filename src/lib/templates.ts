import type { TripPlannerDraft } from '../types';

export const HERO_IMAGE = '/src/assets/images/hero_roadtrip_scenic_1797958195679.jpg';

export interface RouteTemplate {
  id: string;
  title: string;
  subtitle: string;
  distance: string;
  daysLabel: string;
  image: string;
  draft: Partial<TripPlannerDraft>;
}

export const ROUTE_TEMPLATES: RouteTemplate[] = [
  {
    id: 'coastal-loop',
    title: 'Pacific Coast Cliff Drive',
    subtitle: 'Ocean overlooks, coastal towns, and fast-charge stops.',
    distance: '720 km',
    daysLabel: '4 days',
    image: '/src/assets/images/dest_coastal_highway_1797958195376.jpg',
    draft: {
      origin: 'San Francisco',
      destination: 'Santa Barbara',
      days: 4,
      travelers: 2,
      vehicleMode: 'EV',
      budgetTier: 'Comfort',
      interests: 'Scenic coastal viewpoints, boutique cafes, beach sunsets, reliable DC fast chargers',
    },
  },
  {
    id: 'alpine-pass',
    title: 'Alpine High Pass Circuit',
    subtitle: 'Mountain hairpins, glacial valleys, and border compliance.',
    distance: '540 km',
    daysLabel: '3 days',
    image: '/src/assets/images/dest_alpine_pass_1797958194311.jpg',
    draft: {
      origin: 'Zurich',
      destination: 'Innsbruck',
      days: 3,
      travelers: 2,
      vehicleMode: 'Hybrid',
      budgetTier: 'Moderate',
      interests: 'Mountain passes, hiking trailheads, alpine lakes, toll vignette requirements',
    },
  },
  {
    id: 'ev-corridor',
    title: 'Northern EV City Corridor',
    subtitle: 'Low-emission urban stops, hub charging, and rail backups.',
    distance: '480 km',
    daysLabel: '3 days',
    image: '/src/assets/images/dest_city_ev_stop_1797958195489.jpg',
    draft: {
      origin: 'Amsterdam',
      destination: 'Hamburg',
      days: 3,
      travelers: 2,
      vehicleMode: 'EV',
      budgetTier: 'Comfort',
      interests: 'Clean architecture, EV charging plazas, historic waterfronts, low-emission zones',
    },
  },
];
