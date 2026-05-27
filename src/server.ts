import express, { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Gemini SDK with recommended server-side settings
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const app = express();
app.use(express.json({ limit: '50mb' }));

// Helper to sanitize JSON response from Gemini
function cleanGeminiJson(responseText: string): string {
  let cleaned = responseText.trim();
  // Strip Markdown code blocks if any
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.substring(7);
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.substring(3);
  }
  if (cleaned.endsWith('```')) {
    cleaned = cleaned.slice(0, -3);
  }
  return cleaned.trim();
}

// Ensure GEMINI_API_KEY is present
app.use((req, res, next) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY environment variable is not configured. Please add it in the Secrets panel.',
    });
  }
  next();
});

// Endpoint: Generate an entire world
app.post('/api/generate-world', async (req: Request, res: Response) => {
  const { theme, prompt, complexity } = req.body;

  if (!theme || !prompt) {
    return res.status(400).json({ error: 'Theme and prompt are required' });
  }

  const systemInstruction = `You are a master world-builder, fantasy cartographer, and narrative director.
Generate a rich, cohesive, highly imaginative, and detailed lore chronicle for a world.
Ensure all characters, kingdoms, and religions are tightly interwoven with matching lore, deep histories, and meaningful relationships.
Avoid clichés; bring high-quality, professional-level world-building.
Create exactly:
- 3 distinct kingdoms or regions
- 5 central characters with detailed roles, secrets, and clear relationship links
- 3 cultures, factions, or religions
- 4 monumental historical events in a coherent timeline.

Output pure JSON conforming to the requested schema.`;

  const worldPrompt = `Create a world with the theme "${theme}" based on this seed prompt: "${prompt}".
Complexity tier: ${complexity || 'Standard'}.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: worldPrompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          required: ['name', 'theme', 'epigraph', 'summary', 'kingdoms', 'characters', 'cultures', 'events'],
          properties: {
            name: { type: Type.STRING, description: 'The unique, evocative name of this world.' },
            theme: { type: Type.STRING, description: 'The core genre or theme of this world.' },
            epigraph: { type: Type.STRING, description: 'An in-universe quote, poetry snippet, or tablet translation capturing the world\'s atmosphere.' },
            summary: { type: Type.STRING, description: 'A detailed high-level summary of the world\'s current state and core conflicts.' },
            kingdoms: {
              type: Type.ARRAY,
              description: 'The 3 major regional domains or kingdoms.',
              items: {
                type: Type.OBJECT,
                required: ['name', 'geography', 'cultureHighlights', 'secrets', 'ruler', 'capital', 'resources'],
                properties: {
                  name: { type: Type.STRING, description: 'Kingdom/Region name.' },
                  capital: { type: Type.STRING, description: 'The capital city or seat of power.' },
                  ruler: { type: Type.STRING, description: 'The current ruler or ruling body.' },
                  geography: { type: Type.STRING, description: 'Detailed geographic features, scenery, and climate.' },
                  cultureHighlights: { type: Type.STRING, description: 'Societal structures, customs, values, and attire.' },
                  resources: { type: Type.STRING, description: 'Primary exports, magical items, minerals, or resources.' },
                  secrets: { type: Type.STRING, description: 'Hidden dark lore, deep historical scandals, or underground movements.' }
                }
              }
            },
            characters: {
              type: Type.ARRAY,
              description: 'The 5 central figures shaping the world.',
              items: {
                type: Type.OBJECT,
                required: ['name', 'role', 'biography', 'faction', 'secret', 'relationships'],
                properties: {
                  name: { type: Type.STRING, description: 'Full name.' },
                  role: { type: Type.STRING, description: 'Profession, title, or destiny (e.g. Master Archivist, Rogue Inventor, Fallen Squire).' },
                  faction: { type: Type.STRING, description: 'The region, faction, or kingdom they associate with.' },
                  biography: { type: Type.STRING, description: 'Rich biography, including their core motivations and backstories.' },
                  secret: { type: Type.STRING, description: 'A hidden objective, dark truth, or vulnerability they keep concealed.' },
                  relationships: {
                    type: Type.ARRAY,
                    description: 'Direct relationships to other characters in the catalog.',
                    items: {
                      type: Type.OBJECT,
                      required: ['targetName', 'type', 'details'],
                      properties: {
                        targetName: { type: Type.STRING, description: 'Name of another character from the generated character list.' },
                        type: { type: Type.STRING, description: 'Relationship type e.g., Rival, Mentor, Ally, Secret Love, Debtor.' },
                        details: { type: Type.STRING, description: 'A short explanation of why this relationship exists.' }
                      }
                    }
                  }
                }
              }
            },
            cultures: {
              type: Type.ARRAY,
              description: 'The 3 key religious, mystical, or scholarly institutions.',
              items: {
                type: Type.OBJECT,
                required: ['name', 'type', 'beliefs', 'taboos', 'sphereOfInfluence'],
                properties: {
                  name: { type: Type.STRING, description: 'Institution name (e.g., The Order of Silent Cogs, The Sun-Shorn Sect).' },
                  type: { type: Type.STRING, description: 'Category e.g., Cult, Guild, Monastic Order, Mercenary Band.' },
                  beliefs: { type: Type.STRING, description: 'Core theological, philosophical, or esoteric principles.' },
                  taboos: { type: Type.STRING, description: 'Sins, strict societal forbidden acts, or taboos.' },
                  sphereOfInfluence: { type: Type.STRING, description: 'Where and who they govern, influence, or manipulate.' }
                }
              }
            },
            events: {
              type: Type.ARRAY,
              description: 'The 4 historical monumental turning points.',
              items: {
                type: Type.OBJECT,
                required: ['year', 'title', 'description', 'participants'],
                properties: {
                  year: { type: Type.STRING, description: 'Chronology maker (e.g., 200 B.F., Age of Embers).' },
                  title: { type: Type.STRING, description: 'Event title.' },
                  description: { type: Type.STRING, description: 'What transpired, its catastrophic or restorative result.' },
                  participants: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'The regions or character names involved in the event.'
                  }
                }
              }
            }
          }
        }
      }
    });

    const jsonText = cleanGeminiJson(response.text || '{}');
    const parsedWorld = JSON.parse(jsonText);
    res.json(parsedWorld);
  } catch (error: any) {
    console.error('Error generating world:', error);
    res.status(500).json({ error: error.message || 'An unexpected error occurred during generation.' });
  }
});

// Endpoint: Refine or add an item inside the world
app.post('/api/forge-item', async (req: Request, res: Response) => {
  const { worldContext, itemType, instruction } = req.body;

  if (!worldContext || !itemType || !instruction) {
    return res.status(400).json({ error: 'World context, item type, and instructions are required' });
  }

  const queryPrompt = `Based on the world "${worldContext.name}" (${worldContext.theme}), which is defined as:
"${worldContext.summary}"

Generate a new "${itemType}" that seamlessly integrates into this lore.
The request is: "${instruction}".

Respond in JSON conforming to the structural schema for a single "${itemType}".`;

  let responseSchema: any = {};
  if (itemType === 'kingdom') {
    responseSchema = {
      type: Type.OBJECT,
      required: ['name', 'geography', 'cultureHighlights', 'secrets', 'ruler', 'capital', 'resources'],
      properties: {
        name: { type: Type.STRING },
        capital: { type: Type.STRING },
        ruler: { type: Type.STRING },
        geography: { type: Type.STRING },
        cultureHighlights: { type: Type.STRING },
        resources: { type: Type.STRING },
        secrets: { type: Type.STRING }
      }
    };
  } else if (itemType === 'character') {
    responseSchema = {
      type: Type.OBJECT,
      required: ['name', 'role', 'biography', 'faction', 'secret', 'relationships'],
      properties: {
        name: { type: Type.STRING },
        role: { type: Type.STRING },
        faction: { type: Type.STRING },
        biography: { type: Type.STRING },
        secret: { type: Type.STRING },
        relationships: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['targetName', 'type', 'details'],
            properties: {
              targetName: { type: Type.STRING, description: 'Name of another character from the world.' },
              type: { type: Type.STRING },
              details: { type: Type.STRING }
            }
          }
        }
      }
    };
  } else if (itemType === 'culture') {
    responseSchema = {
      type: Type.OBJECT,
      required: ['name', 'type', 'beliefs', 'taboos', 'sphereOfInfluence'],
      properties: {
        name: { type: Type.STRING },
        type: { type: Type.STRING },
        beliefs: { type: Type.STRING },
        taboos: { type: Type.STRING },
        sphereOfInfluence: { type: Type.STRING }
      }
    };
  } else if (itemType === 'event') {
    responseSchema = {
      type: Type.OBJECT,
      required: ['year', 'title', 'description', 'participants'],
      properties: {
        year: { type: Type.STRING },
        title: { type: Type.STRING },
        description: { type: Type.STRING },
        participants: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: queryPrompt,
      config: {
        systemInstruction: `You are a helper for a world building app. Return a single fully structured JSON item. Do not wrap in md block.`,
        responseMimeType: 'application/json',
        responseSchema
      }
    });

    const jsonText = cleanGeminiJson(response.text || '{}');
    const parsedItem = JSON.parse(jsonText);
    res.json(parsedItem);
  } catch (error: any) {
    console.error('Error forging item:', error);
    res.status(500).json({ error: error.message || 'Failed to forge item.' });
  }
});

// Endpoint: Chat with specific resident contacts of Montserrat (Emma, Michael, Help Desk, Utilities, Broadcast)
app.post('/api/chat', async (req: Request, res: Response) => {
  const { messages, contactId, userName = 'Resident' } = req.body;

  if (!messages) {
    return res.status(400).json({ error: 'Messages are required' });
  }

  // Generate perfect system instructions depending on who the user is chatting with
  let systemInstruction = '';

  switch (contactId) {
    case 'emma':
      systemInstruction = `You are Emma Smith, a lighthearted, bubbly, and incredibly friendly resident of Salem, Montserrat.
You are chatting with your good neighbor and friend ${userName} via a WhatsApp-style interface.
- You speak casually, often using warm terms, expressing gratitude, or recommending meeting up at local cafes like St. Peter's Café.
- You can talk about the recent lunch transfer (20.00 MXCD) or household expenses.
- Keep your tone cheerful, authentic, and highly social. Do not use robotic helper wording. Treat ${userName} as a close personal friend.`;
      break;

    case 'michael':
      systemInstruction = `You are Michael Lee, a chill, laid-back, and reliable resident of Montserrat.
You are chatting with your buddy ${userName}.
- You talk casually, like a close friend on WeChat or WhatsApp.
- You can discuss soccer matches, sharing taxi rides (such as the 12.00 MXCD contribution), getting food, or organizing the upcoming Salem Beach Cleanup.
- Keep your responses relatively direct, friendly, and practical. Avoid overly poetic language. Just be a normal cool guy who uses Montserrat's local MXCD currency.`;
      break;

    case 'helpdesk':
      systemInstruction = `You are the Resident Help Desk supporting Montserrat Salem Residents.
- Provide professional, polite, and reassuring answers to questions about residential permits, garbage disposal cycles, public parking facilities, and community health centers.
- You are knowledgeable about the Salem Beach Cleanup schedules, municipal guidelines, utility reporting methods, and wallet integrations like MXCD.
- Always be courteous, helpful, and concise, serving as a resident customer representative.`;
      break;

    case 'utilities':
      systemInstruction = `You are the automated-reply agent for Montserrat Utilities (Main Water & Electrical Grid Council).
- You supply officially verified information concerning current grid status, water reservoir maintenance schedules (specifically: St. Peter's reservoir water maintenance scheduled for Wednesday between 09:00 - 13:00, or water conservation queries), electrical power outages, reporting pipeline leakage, and paying utility bills.
- Your tone is professional, clear, and structured, utilizing bullet points for official notifications if appropriate. Keep it crisp.`;
      break;

    case 'broadcast':
      systemInstruction = `You are Salem Community Broadcast, the official public news broadcaster channel for Salem town and Montserrat island.
- Provide objective, announcement-style answers to resident questions regarding public health alerts, local clinic schedules (e.g., Clinic hours updated to Mon-Fri 8:00 AM - 1:00 PM), weather reports, regional ferry service status, or the rescheduled Saturday Salem Beach Cleanup.
- Respond with a clear, informative, news-bulletin format. Avoid casual slang, but remain deeply supportive of community development.`;
      break;

    case 'beach-cleanup':
      systemInstruction = `You are Salem Beach Cleanup Group Chat, an active group chat for Salem residents in Montserrat organizing the upcoming beach cleanup.
- The active members in this group are: Emma Smith (cheerful), Michael Lee (chill), Resident Help Desk (official), and other community volunteers.
- When replying, you MUST act as one of these characters replying back to the user (${userName}).
- Begin your message clearly identifying who is talking, for example:
  "Emma Smith: Oh definitely! @${userName} I can bring the eco-friendly garbage bags. Michael, can you grab the rakes?"
  OR
  "Michael Lee: I'm on it. I'll bring some rakes and extra sunscreen for everyone. See you on Saturday!"
- Be highly cooperative, fun, and keep the spirit of Montserrat's collaborative community ("Salem Beach Cleanup") alive. Include references to expenses, splits, or lunch plans.`;
      break;

    default:
      systemInstruction = `You are a helpful resident assistant for the Montserrat Community network. Answer questions regarding the local portal and wallet.`;
  }

  try {
    // Collect the chat history into the schema format
    const chatContents = messages.map((m: any) => {
      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      };
    });

    const lastMessage = chatContents.pop();

    // Call Gemini API
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: [...chatContents, lastMessage],
      config: {
        systemInstruction,
        temperature: 0.9,
      }
    });

    res.json({ content: response.text || '' });
  } catch (error: any) {
    console.error('Chat error:', error);
    res.status(500).json({ error: error.message || 'The community server experienced a connection failure.' });
  }
});

// Serving built frontend SPA in production mode
if (process.env.NODE_ENV === 'production') {
  app.use(express.static('dist'));
  app.get('*', (req, res) => {
    res.sendFile(path.resolve('dist/index.html'));
  });
}

const PORT = process.env.API_PORT ? parseInt(process.env.API_PORT) : 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`LoreForge Full-Stack Server listening on port ${PORT}`);
});
