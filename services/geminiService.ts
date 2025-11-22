import { GoogleGenAI } from "@google/genai";
import { GameLevel, Player, Button, Door, Box } from '../types';

// Initialize API only if key exists to prevent crashes in environments without it
const apiKey = process.env.API_KEY || '';
let ai: GoogleGenAI | null = null;

if (apiKey) {
  ai = new GoogleGenAI({ apiKey });
}

export const getGameHint = async (
  players: Player[],
  level: GameLevel,
  buttons: Button[],
  doors: Door[],
  boxes: Box[]
): Promise<string> => {
  if (!ai) {
    return "AI configuration is missing. Please check API Key.";
  }

  const prompt = `
    I am playing a cooperative puzzle platformer game.
    
    Current State:
    - Players: ${players.map(p => `P${p.id} at (${Math.floor(p.x)}, ${Math.floor(p.y)})`).join(', ')}
    - Buttons: ${buttons.map(b => `Button ${b.id} is ${b.isPressed ? 'PRESSED' : 'UNPRESSED'} (opens ${b.triggerId})`).join(', ')}
    - Doors: ${doors.map(d => `Door ${d.id} is ${d.isOpen ? 'OPEN' : 'CLOSED'}`).join(', ')}
    - Boxes: ${boxes.map(b => `Box at (${Math.floor(b.x)}, ${Math.floor(b.y)})`).join(', ')}
    - Goal: Reach x=${level.goal.x}
    
    Give me a short, helpful hint (max 2 sentences) on what the players should do next to progress. 
    Don't be too obvious, act like a playful game master.
    If players are far apart, suggest grouping up. 
    If a button is nearby, suggest pressing it.
    If a box is blocking, suggest pushing it together.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text || "Hmm, try exploring together!";
  } catch (error) {
    console.error("Gemini Hint Error:", error);
    return "The Oracle is silent right now. Try again later.";
  }
};
