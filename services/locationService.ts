import { Restaurant, PriceLevel, Location } from '../types';

// Google Places API key - set via environment variable
const GOOGLE_PLACES_API_KEY = import.meta.env.VITE_GOOGLE_PLACES_API_KEY || '';

// Store the Places service instance
let placesService: google.maps.places.PlacesService | null = null;
let mapInstance: google.maps.Map | null = null;

// Initialize Google Maps Places Service
export const initGooglePlaces = (map: google.maps.Map): void => {
  mapInstance = map;
  placesService = new google.maps.places.PlacesService(map);
};

// Get photo URL from Google Places photo reference
export const getGooglePhotoUrl = (photoReference: string, maxWidth: number = 400): string => {
  if (!GOOGLE_PLACES_API_KEY) return '';
  return `https://maps.googleapis.com/maps/api/place/photo?maxwidth=${maxWidth}&photoreference=${photoReference}&key=${GOOGLE_PLACES_API_KEY}`;
};

// Fetch restaurants using Google Places API (via JavaScript API - no CORS issues)
export const fetchGooglePlacesRestaurants = (
  location: Location,
  radiusMeters: number = 3000
): Promise<Restaurant[]> => {
  return new Promise(async (resolve) => {
    try {
      const { places } = await google.maps.places.Place.searchNearby({
        fields: ['id', 'displayName', 'location', 'rating', 'userRatingCount', 'priceLevel', 'photos', 'formattedAddress', 'types'],
        locationRestriction: {
          center: { lat: location.lat, lng: location.lng },
          radius: radiusMeters
        },
        includedPrimaryTypes: ['restaurant'],
        maxResultCount: 20
      });

      const restaurants: Restaurant[] = places.map((place) => {
        let imageUrl = '';
        if (place.photos && place.photos.length > 0) {
          imageUrl = place.photos[0].getURI({ maxWidth: 400 });
        }

        const isHalal = place.displayName?.toLowerCase().includes('halal') ||
                        place.displayName?.toLowerCase().includes('muslim') ||
                        false;

        return {
          id: `gp-${place.id}`,
          name: place.displayName || 'Restaurant',
          location: {
            lat: place.location?.lat() || location.lat,
            lng: place.location?.lng() || location.lng
          },
          rating: place.rating,
          priceLevel: place.priceLevel || 2,
          userRatingCount: place.userRatingCount,
          isHalal,
          source: 'google',
          vicinity: place.formattedAddress || '',
          imageUrl,
          placeId: place.id
        };
      });

      resolve(restaurants);
    } catch (error) {
      console.error('Error fetching Google Places:', error);
      resolve([]);
    }
  });
};

// Get place details including photos
export const getPlaceDetails = (placeId: string): Promise<google.maps.places.PlaceResult | null> => {
  return new Promise((resolve) => {
    if (!placesService) {
      resolve(null);
      return;
    }

    const request: google.maps.places.PlaceDetailsRequest = {
      placeId,
      fields: ['name', 'photos', 'rating', 'price_level', 'formatted_address', 'opening_hours', 'website', 'formatted_phone_number', 'reviews']
    };

    placesService.getDetails(request, (place, status) => {
      if (status === google.maps.places.PlacesServiceStatus.OK && place) {
        resolve(place);
      } else {
        resolve(null);
      }
    });
  });
};

// Fetch from Google Places only - no fallback to ensure data matches Google Maps
export const fetchNearbyRestaurants = async (
  location: Location,
  radiusMeters: number = 3000
): Promise<Restaurant[]> => {
  try {
    // Only use Google Places - ensures restaurants match what's on Google Maps
    if (placesService) {
      const googleRestaurants = await fetchGooglePlacesRestaurants(location, radiusMeters);
      return googleRestaurants;
    }
    
    console.warn('Google Places not initialized');
    return [];
  } catch (error) {
    console.error('Error fetching nearby restaurants:', error);
    return [];
  }
};

// Fetch from OpenStreetMap Overpass API
const fetchFromOverpass = async (location: Location, radiusMeters: number): Promise<Restaurant[]> => {
  const query = `
    [out:json][timeout:25];
    (
      node["amenity"="restaurant"](around:${radiusMeters},${location.lat},${location.lng});
      way["amenity"="restaurant"](around:${radiusMeters},${location.lat},${location.lng});
      node["amenity"="fast_food"](around:${radiusMeters},${location.lat},${location.lng});
      node["amenity"="cafe"](around:${radiusMeters},${location.lat},${location.lng});
    );
    out body center;
  `;

  try {
    const response = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: query,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });

    if (!response.ok) throw new Error('Overpass API failed');

    const data = await response.json();
    
    return data.elements.slice(0, 20).map((element: any, index: number) => {
      const tags = element.tags || {};
      const lat = element.lat || element.center?.lat || location.lat;
      const lng = element.lon || element.center?.lon || location.lng;
      
      const isHalal = 
        tags['diet:halal'] === 'yes' ||
        tags.cuisine?.toLowerCase().includes('halal') ||
        tags.name?.toLowerCase().includes('halal') ||
        false;

      return {
        id: `osm-${element.id}`,
        name: tags.name || 'Restaurant',
        location: { lat, lng },
        rating: tags.stars ? parseFloat(tags.stars) : undefined,
        priceLevel: PriceLevel.MODERATE,
        isHalal,
        source: 'osm' as const,
        vicinity: tags['addr:street'] || tags.cuisine || 'Nearby',
        imageUrl: '' // No fake images - only show real photos
      };
    });
  } catch (error) {
    console.error('Overpass API error:', error);
    return [];
  }
};

// Random food images for restaurants without photos
const foodImages = [
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=600',
  'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?q=80&w=600',
  'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?q=80&w=600',
  'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?q=80&w=600',
  'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?q=80&w=600',
  'https://images.unsplash.com/photo-1565958011703-44f9829ba187?q=80&w=600',
  'https://images.unsplash.com/photo-1476224203421-9ac39bcb3327?q=80&w=600'
];

const getRandomFoodImage = (): string => {
  return foodImages[Math.floor(Math.random() * foodImages.length)];
};

// Check if location services are configured
export const isLocationConfigured = (): boolean => {
  return 'geolocation' in navigator;
};

// Check if Google Places is configured
export const isGooglePlacesConfigured = (): boolean => {
  return !!GOOGLE_PLACES_API_KEY;
};

// Get Google Maps API Key
export const getGoogleMapsApiKey = (): string => {
  return GOOGLE_PLACES_API_KEY;
};
