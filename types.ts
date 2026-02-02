export interface Location {
  lat: number;
  lng: number;
}

export enum PriceLevel {
  BUDGET = 1,
  MODERATE = 2,
  ATAS = 3,
  LUXURY = 4,
}

export interface Restaurant {
  id: string;
  name: string;
  location: Location;
  rating?: number;
  priceLevel?: PriceLevel;
  userRatingCount?: number;
  vicinity?: string;
  isHalal?: boolean;
  source: 'google' | 'user' | 'osm';
  imageUrl?: string;
  cuisine?: string;
  openingHours?: string;
  phone?: string;
  website?: string;
  distance?: number; // distance from user in meters
  placeId?: string; // Google Places ID
}

export interface FilterState {
  radius: number; // in meters
  priceLevel: PriceLevel[];
  halalOnly: boolean;
  minRating: number;
}

export interface VibeResponse {
  comment: string;
}

export interface HiddenGemSubmission {
  name: string;
  priceLevel: PriceLevel;
  isHalal: boolean;
  review: string;
  location: Location;
}

// User Lists Types
export type ListType = 'history' | 'favorites' | 'willVisit';

export interface SavedRestaurant {
  restaurant: Restaurant;
  savedAt: number; // timestamp
  notes?: string;
}

export interface UserLists {
  history: SavedRestaurant[];
  favorites: SavedRestaurant[];
  willVisit: SavedRestaurant[];
}

// View Types
export type AppView = 'slot' | 'list' | 'map' | 'myLists';