import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function readConfiguredApiKey(): string | null {
  const raw = (process.env.GEMINI_API_KEY || '').trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') return null;
  return raw;
}

let cachedAi: GoogleGenAI | null = null;
let cachedAudioAi: GoogleGenAI | null = null;
let cachedKey: string | null = null;

function getAiClients(): { ai: GoogleGenAI; audioAi: GoogleGenAI } {
  const apiKey = readConfiguredApiKey();
  if (!apiKey) {
    const err = new Error('MISSING_GEMINI_API_KEY') as Error & { status?: number };
    err.status = 503;
    throw err;
  }
  if (cachedAi && cachedAudioAi && cachedKey === apiKey) {
    return { ai: cachedAi, audioAi: cachedAudioAi };
  }
  cachedKey = apiKey;
  cachedAi = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
  cachedAudioAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
  return { ai: cachedAi, audioAi: cachedAudioAi };
}

const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
const ALLOWED_STYLES = new Set(['launch', 'minimal', 'energetic', 'story']);
const ALLOWED_RATIOS = new Set(['16:9', '9:16', '1:1']);

function extractApiError(err: unknown, language: 'hi' | 'en' = 'hi'): { status: number; message: string } {
  const e = err as { status?: number; code?: number; message?: string };
  const raw = typeof e?.message === 'string' ? e.message : 'Unexpected server error';
  const status = typeof e?.status === 'number' ? e.status : 500;

  if (
    raw === 'MISSING_GEMINI_API_KEY' ||
    raw.includes('Could not load the default credentials') ||
    raw.includes('default credentials')
  ) {
    return {
      status: 503,
      message:
        language === 'hi'
          ? 'सर्वर पर GEMINI_API_KEY सेट नहीं है। Render Dashboard → Environment में जाकर GEMINI_API_KEY (आपकी फ्री AI Studio API key) जोड़ें और Save करके सर्वर री-डिप्लॉय करें।'
          : 'GEMINI_API_KEY is not set on the server. Add GEMINI_API_KEY in Render Dashboard → Environment (or Settings > Secrets), save, and redeploy.',
    };
  }

  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || status === 403) {
    return {
      status: 403,
      message:
        language === 'hi'
          ? 'GEMINI_API_KEY अमान्य है। कृपया Render Dashboard → Environment में अपनी सही API key जांचें।'
          : 'API key missing or invalid. Please check GEMINI_API_KEY in your server environment settings.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      message:
        language === 'hi'
          ? 'API रेट लिमिट या कोटा पूरा हो गया है। कृपया थोड़ी देर बाद फिर प्रयास करें।'
          : 'Rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: raw };
}

function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

function isValidHexColor(value: unknown): string {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim();
  }
  return '#E5A93C';
}

function clampDuration(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 5;
  return Math.max(3, Math.min(10, Math.round(num * 2) / 2));
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, apiKeyConfigured: Boolean(readConfiguredApiKey()) });
  });

  // Analyze extracted app ZIP metadata & source snippets into a structured storyboard + Flow prompts
  app.post('/api/analyze-project', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const projectName = sanitizeText(body.projectName, 120) || 'My App';
      const language = body.language === 'en' ? 'en' : 'hi';
      const videoStyle = ALLOWED_STYLES.has(String(body.videoStyle)) ? String(body.videoStyle) : 'launch';
      const aspectRatio = ALLOWED_RATIOS.has(String(body.aspectRatio)) ? String(body.aspectRatio) : '16:9';
      const targetScenesRaw = Number(body.targetScenes);
      const targetScenes = Number.isFinite(targetScenesRaw)
        ? Math.max(4, Math.min(7, Math.round(targetScenesRaw)))
        : 5;

      const fileTree = Array.isArray(body.fileTree)
        ? body.fileTree.slice(0, 120).map((f) => sanitizeText(f, 180)).filter(Boolean)
        : [];
      const imageNames = Array.isArray(body.imageNames)
        ? body.imageNames.slice(0, 24).map((f) => sanitizeText(f, 180)).filter(Boolean)
        : [];
      const readme = sanitizeText(body.readme, 4000);
      const packageJson = sanitizeText(body.packageJson, 2500);
      const briefNotes = sanitizeText(body.briefNotes, 2000);

      const codeSnippets = Array.isArray(body.codeSnippets)
        ? body.codeSnippets.slice(0, 10).map((item) => {
            const s = item as { path?: unknown; content?: unknown };
            return {
              path: sanitizeText(s?.path, 160),
              content: sanitizeText(s?.content, 1800),
            };
          })
        : [];

      if (!fileTree.length && !readme && !briefNotes && !codeSnippets.length) {
        res.status(400).json({ error: 'Please upload an app ZIP or provide an app description first.' });
        return;
      }

      const langInstruction =
        language === 'hi'
          ? 'Write appTitle, tagline, summary, targetAudience, and every scene title, kicker, headline, subtext, voiceover, and flowCameraNote in natural, crisp, modern Hindi (Devanagari script, keeping product names and familiar tech words clean). HOWEVER, write every scene flowPrompt in rich cinematic English because Google Flow / Veo responds best to English prompts.'
          : 'Write all copy, voiceover, and flowPrompt in sharp, high-impact professional English.';

      const styleDescriptions: Record<string, string> = {
        launch: 'Apple/Linear-inspired luxury product keynote: confident pacing, obsidian contrast, crisp motion typography.',
        minimal: 'Architectural minimalist film: calm rhythm, generous whitespace, understated typography, gentle drift.',
        energetic: 'Modern high-retention social promo reel: punchy short headlines, dynamic motion shifts, bold hook.',
        story: 'Problem-to-solution founder narrative: empathetic opening, clear workflow reveal, memorable close.',
      };

      const prompt = [
        `Analyze this software application and direct a ${targetScenes}-scene promotional launch video.`,
        `Aspect ratio: ${aspectRatio}.`,
        `Creative direction: ${styleDescriptions[videoStyle]}`,
        langInstruction,
        '',
        `Archive / App Name: ${projectName}`,
        briefNotes ? `Creator Notes: ${briefNotes}` : '',
        packageJson ? `package.json:\n${packageJson}` : '',
        readme ? `README:\n${readme}` : '',
        fileTree.length ? `File Structure (${fileTree.length} files):\n${fileTree.join('\n')}` : '',
        imageNames.length
          ? `Extracted Image Assets available to bind to scenes (use exact filename in preferredImageName when relevant, otherwise empty string):\n${imageNames.join('\n')}`
          : 'No image assets found inside archive (set preferredImageName to "").',
        codeSnippets.length
          ? `Key Source Snippets:\n${codeSnippets.map((s) => `--- ${s.path} ---\n${s.content}`).join('\n\n')}`
          : '',
        '',
        'Rules:',
        '- Scene 1 MUST be layout "hero" (strong hook + app title reveal).',
        '- Final scene MUST be layout "outro" (clear call-to-action).',
        '- Middle scenes should vary across "showcase", "features", "split", and "metric" layouts so the edit feels dynamic.',
        '- Headlines must be short and punchy (max 7 words).',
        '- Voiceover per scene should be 1 concise natural sentence matching the scene duration (4–7 seconds spoken).',
        '- Every flowPrompt MUST be ready to paste directly into Google Flow (Veo): describe camera lens, movement (dolly, pan, macro push-in), lighting, environment, subject action, color mood, and framing tailored to the app domain and aspect ratio. Never include gibberish text instructions inside flowPrompt.',
        '- primaryColor must be a refined 6-digit hex color suited to the app (avoid overly neon magenta/cyan).',
      ]
        .filter(Boolean)
        .join('\n');

      const { ai } = getAiClients();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are an executive film director and motion designer specializing in high-craft software product launch videos and Google Flow (Veo) prompt engineering. Ground every claim strictly in the provided app files and creator notes; never invent fake user counts or unverified metrics.',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              appTitle: { type: 'string' },
              tagline: { type: 'string' },
              summary: { type: 'string' },
              targetAudience: { type: 'string' },
              primaryColor: { type: 'string' },
              musicMood: {
                type: 'string',
                enum: ['cinematic', 'upbeat', 'minimal', 'warm'],
              },
              techStack: {
                type: 'array',
                items: { type: 'string' },
              },
              scenes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    kicker: { type: 'string' },
                    headline: { type: 'string' },
                    subtext: { type: 'string' },
                    voiceover: { type: 'string' },
                    durationSec: { type: 'number' },
                    layout: {
                      type: 'string',
                      enum: ['hero', 'showcase', 'features', 'split', 'metric', 'outro'],
                    },
                    motion: {
                      type: 'string',
                      enum: ['zoom-in', 'pan-left', 'pan-right', 'float-tilt', 'reveal-up'],
                    },
                    transition: {
                      type: 'string',
                      enum: ['crossfade', 'slide-left', 'dip-black'],
                    },
                    backdropPlate: {
                      type: 'string',
                      enum: ['obsidian', 'cobalt', 'minimal-dark'],
                    },
                    preferredImageName: { type: 'string' },
                    flowPrompt: { type: 'string' },
                    flowCameraNote: { type: 'string' },
                  },
                  required: [
                    'title',
                    'kicker',
                    'headline',
                    'subtext',
                    'voiceover',
                    'durationSec',
                    'layout',
                    'motion',
                    'transition',
                    'backdropPlate',
                    'preferredImageName',
                    'flowPrompt',
                    'flowCameraNote',
                  ],
                },
              },
            },
            required: [
              'appTitle',
              'tagline',
              'summary',
              'targetAudience',
              'primaryColor',
              'musicMood',
              'techStack',
              'scenes',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty storyboard response received from AI.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        appTitle?: string;
        tagline?: string;
        summary?: string;
        targetAudience?: string;
        primaryColor?: string;
        musicMood?: string;
        techStack?: string[];
        scenes?: Array<Record<string, unknown>>;
      };

      const validLayouts = new Set(['hero', 'showcase', 'features', 'split', 'metric', 'outro']);
      const validMotions = new Set(['zoom-in', 'pan-left', 'pan-right', 'float-tilt', 'reveal-up']);
      const validTransitions = new Set(['crossfade', 'slide-left', 'dip-black']);
      const validPlates = new Set(['obsidian', 'cobalt', 'minimal-dark']);
      const validMoods = new Set(['cinematic', 'upbeat', 'minimal', 'warm']);

      const scenes = (Array.isArray(parsed.scenes) ? parsed.scenes : []).slice(0, 8).map((s, idx) => ({
        id: `scene-${Date.now()}-${idx}`,
        title: sanitizeText(s.title, 80) || `Scene ${idx + 1}`,
        kicker: sanitizeText(s.kicker, 48),
        headline: sanitizeText(s.headline, 90) || projectName,
        subtext: sanitizeText(s.subtext, 180),
        voiceover: sanitizeText(s.voiceover, 320),
        durationSec: clampDuration(s.durationSec),
        layout: validLayouts.has(String(s.layout)) ? String(s.layout) : 'showcase',
        motion: validMotions.has(String(s.motion)) ? String(s.motion) : 'zoom-in',
        transition: validTransitions.has(String(s.transition)) ? String(s.transition) : 'crossfade',
        backdropPlate: validPlates.has(String(s.backdropPlate)) ? String(s.backdropPlate) : 'obsidian',
        preferredImageName: sanitizeText(s.preferredImageName, 180),
        flowPrompt: sanitizeText(s.flowPrompt, 900),
        flowCameraNote: sanitizeText(s.flowCameraNote, 160),
      }));

      res.json({
        appTitle: sanitizeText(parsed.appTitle, 80) || projectName,
        tagline: sanitizeText(parsed.tagline, 140),
        summary: sanitizeText(parsed.summary, 420),
        targetAudience: sanitizeText(parsed.targetAudience, 120),
        primaryColor: isValidHexColor(parsed.primaryColor),
        musicMood: validMoods.has(String(parsed.musicMood)) ? String(parsed.musicMood) : 'cinematic',
        techStack: Array.isArray(parsed.techStack)
          ? parsed.techStack.slice(0, 8).map((t) => sanitizeText(t, 40)).filter(Boolean)
          : [],
        scenes,
      });
    } catch (err) {
      const lang = (req.body as Record<string, unknown>)?.language === 'en' ? 'en' : 'hi';
      const apiErr = extractApiError(err, lang);
      res.status(apiErr.status).json({ error: apiErr.message });
    }
  });

  // Refine a single Google Flow prompt + camera note
  app.post('/api/refine-flow-prompt', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const appTitle = sanitizeText(body.appTitle, 100);
      const sceneTitle = sanitizeText(body.sceneTitle, 100);
      const currentPrompt = sanitizeText(body.currentPrompt, 1000);
      const instruction = sanitizeText(body.instruction, 400);
      const aspectRatio = ALLOWED_RATIOS.has(String(body.aspectRatio)) ? String(body.aspectRatio) : '16:9';
      const language = body.language === 'en' ? 'en' : 'hi';

      if (!currentPrompt || !instruction) {
        res.status(400).json({ error: 'Current prompt and refinement instruction are required.' });
        return;
      }

      const { ai } = getAiClients();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You refine prompts specifically for Google Flow (Veo) cinematic video generation. Return concise, visual, camera-driven English prompts.',
        input: [
          `App: ${appTitle}`,
          `Scene: ${sceneTitle}`,
          `Aspect ratio: ${aspectRatio}`,
          `Current Flow prompt:\n${currentPrompt}`,
          `User adjustment request:\n${instruction}`,
          `Provide the improved English flowPrompt and a 1-sentence camera note in ${language === 'hi' ? 'Hindi (Devanagari)' : 'English'}.`,
        ].join('\n\n'),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              flowPrompt: { type: 'string' },
              flowCameraNote: { type: 'string' },
            },
            required: ['flowPrompt', 'flowCameraNote'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'No refined prompt returned.' });
        return;
      }
      const parsed = JSON.parse(rawText) as { flowPrompt?: string; flowCameraNote?: string };
      res.json({
        flowPrompt: sanitizeText(parsed.flowPrompt, 950) || currentPrompt,
        flowCameraNote: sanitizeText(parsed.flowCameraNote, 180),
      });
    } catch (err) {
      const lang = (req.body as Record<string, unknown>)?.language === 'en' ? 'en' : 'hi';
      const apiErr = extractApiError(err, lang);
      res.status(apiErr.status).json({ error: apiErr.message });
    }
  });

  // Free-tier Gemini 3.8 Flash Lite TTS voiceover generation (returns WAV data)
  app.post('/api/generate-voiceover', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const text = sanitizeText(body.text, 900);
      const language = body.language === 'en' ? 'en-US' : 'hi-IN';
      const voice = ALLOWED_VOICES.has(String(body.voice)) ? String(body.voice) : 'Kore';
      const style = sanitizeText(body.style, 160) || 'Calm, confident commercial product film narrator';

      if (!text) {
        res.status(400).json({ error: 'Voiceover script text is empty.' });
        return;
      }

      const { audioAi } = getAiClients();
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language,
              voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Voiceover audio could not be generated.' });
        return;
      }

      res.json({
        mimeType: audio.mime_type || 'audio/wav',
        base64: audio.data,
      });
    } catch (err) {
      const lang = (req.body as Record<string, unknown>)?.language === 'en' ? 'en' : 'hi';
      const apiErr = extractApiError(err, lang);
      res.status(apiErr.status).json({ error: apiErr.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FlowCut Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
