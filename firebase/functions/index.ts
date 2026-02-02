import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { GoogleGenAI } from "@google/genai";
import fetch from "node-fetch"; // Assuming node-fetch v2 or v3 for Node environment

admin.initializeApp();
const db = admin.firestore();

// Initialize Gemini
// Ensure process.env.API_KEY is set in your Firebase Functions environment configuration
// e.g. firebase functions:config:set gemini.key="YOUR_KEY"
const genAI = new GoogleGenAI({ apiKey: process.env.API_KEY || 'MISSING_KEY' });

interface PlacesRequest {
  lat: number;
  lng: number;
  radius: number;
  priceLevels?: number[];
  halalOnly?: boolean;
}

// Malaysian-optimized restaurant types - only places to EAT
const INCLUDED_RESTAURANT_TYPES = [
  'restaurant',
  'cafe',
  'fast_food_restaurant',
  'breakfast_restaurant',
  'brunch_restaurant',
  'chinese_restaurant',
  'indian_restaurant',
  'japanese_restaurant',
  'korean_restaurant',
  'thai_restaurant',
  'vietnamese_restaurant',
  'indonesian_restaurant',
  'middle_eastern_restaurant',
  'american_restaurant',
  'italian_restaurant',
  'mexican_restaurant',
  'seafood_restaurant',
  'steak_house',
  'vegetarian_restaurant',
  'vegan_restaurant',
  'barbecue_restaurant',
  'pizza_restaurant',
  'ramen_restaurant',
  'sushi_restaurant',
  'noodle_restaurant',
  'hamburger_restaurant',
  'sandwich_shop',
  'food_court',        // Critical for Malaysia - hawker centers
  'meal_delivery',
  'meal_takeaway',
  'coffee_shop',
  'tea_house',
  'bakery',
  'ice_cream_shop',
  'dessert_shop'
];

// Exclude these - NOT food places
const EXCLUDED_TYPES = [
  'convenience_store',
  'grocery_store',
  'supermarket',
  'gas_station',
  'school',
  'hospital',
  'pharmacy',
  'shopping_mall',
  'department_store',
  'clothing_store',
  'electronics_store'
];

/**
 * Cloud Function: getNearbyRestaurants
 * Uses Google Places API (New) V1 with strict restaurant filtering
 * Optimized for Malaysian food scene (hawker centers, mamak, kopitiams)
 */
export const getNearbyRestaurants = onCall(async (request) => {
  const { lat, lng, radius, priceLevels, halalOnly } = request.data as PlacesRequest;

  if (!lat || !lng) {
    throw new HttpsError('invalid-argument', 'Missing location data');
  }

  const restaurants: any[] = [];
  const apiKey = process.env.GOOGLE_MAPS_API_KEY || '';

  if (!apiKey) {
    throw new HttpsError('failed-precondition', 'Google Maps API key not configured');
  }

  try {
    console.log(`🍽️ Fetching restaurants near ${lat.toFixed(4)}, ${lng.toFixed(4)} (${radius}m radius)`);

    // ============================================
    // 1. GOOGLE PLACES API (NEW) V1 - STRICT FILTERING
    // ============================================
    const placesUrl = 'https://places.googleapis.com/v1/places:searchNearby';
    
    const placesPayload = {
      // Strict restaurant types only - no convenience stores!
      includedTypes: INCLUDED_RESTAURANT_TYPES,
      excludedTypes: EXCLUDED_TYPES,
      // Get more results for better slot machine variety
      maxResultCount: 20,
      // Location restriction
      locationRestriction: {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: Math.min(radius || 3000, 5000) // Cap at 5km
        }
      },
      // Sort by distance - nearby hawker stalls appear first!
      rankPreference: 'DISTANCE'
    };

    // Field masking - only request what we need (saves quota & bandwidth)
    const fieldMask = [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.location',
      'places.rating',
      'places.userRatingCount',
      'places.priceLevel',
      'places.primaryType',
      'places.photos'  // For photo reference
    ].join(',');

    const response = await fetch(placesUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': fieldMask
      },
      body: JSON.stringify(placesPayload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Places API Error:', response.status, errorText);
      throw new Error(`Places API failed: ${response.status}`);
    }

    const data = await response.json() as any;

    if (data.places && data.places.length > 0) {
      console.log(`✅ Found ${data.places.length} restaurants from Google Places`);
      
      data.places.forEach((place: any) => {
        // Double-check: Skip if primary type is in excluded list
        if (place.primaryType && EXCLUDED_TYPES.includes(place.primaryType)) {
          console.log(`⏭️ Skipping non-restaurant: ${place.displayName?.text} (${place.primaryType})`);
          return;
        }

        // Parse price level (PRICE_LEVEL_FREE, PRICE_LEVEL_INEXPENSIVE, etc.)
        let priceLevel = 2; // Default to moderate
        if (place.priceLevel) {
          const priceLevelMap: Record<string, number> = {
            'PRICE_LEVEL_FREE': 0,
            'PRICE_LEVEL_INEXPENSIVE': 1,
            'PRICE_LEVEL_MODERATE': 2,
            'PRICE_LEVEL_EXPENSIVE': 3,
            'PRICE_LEVEL_VERY_EXPENSIVE': 4
          };
          priceLevel = priceLevelMap[place.priceLevel] ?? 2;
        }

        // Get photo reference if available
        let photoReference = null;
        if (place.photos && place.photos.length > 0) {
          photoReference = place.photos[0].name; // e.g. "places/xxx/photos/yyy"
        }

        // Check for halal indicators in name
        const nameText = (place.displayName?.text || '').toLowerCase();
        const isHalal = nameText.includes('halal') || nameText.includes('muslim');

        restaurants.push({
          id: place.id,
          name: place.displayName?.text || 'Restaurant',
          location: {
            lat: place.location?.latitude,
            lng: place.location?.longitude
          },
          rating: place.rating || null,
          userRatingCount: place.userRatingCount || 0,
          priceLevel: priceLevel,
          vicinity: place.formattedAddress || '',
          primaryType: place.primaryType || 'restaurant',
          photoReference: photoReference,
          source: 'google',
          isHalal: isHalal
        });
      });
    } else {
      console.log('⚠️ No restaurants found from Google Places');
    }

    // ============================================
    // 2. FIRESTORE USER HIDDEN GEMS
    // ============================================
    try {
      const snapshot = await db.collection('user_places').get();
      
      snapshot.forEach(doc => {
        const docData = doc.data();
        if (!docData.location) return;
        
        const dist = getDistanceFromLatLonInKm(lat, lng, docData.location.lat, docData.location.lng);
        if (dist * 1000 <= (radius || 3000)) {
          restaurants.push({
            id: doc.id,
            name: docData.name,
            location: docData.location,
            rating: docData.rating || 5.0,
            userRatingCount: 0,
            priceLevel: docData.priceLevel || 2,
            vicinity: docData.vicinity || 'Hidden Gem 💎',
            primaryType: 'restaurant',
            photoReference: null,
            source: 'user',
            isHalal: docData.isHalal ?? false
          });
        }
      });
      
      console.log(`💎 Added ${snapshot.size} user hidden gems`);
    } catch (firestoreError) {
      console.warn('Firestore fetch failed:', firestoreError);
      // Continue without user places
    }

    // ============================================
    // 3. APPLY FILTERS
    // ============================================
    let filtered = restaurants;

    // Halal filter
    if (halalOnly) {
      filtered = filtered.filter(r => r.isHalal);
    }

    // Price level filter
    if (priceLevels && priceLevels.length > 0) {
      filtered = filtered.filter(r => priceLevels.includes(r.priceLevel));
    }

    // ============================================
    // 4. SHUFFLE FOR RANDOMNESS
    // ============================================
    for (let i = filtered.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [filtered[i], filtered[j]] = [filtered[j], filtered[i]];
    }

    console.log(`🎰 Returning ${filtered.length} restaurants`);
    return filtered;

  } catch (error) {
    console.error('getNearbyRestaurants error:', error);
    throw new HttpsError('internal', 'Failed to fetch places');
  }
});

/**
 * Cloud Function: getVibeComment
 * Uses Gemini to roast/encourage the choice
 */
export const getVibeComment = onCall(async (request) => {
  const { restaurantName, rating } = request.data;
  
  if (!restaurantName) return { comment: "Enjoy your food lah!" };

  try {
    const prompt = `The user just got assigned to eat at "${restaurantName}" which has a ${rating || 'unknown'} star rating. Give a 1-sentence comment encouraging them or roasting the choice.`;
    
    const response = await genAI.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
            systemInstruction: "You are a funny, sarcastic Malaysian food buddy. Speak in 'Manglish' (Malaysian English). Use words like 'lah', 'meh', 'walau', 'shiok'. Keep it short and punchy.",
            thinkingConfig: { thinkingBudget: 0 } // Speed over deep thought
        }
    });

    return { comment: response.text || "Shiok send this one!" };
  } catch (error) {
    console.error("Gemini Error:", error);
    return { comment: "Walau, server jam! Just go eat lah." };
  }
});

// Helper for Distance
function getDistanceFromLatLonInKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  var R = 6371; // Radius of the earth in km
  var dLat = deg2rad(lat2-lat1);  // deg2rad below
  var dLon = deg2rad(lon2-lon1); 
  var a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat1)) * 
    Math.sin(dLon/2) * Math.sin(dLon/2)
    ; 
  var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
  var d = R * c; // Distance in km
  return d;
}

function deg2rad(deg: number) {
  return deg * (Math.PI/180)
}
