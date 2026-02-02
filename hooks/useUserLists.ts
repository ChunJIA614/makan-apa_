import { useState, useEffect, useCallback } from 'react';
import { Restaurant, ListType, UserLists } from '../types';
import {
  initializeUserLists,
  subscribeToUserLists,
  addToList,
  removeFromList,
  addToHistory,
  isInList,
  toggleInList
} from '../services/firebaseService';

export const useUserLists = () => {
  const [lists, setLists] = useState<UserLists>({
    history: [],
    favorites: [],
    willVisit: []
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Initialize and subscribe to real-time updates
  useEffect(() => {
    const init = async () => {
      try {
        await initializeUserLists();
        setLoading(false);
      } catch (err) {
        console.error('Failed to initialize user lists:', err);
        setError('Failed to connect to Firebase');
        setLoading(false);
      }
    };

    init();

    // Subscribe to real-time updates
    const unsubscribe = subscribeToUserLists((updatedLists) => {
      setLists(updatedLists);
    });

    return () => unsubscribe();
  }, []);

  // Add to favorites
  const addToFavorites = useCallback(async (restaurant: Restaurant) => {
    try {
      await addToList('favorites', restaurant);
    } catch (err) {
      console.error('Failed to add to favorites:', err);
      setError('Failed to add to favorites');
    }
  }, []);

  // Remove from favorites
  const removeFromFavorites = useCallback(async (restaurantId: string) => {
    try {
      await removeFromList('favorites', restaurantId);
    } catch (err) {
      console.error('Failed to remove from favorites:', err);
      setError('Failed to remove from favorites');
    }
  }, []);

  // Add to will visit
  const addToWillVisit = useCallback(async (restaurant: Restaurant) => {
    try {
      await addToList('willVisit', restaurant);
    } catch (err) {
      console.error('Failed to add to will visit:', err);
      setError('Failed to add to will visit list');
    }
  }, []);

  // Remove from will visit
  const removeFromWillVisit = useCallback(async (restaurantId: string) => {
    try {
      await removeFromList('willVisit', restaurantId);
    } catch (err) {
      console.error('Failed to remove from will visit:', err);
      setError('Failed to remove from will visit list');
    }
  }, []);

  // Add to history (called when a restaurant is selected)
  const recordHistory = useCallback(async (restaurant: Restaurant) => {
    try {
      await addToHistory(restaurant);
    } catch (err) {
      console.error('Failed to record history:', err);
      // Don't show error for history as it's not critical
    }
  }, []);

  // Toggle favorite
  const toggleFavorite = useCallback(async (restaurant: Restaurant) => {
    try {
      await toggleInList('favorites', restaurant, lists);
    } catch (err) {
      console.error('Failed to toggle favorite:', err);
      setError('Failed to update favorites');
    }
  }, [lists]);

  // Toggle will visit
  const toggleWillVisit = useCallback(async (restaurant: Restaurant) => {
    try {
      await toggleInList('willVisit', restaurant, lists);
    } catch (err) {
      console.error('Failed to toggle will visit:', err);
      setError('Failed to update will visit list');
    }
  }, [lists]);

  // Check if in list
  const checkIsInList = useCallback((listType: ListType, restaurantId: string): boolean => {
    return isInList(lists, listType, restaurantId);
  }, [lists]);

  return {
    lists,
    loading,
    error,
    addToFavorites,
    removeFromFavorites,
    addToWillVisit,
    removeFromWillVisit,
    recordHistory,
    toggleFavorite,
    toggleWillVisit,
    checkIsInList,
    isFavorite: (id: string) => checkIsInList('favorites', id),
    isWillVisit: (id: string) => checkIsInList('willVisit', id)
  };
};
