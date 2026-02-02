import React, { useEffect, useRef, useState } from 'react';
import { Restaurant, Location, PriceLevel } from '../types';
import { fetchNearbyRestaurants } from '../services/locationService';

// Google Places API key for restaurant images
const GOOGLE_PLACES_API_KEY = import.meta.env.VITE_GOOGLE_PLACES_API_KEY || '';

interface MapViewProps {
  restaurants: Restaurant[];
  userLocation: Location | null;
  selectedRestaurant: Restaurant | null;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  onToggleFavorite: (restaurant: Restaurant) => void;
  onToggleWillVisit: (restaurant: Restaurant) => void;
  isFavorite: (id: string) => boolean;
  isWillVisit: (id: string) => boolean;
  onRestaurantsLoaded?: (restaurants: Restaurant[]) => void;
}

// Store Places service
let placesService: google.maps.places.PlacesService | null = null;

export const MapView: React.FC<MapViewProps> = ({
  restaurants,
  userLocation,
  selectedRestaurant,
  onSelectRestaurant,
  onToggleFavorite,
  onToggleWillVisit,
  isFavorite,
  isWillVisit,
  onRestaurantsLoaded
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [googleLoaded, setGoogleLoaded] = useState(false);
  const [mapInstance, setMapInstance] = useState<any>(null);
  const [markersLayer, setMarkersLayer] = useState<any>(null);
  const [userMarker, setUserMarker] = useState<any>(null);
  const [accuracyCircle, setAccuracyCircle] = useState<any>(null);
  const [googleRestaurants, setGoogleRestaurants] = useState<Restaurant[]>([]);
  const [isLoadingPlaces, setIsLoadingPlaces] = useState(false);
  const [isTrackingLocation, setIsTrackingLocation] = useState(true);

  // Load Leaflet CSS and JS
  useEffect(() => {
    // Check if Leaflet is already loaded
    if ((window as any).L) {
      setMapLoaded(true);
      return;
    }

    // Load Leaflet CSS
    const linkEl = document.createElement('link');
    linkEl.rel = 'stylesheet';
    linkEl.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(linkEl);

    // Load Leaflet JS
    const scriptEl = document.createElement('script');
    scriptEl.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    scriptEl.onload = () => setMapLoaded(true);
    document.head.appendChild(scriptEl);
  }, []);

  // Load Google Maps Places library (for restaurant data with photos)
  useEffect(() => {
    if (!GOOGLE_PLACES_API_KEY) {
      console.warn('Google Places API key not found');
      return;
    }
    if ((window as any).google?.maps?.places) {
      setGoogleLoaded(true);
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_PLACES_API_KEY}&libraries=places`;
    script.onload = () => {
      console.log('Google Places API loaded');
      setGoogleLoaded(true);
    };
    script.onerror = (e) => {
      console.error('Failed to load Google Places API:', e);
    };
    document.head.appendChild(script);
  }, []);

  // Initialize map when Leaflet is loaded and user location is available
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || !userLocation) return;
    if (mapInstance) return; // Already initialized

    const L = (window as any).L;
    
    // Create map centered on user location
    const map = L.map(mapRef.current).setView([userLocation.lat, userLocation.lng], 15);
    
    // Add OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    // Add user location marker with pulsing blue dot
    const userIcon = L.divIcon({
      html: '<div class="user-location-pulse"></div>',
      className: 'user-location-container',
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });
    
    const uMarker = L.marker([userLocation.lat, userLocation.lng], { icon: userIcon })
      .addTo(map)
      .bindPopup('<b>You are here</b>');
    setUserMarker(uMarker);

    // Add accuracy circle around user location
    const circle = L.circle([userLocation.lat, userLocation.lng], {
      radius: 50,
      color: '#4285F4',
      fillColor: '#4285F4',
      fillOpacity: 0.15,
      weight: 1
    }).addTo(map);
    setAccuracyCircle(circle);

    // Create a layer group for restaurant markers
    const markers = L.layerGroup().addTo(map);
    
    setMapInstance(map);
    setMarkersLayer(markers);

    return () => {
      map.remove();
      setMapInstance(null);
      setMarkersLayer(null);
    };
  }, [mapLoaded, userLocation]);

  // Initialize Places service and fetch restaurants with photos
  useEffect(() => {
    if (!googleLoaded || !userLocation || !mapInstance) return;
    if (placesService || isLoadingPlaces) return;

    setIsLoadingPlaces(true);

    // Create a hidden div for Places service
    const placesDiv = document.createElement('div');
    const tempMap = new google.maps.Map(placesDiv);
    placesService = new google.maps.places.PlacesService(tempMap);

    // Fetch nearby restaurants with photos
    const request: google.maps.places.PlaceSearchRequest = {
      location: new google.maps.LatLng(userLocation.lat, userLocation.lng),
      radius: 3000,
      type: 'restaurant'
    };

    placesService.nearbySearch(request, (results, status) => {
      console.log('Places API status:', status, 'Results:', results?.length || 0);
      if (status === google.maps.places.PlacesServiceStatus.OK && results) {
        const places: Restaurant[] = results.map((place) => {
          let imageUrl = 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=400';
          if (place.photos && place.photos.length > 0) {
            imageUrl = place.photos[0].getUrl({ maxWidth: 400 });
          }

          const isHalal = place.name?.toLowerCase().includes('halal') || false;

          return {
            id: `google-${place.place_id}`,
            name: place.name || 'Unknown Restaurant',
            location: {
              lat: place.geometry?.location?.lat() || userLocation.lat,
              lng: place.geometry?.location?.lng() || userLocation.lng
            },
            rating: place.rating,
            priceLevel: (place.price_level as PriceLevel) || PriceLevel.MODERATE,
            userRatingCount: place.user_ratings_total,
            isHalal,
            source: 'google' as const,
            vicinity: place.vicinity || 'Nearby',
            imageUrl
          };
        });

        console.log('Loaded restaurants:', places.length);
        setGoogleRestaurants(places);
        if (onRestaurantsLoaded) {
          onRestaurantsLoaded(places);
        }
        setIsLoadingPlaces(false);
      } else {
        console.error('Places API error:', status, '- Falling back to OSM');
        // Fallback to OpenStreetMap Overpass API
        fetchFromOSM();
      }
    });
  }, [googleLoaded, userLocation, mapInstance, onRestaurantsLoaded]);

  // Fallback: Fetch from OpenStreetMap when Google fails or isn't available
  const fetchFromOSM = async () => {
    if (!userLocation) return;
    
    try {
      console.log('Fetching from OpenStreetMap...');
      const osmRestaurants = await fetchNearbyRestaurants(userLocation, 3000);
      console.log('OSM restaurants loaded:', osmRestaurants.length);
      setGoogleRestaurants(osmRestaurants);
      if (onRestaurantsLoaded) {
        onRestaurantsLoaded(osmRestaurants);
      }
    } catch (error) {
      console.error('OSM fetch error:', error);
    } finally {
      setIsLoadingPlaces(false);
    }
  };

  // If Google Places isn't available, use OSM directly
  useEffect(() => {
    if (!GOOGLE_PLACES_API_KEY && userLocation && mapInstance && !isLoadingPlaces && googleRestaurants.length === 0) {
      setIsLoadingPlaces(true);
      fetchFromOSM();
    }
  }, [userLocation, mapInstance, isLoadingPlaces, googleRestaurants.length]);

  // Update user location marker in real-time
  useEffect(() => {
    if (!userMarker || !userLocation) return;
    userMarker.setLatLng([userLocation.lat, userLocation.lng]);
    
    // Update accuracy circle position too
    if (accuracyCircle) {
      accuracyCircle.setLatLng([userLocation.lat, userLocation.lng]);
    }
    
    // Auto-center map on user if tracking is enabled
    if (isTrackingLocation && mapInstance) {
      mapInstance.panTo([userLocation.lat, userLocation.lng], { animate: true, duration: 0.5 });
    }
  }, [userLocation, userMarker, accuracyCircle, isTrackingLocation, mapInstance]);

  // Update restaurant markers when restaurants change
  useEffect(() => {
    if (!mapInstance || !markersLayer) return;

    const L = (window as any).L;
    
    // Clear existing markers
    markersLayer.clearLayers();

    // Combine restaurants with Google Places data
    const allRestaurants = [...restaurants, ...googleRestaurants];
    const seen = new Set<string>();
    const uniqueRestaurants = allRestaurants.filter(r => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    });

    // Add markers for each restaurant
    uniqueRestaurants.forEach((restaurant) => {
      const isFav = isFavorite(restaurant.id);
      const isWill = isWillVisit(restaurant.id);
      const isSelected = selectedRestaurant?.id === restaurant.id;
      
      // Choose icon and color based on status
      let iconHtml = '🍽️';
      let bgColor = '#ff6b00';
      if (isFav) { iconHtml = '❤️'; bgColor = '#ef4444'; }
      else if (isWill) { iconHtml = '📌'; bgColor = '#f59e0b'; }
      
      const restaurantIcon = L.divIcon({
        html: `<div class="restaurant-marker ${isSelected ? 'selected' : ''}" style="background: white; border: 3px solid ${bgColor}; border-radius: 50%; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; font-size: 18px; box-shadow: 0 2px 8px rgba(0,0,0,0.3);">${iconHtml}</div>`,
        className: 'restaurant-icon-wrapper',
        iconSize: [36, 36],
        iconAnchor: [18, 18]
      });

      const marker = L.marker([restaurant.location.lat, restaurant.location.lng], { icon: restaurantIcon });
      
      // Create popup with image
      const popupContent = `
        <div style="width: 200px; font-family: system-ui, sans-serif;">
          <img src="${restaurant.imageUrl}" style="width: 100%; height: 100px; object-fit: cover; border-radius: 8px; margin-bottom: 8px;" onerror="this.src='https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=400'" />
          <strong style="font-size: 14px; display: block; margin-bottom: 4px;">${restaurant.name}</strong>
          ${restaurant.rating ? `<div style="color: #f59e0b; margin-bottom: 4px;">⭐ ${restaurant.rating} ${restaurant.priceLevel ? '• ' + '$'.repeat(restaurant.priceLevel) : ''}</div>` : ''}
          ${restaurant.vicinity ? `<div style="color: #666; font-size: 12px; margin-bottom: 4px;">${restaurant.vicinity}</div>` : ''}
          ${restaurant.isHalal ? '<div style="color: #22c55e; font-size: 12px;">✓ Halal</div>' : ''}
        </div>
      `;
      
      marker.bindPopup(popupContent);
      marker.on('click', () => {
        onSelectRestaurant(restaurant);
      });
      
      markersLayer.addLayer(marker);
    });

  }, [restaurants, googleRestaurants, mapInstance, markersLayer, selectedRestaurant, isFavorite, isWillVisit]);

  // Pan to selected restaurant
  useEffect(() => {
    if (!mapInstance || !selectedRestaurant) return;
    
    mapInstance.flyTo([selectedRestaurant.location.lat, selectedRestaurant.location.lng], 17, {
      duration: 0.5
    });
  }, [selectedRestaurant, mapInstance]);

  // Add custom styles for markers
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      .user-location-container {
        background: transparent !important;
        border: none !important;
      }
      .user-location-pulse {
        width: 20px;
        height: 20px;
        background: #4285F4;
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 0 0 0 rgba(66, 133, 244, 0.4);
        animation: pulse 2s infinite;
      }
      @keyframes pulse {
        0% { box-shadow: 0 0 0 0 rgba(66, 133, 244, 0.4); }
        70% { box-shadow: 0 0 0 20px rgba(66, 133, 244, 0); }
        100% { box-shadow: 0 0 0 0 rgba(66, 133, 244, 0); }
      }
      .restaurant-icon-wrapper {
        background: transparent !important;
        border: none !important;
      }
      .restaurant-marker.selected {
        transform: scale(1.2);
        box-shadow: 0 4px 12px rgba(255, 107, 0, 0.5) !important;
      }
      .leaflet-popup-content-wrapper {
        border-radius: 12px;
        box-shadow: 0 4px 20px rgba(0,0,0,0.15);
      }
    `;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);

  if (!userLocation) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <span className="loading loading-spinner loading-lg text-primary"></span>
        <p className="mt-4 text-slate-500">Getting your location...</p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      {/* Map Container */}
      <div ref={mapRef} className="h-full w-full rounded-xl overflow-hidden" />
      
      {(!mapLoaded || isLoadingPlaces) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-base-200/80 rounded-xl z-[1000]">
          <span className="loading loading-spinner loading-lg text-primary"></span>
          <p className="mt-2 text-sm text-slate-500">
            {!mapLoaded ? 'Loading map...' : 'Finding restaurants near you...'}
          </p>
        </div>
      )}

      {/* Restaurant count badge */}
      <div className="absolute top-4 left-4 z-[1000]">
        <div className="badge badge-lg bg-white shadow-md border-0">
          🍽️ {googleRestaurants.length + restaurants.length} nearby
        </div>
      </div>

      {/* Selected Restaurant Card */}
      {selectedRestaurant && (
        <div className="absolute bottom-4 left-4 right-4 z-[1000]">
          <div className="card card-side bg-base-100 shadow-xl">
            <figure className="w-24 h-24 flex-shrink-0">
              <img
                src={selectedRestaurant.imageUrl || 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=200'}
                alt={selectedRestaurant.name}
                className="w-full h-full object-cover"
              />
            </figure>
            <div className="card-body p-3">
              <h3 className="font-bold text-sm">{selectedRestaurant.name}</h3>
              <div className="flex gap-1 flex-wrap">
                {selectedRestaurant.rating && (
                  <span className="badge badge-sm bg-green-100 text-green-700 border-none">
                    {selectedRestaurant.rating} ★
                  </span>
                )}
                {selectedRestaurant.isHalal && (
                  <span className="badge badge-sm bg-green-50 text-green-600 border-green-200">
                    Halal
                  </span>
                )}
              </div>
              <div className="flex gap-2 mt-1">
                <button
                  className={`btn btn-xs ${isFavorite(selectedRestaurant.id) ? 'btn-error' : 'btn-ghost'}`}
                  onClick={() => onToggleFavorite(selectedRestaurant)}
                >
                  {isFavorite(selectedRestaurant.id) ? '❤️' : '🤍'}
                </button>
                <button
                  className={`btn btn-xs ${isWillVisit(selectedRestaurant.id) ? 'btn-warning' : 'btn-ghost'}`}
                  onClick={() => onToggleWillVisit(selectedRestaurant)}
                >
                  {isWillVisit(selectedRestaurant.id) ? '📌' : '📍'}
                </button>
                <button
                  className="btn btn-xs btn-primary"
                  onClick={() => {
                    const { lat, lng } = selectedRestaurant.location;
                    window.open(`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`, '_blank');
                  }}
                >
                  Navigate
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Map Controls */}
      <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2">
        <button
          className={`btn btn-sm btn-circle shadow-md ${isTrackingLocation ? 'bg-blue-500 text-white' : 'bg-white'}`}
          onClick={() => {
            setIsTrackingLocation(!isTrackingLocation);
            if (!isTrackingLocation && mapInstance && userLocation) {
              mapInstance.flyTo([userLocation.lat, userLocation.lng], 15, { duration: 0.5 });
            }
          }}
          title={isTrackingLocation ? 'Stop tracking' : 'Track my location'}
        >
          {isTrackingLocation ? '🔵' : '📍'}
        </button>
        <button
          className="btn btn-sm btn-circle bg-white shadow-md"
          onClick={() => {
            if (mapInstance && userLocation) {
              mapInstance.flyTo([userLocation.lat, userLocation.lng], 15, { duration: 0.5 });
            }
          }}
          title="Center on my location"
        >
          🎯
        </button>
      </div>

      {/* Location tracking indicator */}
      {isTrackingLocation && (
        <div className="absolute top-16 left-4 z-[1000]">
          <div className="badge badge-sm bg-blue-500 text-white border-0 gap-1">
            <span className="animate-pulse">●</span> Live tracking
          </div>
        </div>
      )}
    </div>
  );
};
