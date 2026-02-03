import React, { useState, useEffect, useCallback } from 'react';
import { SlotMachine } from './components/SlotMachine';
import { RestaurantListView } from './components/RestaurantListView';
import { GoogleMapView } from './components/GoogleMapView';
import { MyListsView } from './components/MyListsView';
import { LocationPicker } from './components/LocationPicker';
import { useRestaurants } from './hooks/useRestaurants';
import { useUserLists } from './hooks/useUserLists';
import { PriceLevel, Restaurant, AppView, ListType } from './types';
import { generateVibeComment } from './services/geminiService';
import { removeFromList } from './services/firebaseService';

const GOOGLE_API_KEY = import.meta.env.VITE_GOOGLE_PLACES_API_KEY || '';


const App: React.FC = () => {
  const { 
    restaurants, 
    allRestaurants,
    loading, 
    filters, 
    setFilters, 
    refresh, 
    addUserRestaurant, 
    userLocation,
    isLocationPinned,
    pinnedAddress,
    setPinnedLocation,
    clearPinnedLocation,
    error: locationError 
  } = useRestaurants();
  
  const {
    lists,
    loading: listsLoading,
    toggleFavorite,
    toggleWillVisit,
    recordHistory,
    isFavorite,
    isWillVisit
  } = useUserLists();

  const [winner, setWinner] = useState<Restaurant | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [vibeComment, setVibeComment] = useState<string>("");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isPinLocationModalOpen, setIsPinLocationModalOpen] = useState(false);
  const [isVibeLoading, setIsVibeLoading] = useState(false);
  
  // Navigation
  const [currentView, setCurrentView] = useState<AppView>('slot');
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null);
  
  // Google Places restaurants (fetched from API, displayed on OpenStreetMap)
  const [googlePlacesRestaurants, setGooglePlacesRestaurants] = useState<Restaurant[]>([]);
  const [isLoadingGooglePlaces, setIsLoadingGooglePlaces] = useState(false);
  const [isGoogleMapsLoaded, setIsGoogleMapsLoaded] = useState(false);
  const [lastFetchedLocation, setLastFetchedLocation] = useState<{ lat: number; lng: number } | null>(null);

  // Load Google Maps Places library for restaurant search
  useEffect(() => {
    const loadGoogleMaps = async () => {
      try {
        // @ts-ignore - google.maps.importLibrary is dynamically added
        if (window.google?.maps?.importLibrary) {
          await google.maps.importLibrary('places');
          setIsGoogleMapsLoaded(true);
          console.log('✅ Google Places library loaded for restaurant search');
        }
      } catch (error) {
        console.error('Failed to load Google Places:', error);
      }
    };
    loadGoogleMaps();
  }, []);

  // Helper to check if location changed significantly (>500m)
  const hasLocationChanged = (loc1: { lat: number; lng: number } | null, loc2: { lat: number; lng: number } | null): boolean => {
    if (!loc1 || !loc2) return true;
    const R = 6371e3; // Earth's radius in meters
    const φ1 = loc1.lat * Math.PI / 180;
    const φ2 = loc2.lat * Math.PI / 180;
    const Δφ = (loc2.lat - loc1.lat) * Math.PI / 180;
    const Δλ = (loc2.lng - loc1.lng) * Math.PI / 180;
    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    return distance > 500; // More than 500m is significant
  };

  // Fetch restaurants using NEW Google Places API (google.maps.places.Place)
  useEffect(() => {
    // Skip if no location or Maps not loaded
    if (!userLocation || !isGoogleMapsLoaded) return;
    
    // Skip if location hasn't changed significantly
    if (!hasLocationChanged(lastFetchedLocation, userLocation)) {
      console.log('📍 Location unchanged, skipping restaurant fetch');
      return;
    }

    const fetchGooglePlaces = async () => {
      setIsLoadingGooglePlaces(true);
      console.log('🍽️ Fetching restaurants for location:', userLocation.lat.toFixed(5), userLocation.lng.toFixed(5));
      
      try {
        const allPlaces: Map<string, Restaurant> = new Map();
        
        // Convert new Place object to Restaurant
        const convertToRestaurant = (place: google.maps.places.Place): Restaurant => {
          let imageUrl = '';
          if (place.photos && place.photos.length > 0) {
            // New API uses getURI() instead of getUrl()
            imageUrl = place.photos[0].getURI({ maxWidth: 400, maxHeight: 300 }) || '';
          }
          
          const isHalal = 
            place.displayName?.toLowerCase().includes('halal') ||
            place.displayName?.toLowerCase().includes('muslim') ||
            false;
          
          // Map new priceLevel enum to our PriceLevel
          let priceLevel = PriceLevel.MODERATE;
          if (place.priceLevel) {
            const priceLevelMap: Record<string, PriceLevel> = {
              'FREE': PriceLevel.BUDGET,
              'INEXPENSIVE': PriceLevel.BUDGET,
              'MODERATE': PriceLevel.MODERATE,
              'EXPENSIVE': PriceLevel.ATAS,
              'VERY_EXPENSIVE': PriceLevel.LUXURY
            };
            priceLevel = priceLevelMap[place.priceLevel] || PriceLevel.MODERATE;
          }
          
          return {
            id: `gp-${place.id}`,
            name: place.displayName || 'Restaurant',
            location: {
              lat: place.location?.lat() || userLocation!.lat,
              lng: place.location?.lng() || userLocation!.lng
            },
            rating: place.rating,
            priceLevel,
            userRatingCount: place.userRatingCount,
            isHalal,
            source: 'google' as const,
            vicinity: place.formattedAddress || '',
            imageUrl,
            placeId: place.id
          };
        };

        // Search using new Place.searchNearby API
        const searchNearby = async (includedTypes: string[]): Promise<void> => {
          try {
            // @ts-ignore - New API
            const { places } = await google.maps.places.Place.searchNearby({
              fields: ['id', 'displayName', 'location', 'rating', 'userRatingCount', 'priceLevel', 'photos', 'formattedAddress', 'types'],
              locationRestriction: {
                center: { lat: userLocation!.lat, lng: userLocation!.lng },
                radius: 3000
              },
              includedPrimaryTypes: includedTypes,
              maxResultCount: 20
            });
            
            if (places && places.length > 0) {
              places.forEach((place: google.maps.places.Place) => {
                if (place.id && !allPlaces.has(place.id)) {
                  allPlaces.set(place.id, convertToRestaurant(place));
                }
              });
              console.log(`  📍 Found ${places.length}, total: ${allPlaces.size}`);
            }
          } catch (e) {
            console.warn('Search failed for types:', includedTypes, e);
          }
        };

        // Search multiple types for comprehensive coverage
        console.log('🔍 Searching restaurants...');
        await searchNearby(['restaurant']);
        
        console.log('🔍 Searching cafes...');
        await searchNearby(['cafe']);
        
        console.log('🔍 Searching food courts...');
        await searchNearby(['food_court']);
        
        console.log('🔍 Searching meal takeaway...');
        await searchNearby(['meal_takeaway']);

        const finalPlaces = Array.from(allPlaces.values());
        console.log(`✅ Total restaurants found: ${finalPlaces.length}`);
        
        setGooglePlacesRestaurants(finalPlaces);
        setLastFetchedLocation(userLocation);
      } catch (error) {
        console.error('Error fetching Google Places:', error);
      } finally {
        setIsLoadingGooglePlaces(false);
      }
    };

    fetchGooglePlaces();
  }, [userLocation, isGoogleMapsLoaded, lastFetchedLocation]);

  // New Restaurant Form State
  const [newPlace, setNewPlace] = useState({
    name: '',
    rating: 5,
    priceLevel: PriceLevel.BUDGET,
    isHalal: true,
    vicinity: ''
  });
  
  // Geocoding State (for Add Hidden Gem modal)
  const [gemPinnedLocation, setGemPinnedLocation] = useState<{lat: number, lng: number} | null>(null);
  const [isSearchingLoc, setIsSearchingLoc] = useState(false);
  const [isLocationPickerOpen, setIsLocationPickerOpen] = useState(false);

  // Filter Handlers
  const toggleHalal = () => setFilters(prev => ({ ...prev, halalOnly: !prev.halalOnly }));
  
  const togglePrice = (level: PriceLevel) => {
    setFilters(prev => {
      const exists = prev.priceLevel.includes(level);
      const newLevels = exists 
        ? prev.priceLevel.filter(p => p !== level)
        : [...prev.priceLevel, level];
      return { ...prev, priceLevel: newLevels.length ? newLevels : [level] };
    });
  };

  const setBrokeMode = () => {
    setFilters(prev => ({ 
      ...prev, 
      priceLevel: [PriceLevel.BUDGET] 
    }));
  };

  const handleRadiusChange = (val: number) => {
    setFilters(prev => ({ ...prev, radius: val }));
  };

  const handleRatingChange = (val: number) => {
    setFilters(prev => ({ ...prev, minRating: val }));
  }

  const handleSpinComplete = async (result: Restaurant) => {
    setWinner(result);
    setIsVibeLoading(true);
    
    // Record to history
    await recordHistory(result);
    
    try {
      // Use Gemini API for vibe comment
      const comment = await generateVibeComment(result);
      setVibeComment(comment);
    } catch (e) {
      console.error('Failed to generate vibe comment:', e);
      setVibeComment(`Enjoy your meal at ${result.name}!`);
    } finally {
      setIsVibeLoading(false);
    }
  };

  // Handle restaurant selection from list/map
  const handleSelectRestaurant = (restaurant: Restaurant) => {
    setSelectedRestaurant(restaurant);
    setWinner(restaurant);
    
    // Generate vibe comment
    setIsVibeLoading(true);
    generateVibeComment(restaurant)
      .then(comment => setVibeComment(comment))
      .catch(() => setVibeComment(`Check out ${restaurant.name}!`))
      .finally(() => setIsVibeLoading(false));
  };

  // Remove from list handler
  const handleRemoveFromList = async (listType: ListType, restaurantId: string) => {
    try {
      await removeFromList(listType, restaurantId);
    } catch (e) {
      console.error('Failed to remove from list:', e);
    }
  };

  // OpenStreetMap Nominatim Geocoding
  const handlePinLocation = async () => {
    if (!newPlace.vicinity) return;
    setIsSearchingLoc(true);
    setGemPinnedLocation(null);
    try {
      // Use Nominatim API for OpenStreetMap search
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(newPlace.vicinity)}&limit=1`);
      const data = await response.json();
      
      if (data && data.length > 0) {
        setGemPinnedLocation({
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon)
        });
      } else {
        alert("Couldn't find that place on the map. Try a specific area name.");
      }
    } catch (e) {
      console.error("Geocoding failed", e);
      alert("Error finding location. Please try again.");
    } finally {
      setIsSearchingLoc(false);
    }
  };

  // Handle location picked from map (for Add Hidden Gem)
  const handleLocationPicked = (location: { lat: number; lng: number }, address: string) => {
    setGemPinnedLocation(location);
    setNewPlace(prev => ({ ...prev, vicinity: address || prev.vicinity }));
    setIsLocationPickerOpen(false);
  };

  // Handle pinning location for restaurant search
  const handlePinLocationForSearch = async (location: { lat: number; lng: number }, address: string) => {
    console.log('📌 Pinning location for restaurant search:', address);
    setPinnedLocation(location.lat, location.lng, address);
    setIsPinLocationModalOpen(false);
    
    // Reset last fetched location to force Google Places refetch
    setLastFetchedLocation(null);
    
    // Force refresh to get restaurants at the new location
    setTimeout(() => {
      refresh(true);
    }, 100);
  };

  // Handle clearing pinned location
  const handleClearPinnedLocation = async () => {
    console.log('🔓 Clearing pinned location');
    await clearPinnedLocation();
    setIsPinLocationModalOpen(false);
    
    // Reset last fetched location to force Google Places refetch
    setLastFetchedLocation(null);
    
    // Refresh to get restaurants at GPS location
    setTimeout(() => {
      refresh(true);
    }, 100);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlace.name) return;

    // Use pinned location if available, otherwise fallback to user GPS, else generic KL
    const finalLocation = gemPinnedLocation || userLocation || { lat: 3.14, lng: 101.69 };

    addUserRestaurant({
      name: newPlace.name,
      rating: newPlace.rating,
      priceLevel: newPlace.priceLevel,
      isHalal: newPlace.isHalal,
      vicinity: newPlace.vicinity || 'User added gem',
      location: finalLocation,
    });

    setIsAddModalOpen(false);
    // Reset form
    setNewPlace({ name: '', rating: 5, priceLevel: PriceLevel.BUDGET, isHalal: true, vicinity: '' });
    setGemPinnedLocation(null);
  };

  const openMap = () => {
    if (!winner) return;
    const { lat, lng } = winner.location;
    // Google Maps URL with directions
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    window.open(url, '_blank');
  };

  const closeResult = () => {
    setWinner(null);
    setVibeComment("");
    setSelectedRestaurant(null);
  }

  // Get unique restaurants combining Google Places + user lists
  const uniqueRestaurants = React.useMemo(() => {
    // Extract restaurant objects from SavedRestaurant arrays
    const favRestaurants = lists.favorites.map(item => item.restaurant).filter(r => r && r.location);
    const willVisitRestaurants = lists.willVisit.map(item => item.restaurant).filter(r => r && r.location);
    const historyRestaurants = lists.history.map(item => item.restaurant).filter(r => r && r.location);
    
    const combined = [
      ...googlePlacesRestaurants,
      ...allRestaurants,
      ...favRestaurants,
      ...willVisitRestaurants,
      ...historyRestaurants
    ];
    const seen = new Set<string>();
    return combined.filter(r => {
      // Validate restaurant has valid location data
      if (!r || !r.id || !r.location || typeof r.location.lat !== 'number' || typeof r.location.lng !== 'number') {
        return false;
      }
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    });
  }, [googlePlacesRestaurants, allRestaurants, lists.favorites, lists.willVisit, lists.history]);

  return (
    <div className="flex flex-col h-[100dvh] font-sans bg-base-100 text-base-content overflow-hidden">
      
      {/* HEADER */}
      <header className="navbar bg-base-100 z-50 px-4 h-16 border-b border-base-200 justify-between flex-shrink-0">
        <div className="flex-1">
          <button 
            onClick={() => setCurrentView('slot')} 
            className="flex items-center gap-2 hover:opacity-80 transition-opacity cursor-pointer"
          >
            <img src="/logo.png" alt="Makan Apa?" className="h-10 w-10 rounded-lg" />
          </button>
          {userLocation && (
            <button 
              className={`badge badge-sm ml-2 cursor-pointer hover:opacity-80 transition-opacity ${
                isLocationPinned ? 'badge-primary' : 'badge-ghost'
              }`}
              onClick={() => setIsPinLocationModalOpen(true)}
              title={isLocationPinned ? "Click to change pinned location" : "Click to pin a custom location"}
            >
              {isLocationPinned ? '📌' : '📍'} {isLocationPinned ? (pinnedAddress?.split(',')[0] || 'Pinned') : 'Live'}
            </button>
          )}
        </div>
        <div className="flex-none gap-2">
          {/* Pin Location Button */}
          <button 
            className={`btn btn-ghost btn-circle ${isLocationPinned ? 'text-primary' : ''}`}
            onClick={() => setIsPinLocationModalOpen(true)}
            title={isLocationPinned ? "Change pinned location" : "Pin a location"}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill={isLocationPinned ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
          
          {/* Add Hidden Gem Button */}
          <button 
            className="btn btn-ghost btn-circle text-brand-primary"
            onClick={() => setIsAddModalOpen(true)}
            title="Add Hidden Gem"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
          </button>
          
          {/* Settings Button */}
          <button 
            className="btn btn-ghost btn-circle" 
            onClick={() => setIsSettingsOpen(true)}
            title="Filters"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
          </button>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-grow flex flex-col overflow-hidden relative">
        
        {/* Error Banner */}
        {locationError && (
          <div className="alert alert-warning mx-4 mt-2 py-2">
            <span className="text-sm">{locationError}</span>
          </div>
        )}
        
        {/* SLOT VIEW */}
        {currentView === 'slot' && (
          <div className="flex-grow flex flex-col items-center justify-center p-4 relative w-full max-w-md mx-auto">
            {!isSpinning && !winner && !isLoadingGooglePlaces && (
              <div className="absolute top-8 w-full text-center px-6 animate-fade-in">
                <h1 className="text-2xl font-bold text-slate-800">Hungry?</h1>
                <p className="text-slate-500 mt-1">Let us decide your next meal.</p>
                {uniqueRestaurants.length > 0 && (
                  <p className="text-xs text-primary mt-2">🍽️ {uniqueRestaurants.length} restaurants nearby</p>
                )}
              </div>
            )}

            {isLoadingGooglePlaces ? (
              <div className="flex flex-col items-center justify-center">
                <span className="loading loading-spinner loading-lg text-primary"></span>
                <p className="mt-4 text-slate-500">Finding restaurants near you...</p>
              </div>
            ) : (
              <SlotMachine 
                restaurants={uniqueRestaurants.length > 0 ? uniqueRestaurants : restaurants} 
                onSpinComplete={handleSpinComplete}
                isSpinning={isSpinning}
                setIsSpinning={setIsSpinning}
              />
            )}
          </div>
        )}

        {/* LIST VIEW */}
        {currentView === 'list' && (
          <div className="flex-grow overflow-y-auto p-4 w-full max-w-lg mx-auto">
            <RestaurantListView
              restaurants={restaurants} // Updated to use filtered restaurants
              userLocation={userLocation}
              onSelectRestaurant={handleSelectRestaurant}
              onToggleFavorite={toggleFavorite}
              onToggleWillVisit={toggleWillVisit}
              isFavorite={isFavorite}
              isWillVisit={isWillVisit}
              loading={loading}
            />
          </div>
        )}

        {/* MAP VIEW */}
        {currentView === 'map' && (
          <div className="flex-grow relative">
            <GoogleMapView
              restaurants={restaurants} // Updated to use filtered restaurants
              userLocation={userLocation}
              selectedRestaurant={selectedRestaurant}
              onSelectRestaurant={handleSelectRestaurant}
              onToggleFavorite={toggleFavorite}
              onToggleWillVisit={toggleWillVisit}
              isFavorite={isFavorite}
              isWillVisit={isWillVisit}
            />
          </div>
        )}

        {/* MY LISTS VIEW */}
        {currentView === 'myLists' && (
          <div className="flex-grow overflow-y-auto p-4 w-full max-w-lg mx-auto">
            <MyListsView
              history={lists.history}
              favorites={lists.favorites}
              willVisit={lists.willVisit}
              onSelectRestaurant={handleSelectRestaurant}
              onRemoveFromList={handleRemoveFromList}
              onToggleFavorite={toggleFavorite}
              isFavorite={isFavorite}
            />
          </div>
        )}

        {/* WINNER OVERLAY */}
        {winner && !isSpinning && (
          <div className="absolute inset-0 z-50 bg-base-100 flex flex-col animate-fade-in overflow-y-auto">
            {/* Hero Image */}
            <div className="relative h-1/3 min-h-[200px] w-full flex-shrink-0">
              <img 
                src={winner.imageUrl || 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=600'} 
                className="w-full h-full object-cover"
                alt={winner.name} 
              />
              <button onClick={closeResult} className="absolute top-4 right-4 btn btn-circle btn-sm bg-black/50 border-none text-white hover:bg-black/70">✕</button>
              <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-base-100 to-transparent h-24"></div>
            </div>
            
            {/* Details */}
            <div className="flex-grow px-6 -mt-6 relative z-10 flex flex-col pb-6">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h1 className="text-2xl font-bold text-slate-800 leading-tight">{winner.name}</h1>
                  <p className="text-slate-500 mt-1">{winner.vicinity || "Near you"}</p>
                </div>
                {winner.rating && (
                  <div className="badge badge-lg bg-green-100 text-green-700 border-none font-bold">
                    {winner.rating} ★
                  </div>
                )}
              </div>

              {/* Quick Actions */}
              <div className="flex gap-2 mt-4">
                <button
                  className={`btn btn-sm flex-1 ${isFavorite(winner.id) ? 'btn-error' : 'btn-outline'}`}
                  onClick={() => toggleFavorite(winner)}
                >
                  {isFavorite(winner.id) ? '❤️ Favorited' : '🤍 Favorite'}
                </button>
                <button
                  className={`btn btn-sm flex-1 ${isWillVisit(winner.id) ? 'btn-warning' : 'btn-outline'}`}
                  onClick={() => toggleWillVisit(winner)}
                >
                  {isWillVisit(winner.id) ? '📌 Will Visit' : '📍 Will Visit'}
                </button>
              </div>

              <div className="mt-4 space-y-4">
                <div className="p-4 bg-orange-50 rounded-xl border border-orange-100 flex gap-3 items-start">
                  <span className="text-2xl">🤖</span>
                  <p className="text-sm text-slate-700 italic">
                    {isVibeLoading ? "AI thinking..." : vibeComment}
                  </p>
                  </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col p-3 bg-base-200 rounded-lg text-center">
                    <span className="text-xs text-slate-500 uppercase tracking-wider">Price</span>
                    <span className="font-semibold">{winner.priceLevel ? Array(winner.priceLevel).fill('$').join('') : 'N/A'}</span>
                  </div>
                  <div className="flex flex-col p-3 bg-base-200 rounded-lg text-center">
                    <span className="text-xs text-slate-500 uppercase tracking-wider">Dietary</span>
                    <span className="font-semibold">{winner.isHalal ? "Halal ✓" : "Standard"}</span>
                  </div>
                </div>

                {winner.cuisine && (
                  <div className="flex flex-col p-3 bg-base-200 rounded-lg text-center">
                    <span className="text-xs text-slate-500 uppercase tracking-wider">Cuisine</span>
                    <span className="font-semibold">{winner.cuisine}</span>
                  </div>
                )}
              </div>

              <div className="mt-auto pt-6">
                <button className="btn btn-primary w-full btn-lg rounded-xl text-white shadow-lg shadow-orange-200" onClick={openMap}>
                  Open in Maps 🗺️
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* BOTTOM NAVIGATION */}
      <nav className="btm-nav btm-nav-sm border-t border-base-200 bg-base-100 z-[1100] flex-shrink-0">
        <button 
          className={currentView === 'slot' ? 'active text-primary' : ''}
          onClick={() => setCurrentView('slot')}
        >
          <span className="text-xl">🎰</span>
          <span className="btm-nav-label text-xs">Spin</span>
        </button>
        <button 
          className={currentView === 'list' ? 'active text-primary' : ''}
          onClick={() => setCurrentView('list')}
        >
          <span className="text-xl">📋</span>
          <span className="btm-nav-label text-xs">List</span>
        </button>
        <button 
          className={currentView === 'map' ? 'active text-primary' : ''}
          onClick={() => setCurrentView('map')}
        >
          <span className="text-xl">🗺️</span>
          <span className="btm-nav-label text-xs">Map</span>
        </button>
        <button 
          className={currentView === 'myLists' ? 'active text-primary' : ''}
          onClick={() => setCurrentView('myLists')}
        >
          <span className="text-xl">❤️</span>
          <span className="btm-nav-label text-xs">Saved</span>
        </button>
      </nav>

      {/* FILTER SETTINGS MODAL */}
      <dialog id="filter_modal" className={`modal modal-bottom sm:modal-middle ${isSettingsOpen ? 'modal-open' : ''}`}>
        <div className="modal-box p-6 rounded-t-3xl sm:rounded-3xl">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-xl text-slate-800">Preferences</h3>
            <button className="btn btn-sm btn-circle btn-ghost" onClick={() => setIsSettingsOpen(false)}>✕</button>
          </div>
          
          <div className="flex flex-col gap-6">
            
            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-3">
               <button 
                className="btn btn-outline btn-sm"
                onClick={() => setFilters(prev => ({ ...prev, priceLevel: [1,2,3,4] }))}
               >
                 🤑 Payday (All)
               </button>
               <button 
                className="btn btn-outline btn-warning btn-sm"
                onClick={setBrokeMode}
               >
                 💸 Month End (Cheap)
               </button>
            </div>

            <div className="divider my-0"></div>

            {/* Price Range */}
            <div>
              <label className="label-text font-semibold text-slate-500 mb-2 block">Price Range</label>
              <div className="join w-full grid grid-cols-4">
                {[PriceLevel.BUDGET, PriceLevel.MODERATE, PriceLevel.ATAS, PriceLevel.LUXURY].map((level) => (
                  <button 
                    key={level} 
                    className={`join-item btn ${filters.priceLevel.includes(level) ? 'btn-neutral' : 'btn-outline'}`}
                    onClick={() => togglePrice(level)}
                  >
                    {Array(level).fill('$').join('')}
                  </button>
                ))}
              </div>
            </div>

            {/* Rating */}
            <div>
               <div className="flex justify-between mb-2">
                 <label className="label-text font-semibold text-slate-500">Minimum Rating</label>
                 <span className="font-bold text-brand-primary">{filters.minRating}+ Stars</span>
               </div>
               <input 
                 type="range" 
                 min="0" 
                 max="5" 
                 step="0.5" 
                 value={filters.minRating} 
                 onChange={(e) => handleRatingChange(parseFloat(e.target.value))}
                 className="range range-primary range-sm" 
               />
               <div className="w-full flex justify-between text-xs px-2 mt-2 text-slate-400">
                 <span>Any</span>
                 <span>3.0</span>
                 <span>4.0</span>
                 <span>5.0</span>
               </div>
            </div>

            {/* Halal Toggle */}
            <div className="form-control bg-base-200 p-3 rounded-xl">
              <label className="label cursor-pointer">
                <span className="label-text font-bold text-slate-700">Halal Only</span> 
                <input type="checkbox" className="toggle toggle-success" checked={filters.halalOnly} onChange={toggleHalal} />
              </label>
            </div>

            {/* Radius */}
            <div>
               <label className="label-text font-semibold text-slate-500 mb-2 block">Distance ({filters.radius/1000}km)</label>
               <input 
                 type="range" 
                 min="1000" 
                 max="10000" 
                 step="1000" 
                 value={filters.radius} 
                 className="range range-xs"
                 onChange={(e) => handleRadiusChange(parseInt(e.target.value))} 
               />
            </div>

            <button 
              className="btn btn-primary w-full mt-2 rounded-xl text-white" 
              style={{ marginBottom: '2rem' }} // Adjusted to ensure visibility
              onClick={() => {
                refresh();
                setIsSettingsOpen(false);
              }}
            >
              Apply Changes
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button onClick={() => setIsSettingsOpen(false)}>close</button>
        </form>
      </dialog>

      {/* ADD RESTAURANT MODAL */}
      <dialog id="add_modal" className={`modal modal-bottom sm:modal-middle ${isAddModalOpen ? 'modal-open' : ''}`}>
        <div className="modal-box p-6 rounded-t-3xl sm:rounded-3xl">
          <div className="flex justify-between items-center mb-6">
             <h3 className="font-bold text-xl text-slate-800">Add Hidden Gem 💎</h3>
             <button className="btn btn-sm btn-circle btn-ghost" onClick={() => setIsAddModalOpen(false)}>✕</button>
          </div>

          <form onSubmit={handleAddSubmit} className="flex flex-col gap-4">
            <div className="form-control">
              <label className="label"><span className="label-text font-semibold">Restaurant Name</span></label>
              <input 
                type="text" 
                placeholder="e.g. Ali's Corner" 
                className="input input-bordered w-full" 
                value={newPlace.name}
                onChange={e => setNewPlace({...newPlace, name: e.target.value})}
                required 
              />
            </div>

            <div className="form-control">
               <label className="label"><span className="label-text font-semibold">Location / Area</span></label>
               <div className="flex gap-2">
                 <input 
                   type="text" 
                   placeholder="e.g. Pavilion KL" 
                   className="input input-bordered w-full"
                   value={newPlace.vicinity}
                   onChange={e => setNewPlace({...newPlace, vicinity: e.target.value})} 
                 />
                 <button 
                   type="button" 
                   className="btn btn-square btn-primary"
                   onClick={() => setIsLocationPickerOpen(true)}
                   title="Pin on map"
                 >
                   🗺️
                 </button>
               </div>
               <label className="label">
                 {gemPinnedLocation ? (
                   <span className="label-text-alt text-success flex items-center gap-1">
                     ✓ Location pinned: {gemPinnedLocation.lat.toFixed(4)}, {gemPinnedLocation.lng.toFixed(4)}
                   </span>
                 ) : (
                   <span className="label-text-alt text-gray-400">Tap 🗺️ to pin location on map</span>
                 )}
               </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="form-control">
                <label className="label"><span className="label-text font-semibold">Price</span></label>
                <select 
                  className="select select-bordered w-full"
                  value={newPlace.priceLevel}
                  onChange={e => setNewPlace({...newPlace, priceLevel: parseInt(e.target.value)})}
                >
                  <option value={1}>$ (Cheap)</option>
                  <option value={2}>$$ (Moderate)</option>
                  <option value={3}>$$$ (Atas)</option>
                  <option value={4}>$$$$ (Luxury)</option>
                </select>
              </div>
              <div className="form-control">
                <label className="label"><span className="label-text font-semibold">Rating</span></label>
                <select 
                   className="select select-bordered w-full"
                   value={newPlace.rating}
                   onChange={e => setNewPlace({...newPlace, rating: parseInt(e.target.value)})}
                >
                  <option value={3}>3 Stars</option>
                  <option value={4}>4 Stars</option>
                  <option value={5}>5 Stars</option>
                </select>
              </div>
            </div>

            <div className="form-control bg-base-200 p-3 rounded-xl mt-2">
              <label className="label cursor-pointer">
                <span className="label-text font-bold text-slate-700">Is it Halal?</span> 
                <input 
                  type="checkbox" 
                  className="toggle toggle-success" 
                  checked={newPlace.isHalal}
                  onChange={e => setNewPlace({...newPlace, isHalal: e.target.checked})}
                />
              </label>
            </div>

            <button type="submit" className="btn btn-primary w-full mt-4 text-white">
              Save Hidden Gem
            </button>
          </form>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button onClick={() => setIsAddModalOpen(false)}>close</button>
        </form>
      </dialog>

      {/* Location Picker Modal - for Add Hidden Gem */}
      {isLocationPickerOpen && (
        <LocationPicker
          initialLocation={gemPinnedLocation || userLocation || { lat: 3.1390, lng: 101.6869 }}
          onLocationSelect={handleLocationPicked}
          onClose={() => setIsLocationPickerOpen(false)}
        />
      )}

      {/* Pin Location Modal - for changing search location */}
      {isPinLocationModalOpen && (
        <LocationPicker
          initialLocation={userLocation || { lat: 3.1390, lng: 101.6869 }}
          onLocationSelect={handlePinLocationForSearch}
          onClose={() => setIsPinLocationModalOpen(false)}
          title={isLocationPinned ? "Change Pinned Location" : "Pin a Location"}
          subtitle="Search for restaurants at a different location"
          showClearButton={isLocationPinned}
          onClear={handleClearPinnedLocation}
        />
      )}
    </div>
  );
};

export default App;
