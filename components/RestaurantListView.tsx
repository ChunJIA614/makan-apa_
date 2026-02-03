import React from 'react';
import { Restaurant, Location } from '../types';

interface RestaurantListViewProps {
  restaurants: Restaurant[];
  userLocation: Location | null;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  onToggleFavorite: (restaurant: Restaurant) => void;
  onToggleWillVisit: (restaurant: Restaurant) => void;
  isFavorite: (id: string) => boolean;
  isWillVisit: (id: string) => boolean;
  loading: boolean;
}

// Calculate distance between two coordinates in meters
const calculateDistance = (loc1: Location, loc2: Location): number => {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = loc1.lat * Math.PI / 180;
  const φ2 = loc2.lat * Math.PI / 180;
  const Δφ = (loc2.lat - loc1.lat) * Math.PI / 180;
  const Δλ = (loc2.lng - loc1.lng) * Math.PI / 180;

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return R * c;
};

// Format distance for display
const formatDistance = (meters: number): string => {
  if (meters < 1000) {
    return `${Math.round(meters)}m`;
  }
  return `${(meters / 1000).toFixed(1)}km`;
};

export const RestaurantListView: React.FC<RestaurantListViewProps> = ({
  restaurants,
  userLocation,
  onSelectRestaurant,
  onToggleFavorite,
  onToggleWillVisit,
  isFavorite,
  isWillVisit,
  loading
}) => {
  // Filter out restaurants with invalid location data
  const validRestaurants = React.useMemo(() => {
    return restaurants.filter(r => r && r.location && typeof r.location.lat === 'number' && typeof r.location.lng === 'number');
  }, [restaurants]);

  // Sort restaurants by distance if user location is available
  const sortedRestaurants = React.useMemo(() => {
    if (!userLocation) return validRestaurants;
    
    return [...validRestaurants]
      .map(r => ({
        ...r,
        distance: calculateDistance(userLocation, r.location)
      }))
      .sort((a, b) => (a.distance || 0) - (b.distance || 0));
  }, [validRestaurants, userLocation]);

  // Remove duplicates based on ID
  const uniqueRestaurants = React.useMemo(() => {
    const seen = new Set<string>();
    return sortedRestaurants.filter(r => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    });
  }, [sortedRestaurants]);

  const openInMaps = (restaurant: Restaurant) => {
    const { lat, lng } = restaurant.location;
    // Use Google Maps for directions
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    window.open(url, '_blank');
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <span className="loading loading-spinner loading-lg text-primary"></span>
        <p className="mt-4 text-slate-500">Finding restaurants near you...</p>
      </div>
    );
  }

  if (uniqueRestaurants.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <span className="text-5xl mb-4">🍽️</span>
        <p className="text-slate-500">No restaurants found nearby</p>
        <p className="text-sm text-slate-400 mt-1">Try adjusting your filters</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 pb-20">
      <div className="flex justify-between items-center px-1 mb-2">
        <h2 className="text-lg font-semibold text-slate-700">
          Nearby Restaurants
        </h2>
        <span className="badge badge-ghost">{uniqueRestaurants.length} places</span>
      </div>
      
      {uniqueRestaurants.map((restaurant) => (
        <div
          key={restaurant.id}
          className="card card-side bg-base-100 shadow-md hover:shadow-lg transition-shadow cursor-pointer border border-base-200"
        >
          {/* Image */}
          <figure className="w-24 h-24 flex-shrink-0 bg-gradient-to-br from-orange-100 to-amber-50">
            {restaurant.imageUrl ? (
              <img
                src={restaurant.imageUrl}
                alt={restaurant.name}
                className="w-full h-full object-cover"
                onClick={() => onSelectRestaurant(restaurant)}
              />
            ) : (
              <div 
                className="w-full h-full flex items-center justify-center"
                onClick={() => onSelectRestaurant(restaurant)}
              >
                <span className="text-4xl">🍽️</span>
              </div>
            )}
          </figure>

          {/* Content */}
          <div className="card-body p-3 flex-1" onClick={() => onSelectRestaurant(restaurant)}>
            <div className="flex justify-between items-start">
              <div className="flex-1 pr-2">
                <h3 className="font-semibold text-slate-800 text-sm line-clamp-1">
                  {restaurant.name}
                </h3>
                <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                  {restaurant.vicinity || 'Near you'}
                </p>
              </div>
              
              {/* Rating Badge */}
              {restaurant.rating && (
                <span className="badge badge-sm bg-green-100 text-green-700 border-none">
                  {restaurant.rating} ★
                </span>
              )}
            </div>

            {/* Tags */}
            <div className="flex flex-wrap gap-1 mt-1">
              {restaurant.distance && userLocation && (
                <span className="badge badge-xs badge-ghost">
                  📍 {formatDistance(restaurant.distance)}
                </span>
              )}
              {restaurant.priceLevel && (
                <span className="badge badge-xs badge-ghost">
                  {'$'.repeat(restaurant.priceLevel)}
                </span>
              )}
              {restaurant.isHalal && (
                <span className="badge badge-xs bg-green-50 text-green-600 border-green-200">
                  Halal
                </span>
              )}
              {restaurant.cuisine && (
                <span className="badge badge-xs badge-outline">
                  {restaurant.cuisine}
                </span>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 mt-2" onClick={(e) => e.stopPropagation()}>
              <button
                className={`btn btn-xs ${isFavorite(restaurant.id) ? 'btn-error' : 'btn-ghost'}`}
                onClick={() => onToggleFavorite(restaurant)}
                title={isFavorite(restaurant.id) ? 'Remove from favorites' : 'Add to favorites'}
              >
                {isFavorite(restaurant.id) ? '❤️' : '🤍'}
              </button>
              <button
                className={`btn btn-xs ${isWillVisit(restaurant.id) ? 'btn-warning' : 'btn-ghost'}`}
                onClick={() => onToggleWillVisit(restaurant)}
                title={isWillVisit(restaurant.id) ? 'Remove from will visit' : 'Add to will visit'}
              >
                {isWillVisit(restaurant.id) ? '📌' : '📍'}
              </button>
              <button
                className="btn btn-xs btn-ghost"
                onClick={() => openInMaps(restaurant)}
                title="Open in maps"
              >
                🗺️
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
