import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Restaurant, Location, PriceLevel } from '../types';

// Fix Leaflet default icon issue
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Custom icons
const createIcon = (emoji: string, color: string, size: number = 36) => {
  return new L.DivIcon({
    html: `<div style="
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      background: white;
      border: 3px solid ${color};
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: ${size * 0.5}px;
      box-shadow: 0 2px 6px rgba(0,0,0,0.3);
    ">${emoji}</div>`,
    className: 'custom-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
};

const userIcon = new L.DivIcon({
  html: `<div style="
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: #4285F4;
    border: 4px solid white;
    box-shadow: 0 2px 6px rgba(0,0,0,0.3);
  "></div>`,
  className: 'user-marker',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

interface GoogleMapViewProps {
  restaurants: Restaurant[];
  userLocation: Location | null;
  selectedRestaurant: Restaurant | null;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  onToggleFavorite: (restaurant: Restaurant) => void;
  onToggleWillVisit: (restaurant: Restaurant) => void;
  isFavorite: (id: string) => boolean;
  isWillVisit: (id: string) => boolean;
}

// Component to handle map center updates
const MapController: React.FC<{
  center: Location;
  selectedRestaurant: Restaurant | null;
  isTracking: boolean;
}> = ({ center, selectedRestaurant, isTracking }) => {
  const map = useMap();

  useEffect(() => {
    if (selectedRestaurant) {
      map.setView([selectedRestaurant.location.lat, selectedRestaurant.location.lng], 17);
    } else if (isTracking) {
      map.setView([center.lat, center.lng], map.getZoom());
    }
  }, [center, selectedRestaurant, isTracking, map]);

  return null;
};

export const GoogleMapView: React.FC<GoogleMapViewProps> = ({
  restaurants,
  userLocation,
  selectedRestaurant,
  onSelectRestaurant,
  onToggleFavorite,
  onToggleWillVisit,
  isFavorite,
  isWillVisit
}) => {
  const [isTrackingLocation, setIsTrackingLocation] = useState(true);

  // Remove duplicates and filter out invalid restaurants
  const uniqueRestaurants = useMemo(() => {
    const seen = new Set<string>();
    return restaurants.filter(r => {
      // Validate restaurant has valid location data
      if (!r || !r.location || typeof r.location.lat !== 'number' || typeof r.location.lng !== 'number') {
        return false;
      }
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    });
  }, [restaurants]);

  const centerOnUser = useCallback(() => {
    setIsTrackingLocation(true);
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
      <div className="h-full w-full rounded-xl overflow-hidden">
        <MapContainer
          center={[userLocation.lat, userLocation.lng]}
          zoom={15}
          style={{ height: '100%', width: '100%' }}
          zoomControl={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          
          <MapController 
            center={userLocation} 
            selectedRestaurant={selectedRestaurant}
            isTracking={isTrackingLocation}
          />

          {/* User location marker */}
          <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
            <Popup>You are here</Popup>
          </Marker>

          {/* Accuracy circle */}
          <Circle 
            center={[userLocation.lat, userLocation.lng]}
            radius={100}
            pathOptions={{ 
              color: '#4285F4', 
              fillColor: '#4285F4', 
              fillOpacity: 0.1,
              weight: 1
            }}
          />

          {/* Restaurant markers */}
          {uniqueRestaurants.map((restaurant) => {
            const isFav = isFavorite(restaurant.id);
            const isWill = isWillVisit(restaurant.id);
            const isSelected = selectedRestaurant?.id === restaurant.id;
            
            const icon = isFav 
              ? createIcon('❤️', '#ef4444', isSelected ? 44 : 36)
              : isWill 
              ? createIcon('📌', '#f59e0b', isSelected ? 44 : 36)
              : createIcon('🍽️', '#ff6b00', isSelected ? 44 : 36);

            return (
              <Marker
                key={restaurant.id}
                position={[restaurant.location.lat, restaurant.location.lng]}
                icon={icon}
                eventHandlers={{
                  click: () => {
                    onSelectRestaurant(restaurant);
                    setIsTrackingLocation(false);
                  },
                }}
              >
                <Popup>
                  <div className="min-w-[180px]">
                    {restaurant.imageUrl && (
                      <img 
                        src={restaurant.imageUrl} 
                        alt={restaurant.name}
                        className="w-full h-24 object-cover rounded-lg mb-2"
                      />
                    )}
                    <strong className="text-sm">{restaurant.name}</strong>
                    {restaurant.rating && (
                      <div className="text-amber-500 text-xs mt-1">⭐ {restaurant.rating}</div>
                    )}
                    {restaurant.vicinity && (
                      <div className="text-slate-500 text-xs mt-1 truncate">{restaurant.vicinity}</div>
                    )}
                    {restaurant.isHalal && (
                      <div className="text-green-600 text-xs mt-1">✓ Halal</div>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {/* Restaurant count */}
      <div className="absolute top-4 left-4 z-[1000]">
        <div className="badge badge-lg bg-white shadow-md border-0">
          🍽️ {uniqueRestaurants.length} nearby
        </div>
      </div>

      {/* Live tracking indicator */}
      {isTrackingLocation && (
        <div className="absolute top-14 left-4 z-[1000]">
          <div className="badge badge-sm bg-blue-500 text-white border-0 gap-1">
            <span className="animate-pulse">●</span> Live
          </div>
        </div>
      )}

      {/* Selected Restaurant Card */}
      {selectedRestaurant && (
        <div className="absolute bottom-20 left-4 right-4 z-[1000]">
          <div className="card card-side bg-base-100 shadow-xl">
            <figure className="w-28 h-28 flex-shrink-0">
              {selectedRestaurant.imageUrl ? (
                <img
                  src={selectedRestaurant.imageUrl}
                  alt={selectedRestaurant.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-base-200 flex items-center justify-center text-4xl">🍽️</div>
              )}
            </figure>
            <div className="card-body p-3 flex-1">
              <h3 className="font-bold text-sm line-clamp-1">{selectedRestaurant.name}</h3>
              <div className="flex gap-1 flex-wrap">
                {selectedRestaurant.rating && (
                  <span className="badge badge-sm bg-amber-100 text-amber-700 border-none">
                    ⭐ {selectedRestaurant.rating}
                  </span>
                )}
                {selectedRestaurant.priceLevel && (
                  <span className="badge badge-sm badge-ghost">
                    {'$'.repeat(selectedRestaurant.priceLevel)}
                  </span>
                )}
                {selectedRestaurant.isHalal && (
                  <span className="badge badge-sm bg-green-100 text-green-700 border-none">
                    Halal
                  </span>
                )}
              </div>
              {selectedRestaurant.vicinity && (
                <p className="text-xs text-slate-500 line-clamp-1">{selectedRestaurant.vicinity}</p>
              )}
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
                    window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank');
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
          }}
          title={isTrackingLocation ? 'Stop tracking' : 'Track location'}
        >
          {isTrackingLocation ? '🔵' : '📍'}
        </button>
        <button
          className="btn btn-sm btn-circle bg-white shadow-md border-0"
          onClick={centerOnUser}
          title="Center on my location"
        >
          🎯
        </button>
      </div>
    </div>
  );
};
