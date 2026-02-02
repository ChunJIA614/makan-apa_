import axios from 'axios';

const API_KEY = import.meta.env.VITE_GENERATIVE_LANGUAGE_API_KEY;
const API_URL = 'https://generativelanguage.googleapis.com/v1beta2';

if (!API_KEY) {
  console.error('Google Generative Language API key is missing.');
}

/**
 * Generate text using the Google Generative Language API.
 * @param prompt The input prompt for the generative model.
 * @returns The generated text response.
 */
export const generateText = async (prompt: string): Promise<string> => {
  try {
    const response = await axios.post(
      `${API_URL}/text:generate`,
      {
        prompt: { text: prompt },
      },
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${API_KEY}`,
        },
      }
    );

    return response.data.candidates[0]?.output || '';
  } catch (error) {
    console.error('Error generating text:', error);
    throw error;
  }
};