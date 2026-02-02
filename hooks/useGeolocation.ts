import { useState, useEffect, useCallback, useRef } from 'react';

// Default to KL City Centre if all else fails
const DEFAULT_LOCATION = {
  lat: 3.1390,
  lng: 101.6869
};

const LOCATION_STORAGE_KEY = 'makan-apa-last-location';
const LOCATION_TIMESTAMP_KEY = 'makan-apa-location-timestamp';
const PINNED_LOCATION_KEY = 'makan-apa-pinned-location';
const LOCATION_MAX_AGE = 30 * 60 * 1000; // 30 minutes

interface GeolocationState {
  location: { lat: number; lng: number } | null;
  accuracy: number | null;
  isLoading: boolean;
  error: string | null;
  source: 'gps' | 'network' | 'cached' | 'default' | 'pinned';
  isPinned: boolean;
  pinnedAddress?: string;
}

interface CachedLocation {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
}

// Get cached location from localStorage
const getCachedLocation = (): CachedLocation | null => {
  try {
    const cached = localStorage.getItem(LOCATION_STORAGE_KEY);
    const timestamp = localStorage.getItem(LOCATION_TIMESTAMP_KEY);
    
    if (cached && timestamp) {
      const parsedTime = parseInt(timestamp, 10);
      const age = Date.now() - parsedTime;
      
      // Only use cache if less than 30 minutes old
      if (age < LOCATION_MAX_AGE) {
        const location = JSON.parse(cached);
        return { ...location, timestamp: parsedTime };
      }
    }
  } catch (e) {
    console.warn('Failed to read cached location:', e);
  }
  return null;
};

// Save location to localStorage
const cacheLocation = (lat: number, lng: number, accuracy: number): void => {
  try {
    localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify({ lat, lng, accuracy }));
    localStorage.setItem(LOCATION_TIMESTAMP_KEY, Date.now().toString());
  } catch (e) {
    console.warn('Failed to cache location:', e);
  }
};

// Get pinned location from localStorage
const getPinnedLocation = (): { lat: number; lng: number; address?: string } | null => {
  try {
    const pinned = localStorage.getItem(PINNED_LOCATION_KEY);
    if (pinned) {
      return JSON.parse(pinned);
    }
  } catch (e) {
    console.warn('Failed to read pinned location:', e);
  }
  return null;
};

// Save pinned location to localStorage
const savePinnedLocation = (lat: number, lng: number, address?: string): void => {
  try {
    localStorage.setItem(PINNED_LOCATION_KEY, JSON.stringify({ lat, lng, address }));
  } catch (e) {
    console.warn('Failed to save pinned location:', e);
  }
};

// Clear pinned location
const clearPinnedLocationStorage = (): void => {
  try {
    localStorage.removeItem(PINNED_LOCATION_KEY);
  } catch (e) {
    console.warn('Failed to clear pinned location:', e);
  }
};

export const useGeolocation = () => {
  // Check if there's a pinned location on init
  const initialPinned = getPinnedLocation();
  
  const [state, setState] = useState<GeolocationState>({
    location: initialPinned ? { lat: initialPinned.lat, lng: initialPinned.lng } : null,
    accuracy: initialPinned ? 0 : null,
    isLoading: !initialPinned,
    error: null,
    source: initialPinned ? 'pinned' : 'default',
    isPinned: !!initialPinned,
    pinnedAddress: initialPinned?.address
  });
  
  const watchIdRef = useRef<number | null>(null);
  const hasInitializedRef = useRef(false);

  // Race condition: Try high accuracy first, fall back to low accuracy
  const getLocationWithRace = useCallback((): Promise<{ coords: GeolocationCoordinates; source: 'gps' | 'network' }> => {
    return new Promise((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        reject(new Error('Geolocation not supported'));
        return;
      }

      let resolved = false;
      let attempts = 0;
      const maxAttempts = 2;

      // Attempt 1: High accuracy (GPS) with short timeout
      const tryHighAccuracy = () => {
        attempts++;
        console.log('🛰️ Trying high accuracy GPS...');
        
        const highAccuracyTimeout = setTimeout(() => {
          if (!resolved && attempts < maxAttempts) {
            console.log('⚡ High accuracy timeout, trying network...');
            tryLowAccuracy();
          }
        }, 5000); // 5 second timeout for GPS

        navigator.geolocation.getCurrentPosition(
          (position) => {
            if (!resolved) {
              resolved = true;
              clearTimeout(highAccuracyTimeout);
              console.log('✅ GPS location acquired:', position.coords.accuracy, 'meters');
              resolve({ coords: position.coords, source: 'gps' });
            }
          },
          (error) => {
            clearTimeout(highAccuracyTimeout);
            if (!resolved && attempts < maxAttempts) {
              console.log('⚠️ GPS failed:', error.message, '- trying network...');
              tryLowAccuracy();
            } else if (!resolved) {
              reject(error);
            }
          },
          {
            enableHighAccuracy: true,
            timeout: 5000,
            maximumAge: 60000 // Accept 1 minute old GPS
          }
        );
      };

      // Attempt 2: Low accuracy (Network/WiFi) - much faster
      const tryLowAccuracy = () => {
        attempts++;
        console.log('📶 Trying network location...');

        navigator.geolocation.getCurrentPosition(
          (position) => {
            if (!resolved) {
              resolved = true;
              console.log('✅ Network location acquired:', position.coords.accuracy, 'meters');
              resolve({ coords: position.coords, source: 'network' });
            }
          },
          (error) => {
            if (!resolved) {
              reject(error);
            }
          },
          {
            enableHighAccuracy: false,
            timeout: 10000,
            maximumAge: 300000 // Accept 5 minute old network location
          }
        );
      };

      tryHighAccuracy();
    });
  }, []);

  // Initialize location on mount
  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;

    // If pinned location exists, skip GPS
    if (state.isPinned) {
      console.log('📌 Using pinned location:', state.pinnedAddress || `${state.location?.lat.toFixed(5)}, ${state.location?.lng.toFixed(5)}`);
      return; // No cleanup needed since we're not watching
    }

    const initialize = async () => {
      console.log('🚀 Initializing geolocation...');

      // Step 1: Instantly load from cache if available
      const cached = getCachedLocation();
      if (cached) {
        console.log('💾 Using cached location (age:', Math.round((Date.now() - cached.timestamp) / 1000), 's)');
        setState(prev => ({
          ...prev,
          location: { lat: cached.lat, lng: cached.lng },
          accuracy: cached.accuracy,
          isLoading: true, // Still loading fresh location
          error: null,
          source: 'cached'
        }));
      }

      // Step 2: Race for fresh location
      try {
        const { coords, source } = await getLocationWithRace();
        
        const newLocation = {
          lat: coords.latitude,
          lng: coords.longitude
        };

        // Cache the new location
        cacheLocation(coords.latitude, coords.longitude, coords.accuracy);

        setState({
          location: newLocation,
          accuracy: coords.accuracy,
          isLoading: false,
          error: null,
          source,
          isPinned: false,
          pinnedAddress: undefined
        });

        console.log(`📍 Location ready (${source}):`, newLocation.lat.toFixed(5), newLocation.lng.toFixed(5));

      } catch (error: any) {
        console.error('❌ Geolocation failed:', error.message);

        // Fall back to cached or default
        if (cached) {
          setState(prev => ({
            ...prev,
            isLoading: false,
            error: 'Using cached location - fresh location unavailable'
          }));
        } else {
          console.log('🏙️ Using default location (KL City Centre)');
          setState({
            location: DEFAULT_LOCATION,
            accuracy: null,
            isLoading: false,
            error: 'Location unavailable - showing KL area',
            source: 'default',
            isPinned: false,
            pinnedAddress: undefined
          });
        }
      }
    };

    initialize();

    // Step 3: Watch for location updates in background
    if ('geolocation' in navigator) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const newLocation = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };

          // Only update if not pinned and significantly different (>100m)
          setState(prev => {
            // Don't override pinned locations
            if (prev.isPinned) return prev;
            
            if (prev.location) {
              const distance = calculateDistance(
                prev.location.lat, prev.location.lng,
                newLocation.lat, newLocation.lng
              );
              if (distance < 100) return prev; // Ignore small movements
            }

            console.log('📍 Location updated:', position.coords.accuracy, 'm accuracy');
            cacheLocation(position.coords.latitude, position.coords.longitude, position.coords.accuracy);
            
            return {
              location: newLocation,
              accuracy: position.coords.accuracy,
              isLoading: false,
              error: null,
              source: 'gps',
              isPinned: false,
              pinnedAddress: undefined
            };
          });
        },
        (error) => {
          console.warn('Watch position error:', error.message);
        },
        {
          enableHighAccuracy: true,
          timeout: 30000,
          maximumAge: 30000
        }
      );
    }

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [getLocationWithRace]);

  // Manual refresh function - clears pin and gets fresh GPS
  const refreshLocation = useCallback(async () => {
    // Clear any pinned location when refreshing
    clearPinnedLocationStorage();
    
    setState(prev => ({ ...prev, isLoading: true, isPinned: false, pinnedAddress: undefined }));
    
    try {
      const { coords, source } = await getLocationWithRace();
      
      const newLocation = {
        lat: coords.latitude,
        lng: coords.longitude
      };

      cacheLocation(coords.latitude, coords.longitude, coords.accuracy);

      setState({
        location: newLocation,
        accuracy: coords.accuracy,
        isLoading: false,
        error: null,
        source,
        isPinned: false,
        pinnedAddress: undefined
      });

      return newLocation;
    } catch (error: any) {
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error.message
      }));
      throw error;
    }
  }, [getLocationWithRace]);

  // Pin a custom location
  const setPinnedLocation = useCallback((lat: number, lng: number, address?: string) => {
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      console.error('Invalid latitude or longitude:', lat, lng);
      return;
    }

    console.log('📌 Pinning location:', address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    
    savePinnedLocation(lat, lng, address);
    
    setState({
      location: { lat, lng },
      accuracy: 0, // Pinned locations have exact accuracy
      isLoading: false,
      error: null,
      source: 'pinned',
      isPinned: true,
      pinnedAddress: address
    });
  }, []);

  // Clear pinned location and return to GPS
  const clearPinnedLocation = useCallback(async () => {
    console.log('🔓 Clearing pinned location, returning to GPS...');
    clearPinnedLocationStorage();
    
    setState(prev => ({ ...prev, isLoading: true, isPinned: false, pinnedAddress: undefined }));
    
    // Try to get fresh GPS location
    try {
      const { coords, source } = await getLocationWithRace();
      
      const newLocation = {
        lat: coords.latitude,
        lng: coords.longitude
      };

      cacheLocation(coords.latitude, coords.longitude, coords.accuracy);

      setState({
        location: newLocation,
        accuracy: coords.accuracy,
        isLoading: false,
        error: null,
        source,
        isPinned: false,
        pinnedAddress: undefined
      });

      return newLocation;
    } catch (error: any) {
      // Fall back to cached if available
      const cached = getCachedLocation();
      if (cached) {
        setState({
          location: { lat: cached.lat, lng: cached.lng },
          accuracy: cached.accuracy,
          isLoading: false,
          error: 'Using cached location',
          source: 'cached',
          isPinned: false,
          pinnedAddress: undefined
        });
      } else {
        setState({
          location: DEFAULT_LOCATION,
          accuracy: null,
          isLoading: false,
          error: 'Location unavailable',
          source: 'default',
          isPinned: false,
          pinnedAddress: undefined
        });
      }
    }
  }, [getLocationWithRace]);

  return {
    ...state,
    refreshLocation,
    setPinnedLocation,
    clearPinnedLocation
  };
};

// Haversine formula to calculate distance between two points
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Earth's radius in meters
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

export default useGeolocation;
