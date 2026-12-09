import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getErrorStatus(err: unknown): number {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const status = Number((err as { status?: unknown }).status);
    if (status >= 400 && status < 600) return status;
  }
  const msg = err instanceof Error ? err.message : '';
  if (msg.includes('not configured')) return 503;
  return 500;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') });
  });

  // 1. Suggest a fair chore rotation
  app.post('/api/ai/chore-rotation', async (req, res) => {
    try {
      const { houseName, members, tasks } = req.body as {
        houseName: string;
        members: Array<{ id: string; name: string }>;
        tasks: Array<{ title: string; category: string; assigneeId: string; status: string; recurrence: string }>;
      };

      if (!Array.isArray(members) || members.length === 0) {
        res.status(400).json({ error: 'At least one house member is required.' });
        return;
      }

      const ai = getAiClient();
      const prompt = `You are helping a shared household named "${houseName || 'Homebase'}" create a fair, balanced weekly chore and cooking rotation.
Members: ${JSON.stringify(members)}
Current & recent tasks: ${JSON.stringify(tasks || [])}

Suggest a fair rotation of 4 to 6 key recurring household tasks (cleaning, kitchen, trash/recycling, cooking) balanced evenly across the members. Keep titles practical, calm, and friendly.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: 'Return concise, practical household chore assignments balanced fairly across all listed members.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'A friendly 1-2 sentence explanation of why this rotation is fair.',
              },
              assignments: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    category: { type: Type.STRING, description: 'cleaning, cooking, or general' },
                    assigneeId: { type: Type.STRING, description: 'Must match one of the provided member IDs' },
                    assigneeName: { type: Type.STRING },
                    scheduleNote: { type: Type.STRING, description: 'e.g. Every Tuesday evening' },
                    recurrence: { type: Type.STRING, description: 'daily, weekly, or once' },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const status = getErrorStatus(err);
      const message = err instanceof Error ? err.message : 'Failed to generate chore rotation.';
      res.status(status).json({ error: message });
    }
  });

  // 2. Suggest what to cook based on available ingredients
  app.post('/api/ai/cook-suggestion', async (req, res) => {
    try {
      const { ingredients, servings, dietaryNotes } = req.body as {
        ingredients: string[];
        servings?: number;
        dietaryNotes?: string;
      };

      if (!Array.isArray(ingredients) || ingredients.length === 0) {
        res.status(400).json({ error: 'Please list at least one ingredient on hand.' });
        return;
      }

      const ai = getAiClient();
      const prompt = `Housemates have these ingredients on hand: ${ingredients.join(', ')}.
Servings needed: ${servings || 4}.
Notes: ${dietaryNotes || 'None'}.
Suggest 3 realistic, comforting shared-house meals they can cook mostly using what they already have, plus any tiny missing pantry staples.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: 'Suggest practical, delicious shared-household meals with realistic prep times.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              meals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    prepMinutes: { type: Type.INTEGER },
                    description: { type: Type.STRING },
                    usesIngredients: { type: Type.ARRAY, items: { type: Type.STRING } },
                    missingBasics: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const status = getErrorStatus(err);
      const message = err instanceof Error ? err.message : 'Failed to suggest recipes.';
      res.status(status).json({ error: message });
    }
  });

  // 3. Suggest grocery items running low based on past lists
  app.post('/api/ai/grocery-suggestions', async (req, res) => {
    try {
      const { currentItems, pastItems, householdSize } = req.body as {
        currentItems: string[];
        pastItems: string[];
        householdSize?: number;
      };

      const ai = getAiClient();
      const prompt = `Household size: ${householdSize || 4}.
Items currently on the active grocery list: ${(currentItems || []).join(', ') || 'None'}.
Items bought in recent trips: ${(pastItems || []).join(', ') || 'Milk, bread, dish soap, coffee, eggs, olive oil'}.

Suggest 5 household essentials or groceries likely running low that are NOT already on the active list. Include a short friendly reason based on household rhythm.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: 'Suggest practical staple groceries or cleaning supplies likely running low without repeating items already on the active list.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    quantity: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const status = getErrorStatus(err);
      const message = err instanceof Error ? err.message : 'Failed to suggest grocery items.';
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Homebase server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
