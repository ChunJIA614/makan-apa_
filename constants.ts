// Using placeholders since we don't have real assets
export const SOUND_SPIN = 'https://assets.mixkit.co/active_storage/sfx/2044/2044-preview.mp3'; 
export const SOUND_WIN = 'https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3'; 

export const DEFAULT_LAT = 3.140853; // KL City Centre
export const DEFAULT_LNG = 101.693207;

export const DEFAULT_RADIUS = 3000; // 3km

// Switched to OpenStreetMap as requested
export const OSM_MAPS_BASE_URL = 'https://www.openstreetmap.org/';

// Fallback data with images
export const MOCK_RESTAURANTS = [
  { 
    id: '1', 
    name: 'Nasi Lemak Village', 
    location: { lat: 3.14, lng: 101.69 }, 
    rating: 4.5, 
    priceLevel: 1, 
    source: 'google', 
    isHalal: true,
    imageUrl: 'https://images.unsplash.com/photo-1574483770450-4d89fa359e13?q=80&w=600&auto=format&fit=crop'
  },
  { 
    id: '2', 
    name: 'Burger Ramly Special', 
    location: { lat: 3.14, lng: 101.69 }, 
    rating: 4.8, 
    priceLevel: 1, 
    source: 'user', 
    isHalal: true,
    imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?q=80&w=600&auto=format&fit=crop'
  },
  { 
    id: '3', 
    name: 'Fancy French Toast', 
    location: { lat: 3.14, lng: 101.69 }, 
    rating: 3.9, 
    priceLevel: 3, 
    source: 'google', 
    isHalal: false,
    imageUrl: 'https://images.unsplash.com/photo-1484723091739-30a097e8f929?q=80&w=600&auto=format&fit=crop'
  },
  { 
    id: '4', 
    name: 'Banana Leaf Nirvana', 
    location: { lat: 3.14, lng: 101.69 }, 
    rating: 4.2, 
    priceLevel: 2, 
    source: 'google', 
    isHalal: true,
    imageUrl: 'https://plus.unsplash.com/premium_photo-1694695843477-94d75d314816?q=80&w=600&auto=format&fit=crop'
  },
  { 
    id: '5', 
    name: 'Mamak Corner 24h', 
    location: { lat: 3.14, lng: 101.69 }, 
    rating: 4.0, 
    priceLevel: 1, 
    source: 'google', 
    isHalal: true,
    imageUrl: 'https://images.unsplash.com/photo-1631551390317-2f31102dbf02?q=80&w=600&auto=format&fit=crop'
  },
  { 
    id: '6', 
    name: 'Kyoto Sushi Bar', 
    location: { lat: 3.14, lng: 101.69 }, 
    rating: 4.6, 
    priceLevel: 4, 
    source: 'google', 
    isHalal: false,
    imageUrl: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?q=80&w=600&auto=format&fit=crop'
  },
] as const;
