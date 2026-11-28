import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DISK_CACHE_DIR = path.join('/tmp', 'sman1-tts-cache');

interface TtsCacheEntry {
  audioBase64: string;
  mimeType: string;
  createdAt: number;
}

// Simple in-memory LRU-like cache for repeated school bell announcements
const ttsCache = new Map<string, TtsCacheEntry>();
const MAX_CACHE_ENTRIES = 150;

function getCacheFilePath(cacheKey: string): string {
  const hash = crypto.createHash('sha256').update(cacheKey).digest('hex');
  return path.join(DISK_CACHE_DIR, `${hash}.json`);
}

async function readDiskCache(cacheKey: string): Promise<TtsCacheEntry | null> {
  try {
    const raw = await fs.readFile(getCacheFilePath(cacheKey), 'utf8');
    const parsed = JSON.parse(raw) as TtsCacheEntry;
    if (parsed?.audioBase64) return parsed;
  } catch {
    // cache miss
  }
  return null;
}

async function writeDiskCache(cacheKey: string, entry: TtsCacheEntry): Promise<void> {
  try {
    await fs.mkdir(DISK_CACHE_DIR, { recursive: true });
    await fs.writeFile(getCacheFilePath(cacheKey), JSON.stringify(entry), 'utf8');
  } catch {
    // ignore disk cache write failure
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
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

function buildStylePrompt(
  lang: 'id' | 'en',
  announcerStyle: string,
  gender: string
): string {
  const isMale = gender === 'male';
  const voicePersona = isMale
    ? 'male'
    : 'young adult Indonesian female';

  if (lang === 'en') {
    switch (announcerStyle) {
      case 'airport':
        return `Warm, polite, articulate ${isMale ? 'male' : 'young female'} international airport public-address announcer (like Garuda Indonesia terminal boarding announcement). Calm, crystal-clear, unhurried, welcoming and poised tone with graceful pauses between phrases.`;
      case 'radio':
        return `Crisp, confident, articulate ${isMale ? 'male' : 'female'} broadcast news announcer. Steady tempo, clear enunciation, authoritative and energetic.`;
      case 'gentle':
        return `Gentle, warm, comforting ${isMale ? 'male' : 'female'} school announcer. Soft-spoken, friendly, reassuring, and easy to understand for students.`;
      case 'formal':
      default:
        return `Formal, dignified, clear ${isMale ? 'male' : 'female'} school public-address announcer. Polite, measured cadence, crisp articulation for official school announcements.`;
    }
  }

  // Indonesian ('id')
  switch (announcerStyle) {
    case 'airport':
      return `Penyiar wanita bandara Indonesia (gaya pengumuman boarding Garuda Indonesia). Suara ${voicePersona} yang hangat, jernih, lembut namun berwibawa, ramah, dan artikulasi sangat jelas. Tempo tenang dan tidak terburu-buru, dengan jeda napas yang anggun setelah kata sapaan dan antarklausa.`;
    case 'radio':
      return `Penyiar radio dan berita profesional berbahasa Indonesia. Suara ${isMale ? 'pria' : 'wanita'} yang tegas, mantap, jernih, dinamis, dan intonasi siaran yang terukur.`;
    case 'gentle':
      return `Penyiar sekolah berbahasa Indonesia yang ramah, lembut, hangat, dan menenangkan. Suara ${isMale ? 'pria' : 'wanita'} yang bersahabat, santun, dan nyaman didengar oleh siswa-siswi di kelas.`;
    case 'formal':
    default:
      return `Penyiar resmi dan protokoler sekolah berbahasa Indonesia. Suara ${isMale ? 'pria' : 'wanita'} yang sopan, berwibawa, artikulasi lugas, jelas, dan tertib untuk pengumuman resmi sekolah.`;
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    res.json({
      ok: true,
      ttsConfigured: Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY'),
    });
  });

  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      const {
        text,
        lang = 'id',
        voiceName = 'Zephyr',
        announcerStyle = 'airport',
        gender = 'female',
      } = req.body ?? {};

      if (typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Teks pengumuman tidak boleh kosong.' });
        return;
      }

      const cleanText = text.trim().slice(0, 1500);
      const normalizedLang: 'id' | 'en' = lang === 'en' ? 'en' : 'id';
      const allowedVoices = ['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir'];
      const resolvedVoice =
        typeof voiceName === 'string' && allowedVoices.includes(voiceName)
          ? voiceName
          : gender === 'male'
          ? 'Charon'
          : 'Zephyr';

      const stylePrompt = buildStylePrompt(normalizedLang, announcerStyle, gender);
      const cacheKey = `v1|${resolvedVoice}|${normalizedLang}|${announcerStyle}|${gender}|${cleanText}`;

      const memCached = ttsCache.get(cacheKey);
      if (memCached) {
        res.json({
          audioBase64: memCached.audioBase64,
          mimeType: memCached.mimeType,
          cached: true,
          voiceName: resolvedVoice,
        });
        return;
      }

      const diskCached = await readDiskCache(cacheKey);
      if (diskCached) {
        ttsCache.set(cacheKey, diskCached);
        res.json({
          audioBase64: diskCached.audioBase64,
          mimeType: diskCached.mimeType,
          cached: true,
          voiceName: resolvedVoice,
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Kunci API Gemini belum tersedia di server (Settings > Secrets). Silakan periksa GEMINI_API_KEY atau gunakan mode Browser TTS.',
        });
        return;
      }

      const candidateModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
      let base64Audio: string | undefined;
      let mimeType = 'audio/wav';
      let lastErr: unknown = null;

      for (const modelName of candidateModels) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: cleanText,
                    speechMetadata: {
                      style: stylePrompt,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: resolvedVoice,
                  },
                },
              },
            },
          });

          const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
          if (inlineData?.data) {
            base64Audio = inlineData.data;
            mimeType = inlineData.mimeType || 'audio/wav';
            break;
          }
        } catch (err) {
          lastErr = err;
          const errMsg = (err as { message?: string })?.message || '';
          const errStatus = (err as { status?: number; code?: number })?.status ?? (err as { code?: number })?.code;
          const isQuota =
            errStatus === 429 ||
            errMsg.includes('"code":429') ||
            errMsg.includes('RESOURCE_EXHAUSTED') ||
            errMsg.includes('quota');
          if (!isQuota) {
            throw err;
          }
          // Try next TTS model bucket if 429
        }
      }

      if (!base64Audio) {
        if (lastErr) throw lastErr;
        res.status(502).json({
          error: 'Model TTS tidak mengembalikan data audio.',
        });
        return;
      }

      const entry: TtsCacheEntry = {
        audioBase64: base64Audio,
        mimeType,
        createdAt: Date.now(),
      };

      if (ttsCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, entry);
      void writeDiskCache(cacheKey, entry);

      res.json({
        audioBase64: base64Audio,
        mimeType,
        cached: false,
        voiceName: resolvedVoice,
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; code?: number; message?: string };
      const msg = errorObj?.message || 'Gagal menghasilkan suara AI Announcer.';
      const rawStatus = errorObj?.status ?? errorObj?.code;
      const isQuotaError =
        rawStatus === 429 ||
        msg.includes('"code":429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('quota');
      const isAuthError =
        rawStatus === 400 ||
        rawStatus === 403 ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('API_KEY_INVALID');

      if (isQuotaError) {
        console.warn('Gemini TTS quota limit reached (429).');
        res.status(429).json({
          error:
            'Kuota harian gratis AI Announcer telah tercapai. Anda dapat mengaktifkan kunci API berbayar di Settings > Secrets atau beralih ke Browser TTS.',
        });
        return;
      }

      if (isAuthError) {
        console.warn('Gemini TTS auth/key issue:', rawStatus || 403);
        res.status(rawStatus === 400 ? 400 : 403).json({
          error:
            'Kunci API Gemini tidak valid atau tidak memiliki izin akses. Periksa Settings > Secrets.',
        });
        return;
      }

      console.error('Gemini TTS unexpected error:', msg);
      res.status(typeof rawStatus === 'number' ? rawStatus : 500).json({ error: msg });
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
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`School Bell PA Server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
