import { useState, useEffect, useCallback, useRef } from 'react';
import { Restaurant, FilterState, PriceLevel } from '../types';
import { useGeolocation } from './useGeolocation';
import { fetchNearbyRestaurantsWithCache, clearRestaurantCache } from '../utils/apiClient';

export const useRestaurants = () => {
  // Use optimized geolocation hook
  const { 
    location: userLocation, 
    accuracy: locationAccuracy,
    isLoading: locationLoading, 
    error: locationError, 
    source: locationSource,
    isPinned: isLocationPinned,
    pinnedAddress,
    refreshLocation,
    setPinnedLocation,
    clearPinnedLocation
  } = useGeolocation();

  // Restaurant state
  const [allRestaurants, setAllRestaurants] = useState<Restaurant[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasFetchedRef = useRef(false);
  const lastFetchLocationRef = useRef<{ lat: number; lng: number } | null>(null);
  
  const [filters, setFilters] = useState<FilterState>({
    radius: 3000,
    priceLevel: [PriceLevel.BUDGET, PriceLevel.MODERATE, PriceLevel.ATAS, PriceLevel.LUXURY],
    halalOnly: false,
    minRating: 0,
  });

  // Fetch restaurants with caching
  const fetchRestaurants = useCallback(async (forceRefresh = false) => {
    if (!userLocation) {
      console.log('⏳ Waiting for location...');
      return;
    }
    
    // Skip if already fetching for this location (within 200m), but always fetch for pinned locations
    if (!forceRefresh && !isLocationPinned && lastFetchLocationRef.current) {
      const distance = calculateDistance(
        userLocation.lat, userLocation.lng,
        lastFetchLocationRef.current.lat, lastFetchLocationRef.current.lng
      );
      if (distance < 200 && hasFetchedRef.current) {
        console.log('📍 Location unchanged, skipping fetch');
        return;
      }
    }
    
    setLoading(true);
    setError(null);
    hasFetchedRef.current = true;
    lastFetchLocationRef.current = userLocation;
    
    console.log(`🍽️ Fetching restaurants (${locationSource} location${isLocationPinned ? ' - PINNED' : ''}, ${locationAccuracy?.toFixed(0) || '?'}m accuracy)`);
    
    try {
      const restaurants = await fetchNearbyRestaurantsWithCache({
        lat: userLocation.lat,
        lng: userLocation.lng,
        radius: filters.radius,
        forceRefresh
      });
      
      if (restaurants.length > 0) {
        setAllRestaurants(restaurants);
        setError(null);
        console.log(`✅ Loaded ${restaurants.length} restaurants`);
      } else {
        setAllRestaurants([]);
      }
    } catch (err) {
      console.error('Failed to fetch restaurants:', err);
      setError('Failed to load restaurants. Pull down to retry.');
    } finally {
      setLoading(false);
    }
  }, [userLocation, filters.radius, locationSource, locationAccuracy, isLocationPinned]);

  // Auto-fetch when location becomes available or changes (including pinned locations)
  useEffect(() => {
    if (userLocation && !locationLoading) {
      // Force refresh when location is pinned to ensure we get restaurants for new location
      fetchRestaurants(isLocationPinned);
    }
  }, [userLocation, locationLoading, isLocationPinned, fetchRestaurants]);

  // Filter Logic
  const applyFilters = useCallback(() => {
    const filtered = allRestaurants.filter(r => {
      if (filters.halalOnly && !r.isHalal) return false;
      if (r.rating && r.rating < filters.minRating) return false;
      if (r.priceLevel && !filters.priceLevel.includes(r.priceLevel)) return false;
      return true; 
    });
    
    setRestaurants(filtered);
  }, [allRestaurants, filters]);

  useEffect(() => {
    if (allRestaurants.length > 0) {
      applyFilters();
    }
  }, [allRestaurants, filters, applyFilters]);

  const addUserRestaurant = (newPlace: Omit<Restaurant, 'id' | 'source'>) => {
    const newRestaurant: Restaurant = {
      ...newPlace,
      id: `user-${Date.now()}`,
      source: 'user',
      imageUrl: newPlace.imageUrl || ''
    };
    setAllRestaurants(prev => [newRestaurant, ...prev]);
  };

  const forceRefresh = useCallback(async () => {
    clearRestaurantCache();
    await fetchRestaurants(true);
  }, [fetchRestaurants]);

  const refreshAll = useCallback(async () => {
    try {
      await refreshLocation();
      await fetchRestaurants(true);
    } catch (e) {
      console.error('Refresh failed:', e);
    }
  }, [refreshLocation, fetchRestaurants]);

  return {
    restaurants,
    allRestaurants,
    loading: loading || locationLoading,
    error: error || locationError,
    userLocation,
    locationAccuracy,
    locationSource,
    isLocationPinned,
    pinnedAddress,
    isWatchingLocation: !locationLoading,
    filters,
    setFilters,
    refresh: fetchRestaurants,
    forceRefresh,
    refreshAll,
    applyFilters,
    addUserRestaurant,
    setPinnedLocation,
    clearPinnedLocation
  };
};

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default useRestaurants;