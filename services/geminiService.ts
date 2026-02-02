import { Restaurant } from '../types';

// Gemini API Key - Replace with your actual key
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';

interface GeminiResponse {
  candidates: {
    content: {
      parts: {
        text: string;
      }[];
    };
  }[];
}

// Generate a vibe comment for a restaurant using Gemini
export const generateVibeComment = async (restaurant: Restaurant): Promise<string> => {
  if (!GEMINI_API_KEY) {
    // Fallback to mock responses if no API key
    return generateMockVibeComment(restaurant);
  }

  try {
    const prompt = `You are a fun, casual Malaysian food reviewer. Generate a short, enthusiastic one-liner (max 20 words) about visiting "${restaurant.name}"${restaurant.isHalal ? ' (Halal certified)' : ''}${restaurant.rating ? ` with ${restaurant.rating} star rating` : ''}. Be playful and use local Malaysian slang like "sedap", "syok", "best gila". Don't use hashtags.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemma-3-4b-it:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            temperature: 0.9,
            maxOutputTokens: 50,
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error('Gemini API request failed');
    }

    const data: GeminiResponse = await response.json();
    
    if (data.candidates && data.candidates[0]?.content?.parts[0]?.text) {
      return data.candidates[0].content.parts[0].text.trim();
    }

    return generateMockVibeComment(restaurant);
  } catch (error) {
    console.error('Gemini API error:', error);
    return generateMockVibeComment(restaurant);
  }
};

// Generate restaurant recommendations using Gemini
export const getRestaurantRecommendation = async (
  restaurants: Restaurant[],
  userPreferences?: {
    cuisine?: string;
    priceRange?: string;
    mood?: string;
  }
): Promise<string> => {
  if (!GEMINI_API_KEY || restaurants.length === 0) {
    return 'Try spinning the wheel for a random pick!';
  }

  try {
    const restaurantList = restaurants.slice(0, 5).map(r => 
      `${r.name}${r.isHalal ? ' (Halal)' : ''} - ${r.rating || 'N/A'} stars`
    ).join(', ');

    const prompt = `Given these nearby restaurants: ${restaurantList}. ${
      userPreferences?.mood ? `User is feeling ${userPreferences.mood}.` : ''
    } Give a quick, friendly 15-word recommendation in casual Malaysian English.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            temperature: 0.8,
            maxOutputTokens: 50,
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error('Gemini API request failed');
    }

    const data: GeminiResponse = await response.json();
    
    if (data.candidates && data.candidates[0]?.content?.parts[0]?.text) {
      return data.candidates[0].content.parts[0].text.trim();
    }

    return 'Try spinning the wheel for a random pick!';
  } catch (error) {
    console.error('Gemini API error:', error);
    return 'Try spinning the wheel for a random pick!';
  }
};

// Mock responses when API is not available
const generateMockVibeComment = (restaurant: Restaurant): string => {
  const mockComments = [
    `Wah, ${restaurant.name} looks sedap gila! Must try!`,
    `${restaurant.name} vibes are immaculate. You're gonna love it!`,
    `Solid pick! ${restaurant.name} never disappoints lah.`,
    `${restaurant.name} is the real deal. Prepare to tapau extra!`,
    `Nice choice! ${restaurant.name} has that hidden gem energy.`,
    `${restaurant.name}? Syok sendiri time! Enjoy your meal!`,
    `Best la, ${restaurant.name} is calling your name!`,
    `Time to makan at ${restaurant.name}! Good choice boss!`
  ];

  if (restaurant.isHalal) {
    mockComments.push(`Halal certified ${restaurant.name}! Makan without worry.`);
  }

  if (restaurant.rating && restaurant.rating >= 4.5) {
    mockComments.push(`${restaurant.rating} stars?! ${restaurant.name} is confirmed best!`);
  }

  return mockComments[Math.floor(Math.random() * mockComments.length)];
};

// Check if Gemini API is configured
export const isGeminiConfigured = (): boolean => {
  return !!GEMINI_API_KEY;
};
