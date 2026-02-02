import { Restaurant } from '../types';

// Cache configuration
const CACHE_KEY_PREFIX = 'makan-apa-restaurants-';
const CACHE_DURATION = 15 * 60 * 1000; // 15 minutes
const LOCATION_THRESHOLD = 500; // 500 meters - serve cached if within this distance

interface CachedRestaurants {
  data: Restaurant[];
  location: { lat: number; lng: number };
  timestamp: number;
  radius: number;
}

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

// Generate cache key based on location grid (reduces cache fragmentation)
function getCacheKey(lat: number, lng: number, radius: number): string {
  // Round to 3 decimal places (~111m precision) for cache key
  const gridLat = Math.round(lat * 1000) / 1000;
  const gridLng = Math.round(lng * 1000) / 1000;
  return `${CACHE_KEY_PREFIX}${gridLat}-${gridLng}-${radius}`;
}

// Get cached restaurants if valid
function getCachedRestaurants(lat: number, lng: number, radius: number): Restaurant[] | null {
  try {
    const cacheKey = getCacheKey(lat, lng, radius);
    const cached = localStorage.getItem(cacheKey);
    
    if (!cached) return null;
    
    const parsed: CachedRestaurants = JSON.parse(cached);
    
    // Check if cache is expired
    const age = Date.now() - parsed.timestamp;
    if (age > CACHE_DURATION) {
      console.log('🗑️ Cache expired, will refresh');
      localStorage.removeItem(cacheKey);
      return null;
    }
    
    // Check if location is close enough
    const distance = calculateDistance(lat, lng, parsed.location.lat, parsed.location.lng);
    if (distance > LOCATION_THRESHOLD) {
      console.log(`📍 Location moved ${Math.round(distance)}m, refreshing`);
      return null;
    }
    
    console.log(`💾 Serving ${parsed.data.length} restaurants from cache (${Math.round(age / 1000)}s old)`);
    return parsed.data;
    
  } catch (e) {
    console.warn('Cache read error:', e);
    return null;
  }
}

// Save restaurants to cache
function cacheRestaurants(restaurants: Restaurant[], lat: number, lng: number, radius: number): void {
  try {
    const cacheKey = getCacheKey(lat, lng, radius);
    const cacheData: CachedRestaurants = {
      data: restaurants,
      location: { lat, lng },
      timestamp: Date.now(),
      radius
    };
    
    localStorage.setItem(cacheKey, JSON.stringify(cacheData));
    console.log(`💾 Cached ${restaurants.length} restaurants`);
    
    // Clean old cache entries (keep only last 5)
    cleanOldCache();
  } catch (e) {
    console.warn('Cache write error:', e);
  }
}

// Remove old cache entries to prevent localStorage bloat
function cleanOldCache(): void {
  try {
    const keys = Object.keys(localStorage).filter(k => k.startsWith(CACHE_KEY_PREFIX));
    
    if (keys.length > 5) {
      // Sort by timestamp and remove oldest
      const entries = keys.map(key => {
        try {
          const data = JSON.parse(localStorage.getItem(key) || '{}');
          return { key, timestamp: data.timestamp || 0 };
        } catch {
          return { key, timestamp: 0 };
        }
      }).sort((a, b) => b.timestamp - a.timestamp);
      
      // Remove entries beyond the 5 newest
      entries.slice(5).forEach(({ key }) => {
        localStorage.removeItem(key);
      });
    }
  } catch (e) {
    console.warn('Cache cleanup error:', e);
  }
}

// Clear all restaurant cache
export function clearRestaurantCache(): void {
  try {
    const keys = Object.keys(localStorage).filter(k => k.startsWith(CACHE_KEY_PREFIX));
    keys.forEach(key => localStorage.removeItem(key));
    console.log('🗑️ Restaurant cache cleared');
  } catch (e) {
    console.warn('Cache clear error:', e);
  }
}

// API client configuration
const GOOGLE_API_KEY = import.meta.env.VITE_GOOGLE_PLACES_API_KEY || '';

// Malaysian-optimized restaurant types
const INCLUDED_TYPES = [
  'restaurant',
  'cafe',
  'fast_food_restaurant',
  'breakfast_restaurant',
  'chinese_restaurant',
  'indian_restaurant',
  'japanese_restaurant',
  'korean_restaurant',
  'thai_restaurant',
  'vietnamese_restaurant',
  'middle_eastern_restaurant',
  'seafood_restaurant',
  'barbecue_restaurant',
  'pizza_restaurant',
  'hamburger_restaurant',
  'food_court',
  'coffee_shop',
  'bakery'
];

interface FetchRestaurantsOptions {
  lat: number;
  lng: number;
  radius?: number;
  forceRefresh?: boolean;
}

/**
 * Fetch nearby restaurants with intelligent caching
 * - Checks cache first (if within 500m and <15 min old)
 * - Falls back to Google Places API
 * - Caches new results for future use
 */
export async function fetchNearbyRestaurantsWithCache(
  options: FetchRestaurantsOptions
): Promise<Restaurant[]> {
  const { lat, lng, radius = 3000, forceRefresh = false } = options;

  // Step 1: Check cache (unless force refresh)
  if (!forceRefresh) {
    const cached = getCachedRestaurants(lat, lng, radius);
    if (cached && cached.length > 0) {
      return cached;
    }
  }

  // Step 2: Fetch from API
  console.log('🌐 Fetching fresh restaurants from API...');
  
  try {
    const restaurants = await fetchFromGooglePlaces(lat, lng, radius);
    
    // Step 3: Cache the results
    if (restaurants.length > 0) {
      cacheRestaurants(restaurants, lat, lng, radius);
    }
    
    return restaurants;
  } catch (error) {
    console.error('API fetch failed:', error);
    
    // Fall back to any cached data even if expired
    const staleCache = getCachedRestaurants(lat, lng, radius);
    if (staleCache) {
      console.log('⚠️ Using stale cache as fallback');
      return staleCache;
    }
    
    throw error;
  }
}

/**
 * Fetch restaurants directly from Google Places JavaScript API
 */
async function fetchFromGooglePlaces(lat: number, lng: number, radius: number): Promise<Restaurant[]> {
  // Wait for Google Maps to be loaded
  if (!window.google?.maps?.places) {
    // @ts-ignore
    if (window.google?.maps?.importLibrary) {
      await google.maps.importLibrary('places');
    } else {
      throw new Error('Google Maps not loaded');
    }
  }

  return new Promise((resolve) => {
    const allPlaces: Map<string, Restaurant> = new Map();
    
    // Create a temporary map div for PlacesService
    const tempDiv = document.createElement('div');
    const tempMap = new google.maps.Map(tempDiv);
    const service = new google.maps.places.PlacesService(tempMap);

    const convertToRestaurant = (place: google.maps.places.PlaceResult): Restaurant => {
      let imageUrl = '';
      if (place.photos && place.photos.length > 0) {
        imageUrl = place.photos[0].getUrl({ maxWidth: 400, maxHeight: 300 });
      }

      const isHalal = 
        place.name?.toLowerCase().includes('halal') ||
        place.name?.toLowerCase().includes('muslim') ||
        false;

      return {
        id: `gp-${place.place_id}`,
        name: place.name || 'Restaurant',
        location: {
          lat: place.geometry?.location?.lat() || lat,
          lng: place.geometry?.location?.lng() || lng
        },
        rating: place.rating,
        priceLevel: place.price_level || 2,
        userRatingCount: place.user_ratings_total,
        isHalal,
        source: 'google',
        vicinity: place.vicinity || '',
        imageUrl,
        placeId: place.place_id
      };
    };

    // Fetch with pagination for each type
    const fetchType = async (type: string): Promise<void> => {
      try {
        const { places } = await google.maps.places.Place.searchNearby({
          fields: ['id', 'displayName', 'location', 'rating', 'userRatingCount', 'priceLevel', 'photos', 'formattedAddress', 'types'],
          locationRestriction: {
            center: { lat, lng },
            radius
          },
          includedPrimaryTypes: [type],
          maxResultCount: 20
        });

        if (places && places.length > 0) {
          places.forEach((place) => {
            if (place.id && !allPlaces.has(place.id)) {
              allPlaces.set(place.id, convertToRestaurant(place));
            }
          });
        }
      } catch (error) {
        console.warn('Search failed for type:', type, error);
      }
    };

    // Fetch multiple types in parallel (limited to avoid rate limits)
    const primaryTypes = ['restaurant', 'food', 'cafe'];
    
    Promise.all(primaryTypes.map(type => fetchType(type)))
      .then(() => {
        // Also fetch by distance for nearby small stalls
        return new Promise<void>((distResolve) => {
          service.nearbySearch(
            {
              location: { lat, lng },
              rankBy: google.maps.places.RankBy.DISTANCE,
              type: 'food'
            },
            (results, status) => {
              if (status === google.maps.places.PlacesServiceStatus.OK && results) {
                results.forEach(place => {
                  if (place.place_id && !allPlaces.has(place.place_id)) {
                    allPlaces.set(place.place_id, convertToRestaurant(place));
                  }
                });
              }
              distResolve();
            }
          );
        });
      })
      .then(() => {
        const restaurants = Array.from(allPlaces.values());
        console.log(`✅ Fetched ${restaurants.length} unique restaurants`);
        resolve(restaurants);
      })
      .catch(() => {
        resolve(Array.from(allPlaces.values()));
      });
  });
}

/**
 * Get photo URL from Google Places photo reference
 * Cost-saving: Only call this when actually displaying the photo
 */
export function getPhotoUrl(photoReference: string, maxWidth: number = 400): string {
  if (!photoReference || !GOOGLE_API_KEY) return '';
  
  // New Places API V1 photo format
  if (photoReference.startsWith('places/')) {
    return `https://places.googleapis.com/v1/${photoReference}/media?key=${GOOGLE_API_KEY}&maxWidthPx=${maxWidth}`;
  }
  
  // Legacy photo reference format
  return `https://maps.googleapis.com/maps/api/place/photo?maxwidth=${maxWidth}&photoreference=${photoReference}&key=${GOOGLE_API_KEY}`;
}

export default {
  fetchNearbyRestaurantsWithCache,
  clearRestaurantCache,
  getPhotoUrl
};
