import React, { useState } from 'react';
import { SavedRestaurant, ListType, Restaurant } from '../types';

interface MyListsViewProps {
  history: SavedRestaurant[];
  favorites: SavedRestaurant[];
  willVisit: SavedRestaurant[];
  onSelectRestaurant: (restaurant: Restaurant) => void;
  onRemoveFromList: (listType: ListType, restaurantId: string) => void;
  onToggleFavorite: (restaurant: Restaurant) => void;
  isFavorite: (id: string) => boolean;
}

type TabType = 'favorites' | 'willVisit' | 'history';

export const MyListsView: React.FC<MyListsViewProps> = ({
  history,
  favorites,
  willVisit,
  onSelectRestaurant,
  onRemoveFromList,
  onToggleFavorite,
  isFavorite
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('favorites');

  const tabs: { id: TabType; label: string; icon: string; count: number }[] = [
    { id: 'favorites', label: 'Favorites', icon: '❤️', count: favorites.length },
    { id: 'willVisit', label: 'Will Visit', icon: '📌', count: willVisit.length },
    { id: 'history', label: 'History', icon: '🕐', count: history.length }
  ];

  const getActiveList = (): SavedRestaurant[] => {
    switch (activeTab) {
      case 'favorites':
        return favorites;
      case 'willVisit':
        return willVisit;
      case 'history':
        return history;
      default:
        return [];
    }
  };

  const activeList = getActiveList();

  const formatDate = (timestamp: number): string => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  const openInMaps = (restaurant: Restaurant) => {
    const { lat, lng } = restaurant.location;
    // Use Google Maps for directions
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    window.open(url, '_blank');
  };

  return (
    <div className="flex flex-col h-full">
      {/* Tabs */}
      <div className="tabs tabs-boxed bg-base-200 p-1 mb-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={`tab flex-1 gap-1 ${activeTab === tab.id ? 'tab-active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <span>{tab.icon}</span>
            <span className="hidden sm:inline">{tab.label}</span>
            {tab.count > 0 && (
              <span className="badge badge-sm badge-primary">{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* List Content */}
      <div className="flex-1 overflow-y-auto pb-20">
        {activeList.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center px-4">
            <span className="text-5xl mb-4">
              {activeTab === 'favorites' && '💝'}
              {activeTab === 'willVisit' && '📍'}
              {activeTab === 'history' && '📜'}
            </span>
            <h3 className="font-semibold text-slate-700 mb-1">
              {activeTab === 'favorites' && 'No favorites yet'}
              {activeTab === 'willVisit' && 'No places to visit yet'}
              {activeTab === 'history' && 'No history yet'}
            </h3>
            <p className="text-sm text-slate-500">
              {activeTab === 'favorites' && 'Tap ❤️ on any restaurant to add it here'}
              {activeTab === 'willVisit' && 'Tap 📌 on restaurants you want to visit later'}
              {activeTab === 'history' && 'Restaurants you spin will appear here'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {activeList.map((item) => (
              <div
                key={`${item.restaurant.id}-${item.savedAt}`}
                className="card card-side bg-base-100 shadow-md border border-base-200"
              >
                {/* Image */}
                <figure 
                  className="w-20 h-20 flex-shrink-0 cursor-pointer bg-gradient-to-br from-orange-100 to-amber-50"
                  onClick={() => onSelectRestaurant(item.restaurant)}
                >
                  {item.restaurant.imageUrl ? (
                    <img
                      src={item.restaurant.imageUrl}
                      alt={item.restaurant.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="text-3xl">🍽️</span>
                    </div>
                  )}
                </figure>

                {/* Content */}
                <div className="card-body p-3 flex-1">
                  <div 
                    className="cursor-pointer"
                    onClick={() => onSelectRestaurant(item.restaurant)}
                  >
                    <h3 className="font-semibold text-slate-800 text-sm line-clamp-1">
                      {item.restaurant.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {formatDate(item.savedAt)}
                    </p>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1 mt-1">
                    {item.restaurant.rating && (
                      <span className="badge badge-xs bg-green-100 text-green-700 border-none">
                        {item.restaurant.rating} ★
                      </span>
                    )}
                    {item.restaurant.priceLevel && (
                      <span className="badge badge-xs badge-ghost">
                        {'$'.repeat(item.restaurant.priceLevel)}
                      </span>
                    )}
                    {item.restaurant.isHalal && (
                      <span className="badge badge-xs bg-green-50 text-green-600 border-green-200">
                        Halal
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 mt-2">
                    {activeTab !== 'favorites' && (
                      <button
                        className={`btn btn-xs ${isFavorite(item.restaurant.id) ? 'btn-error' : 'btn-ghost'}`}
                        onClick={() => onToggleFavorite(item.restaurant)}
                      >
                        {isFavorite(item.restaurant.id) ? '❤️' : '🤍'}
                      </button>
                    )}
                    <button
                      className="btn btn-xs btn-ghost"
                      onClick={() => openInMaps(item.restaurant)}
                    >
                      🗺️
                    </button>
                    <button
                      className="btn btn-xs btn-ghost text-error"
                      onClick={() => onRemoveFromList(activeTab, item.restaurant.id)}
                      title="Remove"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
