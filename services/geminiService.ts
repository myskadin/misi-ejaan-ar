import { GoogleGenAI } from "@google/genai";

// Initialize Gemini API
// The API key is injected via process.env.API_KEY as per instructions.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateGameFeedback = async (word: string, timeMs: number): Promise<string> => {
  const timeSeconds = (timeMs / 1000).toFixed(1);
  
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Create a short, encouraging message in Malay (Bahasa Melayu) for a student who just found all the letters to spell "${word}" in an AR game. They took ${timeSeconds} seconds. 
      Also include one interesting fun fact about the word "${word}". 
      Keep the tone fun, energetic, and suitable for children. 
      Format: "Tahniah! [Message]. Fakta Menarik: [Fact]"`,
      config: {
        temperature: 0.7,
        maxOutputTokens: 100,
      }
    });
    
    return response.text || "Tahniah! Anda hebat!";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return `Tahniah! Anda berjaya mengeja ${word} dalam masa ${timeSeconds} saat!`;
  }
};