import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  arrayUnion, 
  arrayRemove,
  onSnapshot,
  Timestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import { Restaurant, SavedRestaurant, ListType, UserLists } from '../types';

// For now, we'll use a device-based ID. In production, use Firebase Auth.
const getDeviceId = (): string => {
  let deviceId = localStorage.getItem('makan_device_id');
  if (!deviceId) {
    deviceId = `device_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem('makan_device_id', deviceId);
  }
  return deviceId;
};

const getUserDocRef = () => {
  const deviceId = getDeviceId();
  return doc(db, 'users', deviceId);
};

// Initialize user document if not exists
export const initializeUserLists = async (): Promise<void> => {
  const userDocRef = getUserDocRef();
  const docSnap = await getDoc(userDocRef);
  
  if (!docSnap.exists()) {
    await setDoc(userDocRef, {
      history: [],
      favorites: [],
      willVisit: [],
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now()
    });
  }
};

// Get all user lists
export const getUserLists = async (): Promise<UserLists> => {
  const userDocRef = getUserDocRef();
  const docSnap = await getDoc(userDocRef);
  
  if (docSnap.exists()) {
    const data = docSnap.data();
    return {
      history: data.history || [],
      favorites: data.favorites || [],
      willVisit: data.willVisit || []
    };
  }
  
  return { history: [], favorites: [], willVisit: [] };
};

// Subscribe to real-time updates
export const subscribeToUserLists = (
  callback: (lists: UserLists) => void
): (() => void) => {
  const userDocRef = getUserDocRef();
  
  return onSnapshot(userDocRef, (docSnap) => {
    if (docSnap.exists()) {
      const data = docSnap.data();
      callback({
        history: data.history || [],
        favorites: data.favorites || [],
        willVisit: data.willVisit || []
      });
    } else {
      callback({ history: [], favorites: [], willVisit: [] });
    }
  });
};

// Add restaurant to a list
export const addToList = async (
  listType: ListType, 
  restaurant: Restaurant, 
  notes?: string
): Promise<void> => {
  const userDocRef = getUserDocRef();
  
  const savedRestaurant: SavedRestaurant = {
    restaurant,
    savedAt: Date.now(),
    notes
  };
  
  // First, remove if already exists (to avoid duplicates)
  const lists = await getUserLists();
  const existingList = lists[listType];
  const filtered = existingList.filter(
    item => item.restaurant.id !== restaurant.id
  );
  
  await updateDoc(userDocRef, {
    [listType]: [...filtered, savedRestaurant],
    updatedAt: Timestamp.now()
  });
};

// Remove restaurant from a list
export const removeFromList = async (
  listType: ListType, 
  restaurantId: string
): Promise<void> => {
  const userDocRef = getUserDocRef();
  const lists = await getUserLists();
  const existingList = lists[listType];
  
  const filtered = existingList.filter(
    item => item.restaurant.id !== restaurantId
  );
  
  await updateDoc(userDocRef, {
    [listType]: filtered,
    updatedAt: Timestamp.now()
  });
};

// Add to history (special - keeps last 50 items)
export const addToHistory = async (restaurant: Restaurant): Promise<void> => {
  const userDocRef = getUserDocRef();
  const lists = await getUserLists();
  
  // Remove if already in history
  let history = lists.history.filter(
    item => item.restaurant.id !== restaurant.id
  );
  
  // Add new entry at the beginning
  const savedRestaurant: SavedRestaurant = {
    restaurant,
    savedAt: Date.now()
  };
  
  history = [savedRestaurant, ...history];
  
  // Keep only last 50
  if (history.length > 50) {
    history = history.slice(0, 50);
  }
  
  await updateDoc(userDocRef, {
    history,
    updatedAt: Timestamp.now()
  });
};

// Check if restaurant is in a list
export const isInList = (
  lists: UserLists, 
  listType: ListType, 
  restaurantId: string
): boolean => {
  return lists[listType].some(item => item.restaurant.id === restaurantId);
};

// Toggle restaurant in favorites or willVisit
export const toggleInList = async (
  listType: 'favorites' | 'willVisit',
  restaurant: Restaurant,
  lists: UserLists
): Promise<void> => {
  const isCurrentlyInList = isInList(lists, listType, restaurant.id);
  
  if (isCurrentlyInList) {
    await removeFromList(listType, restaurant.id);
  } else {
    await addToList(listType, restaurant);
  }
};
