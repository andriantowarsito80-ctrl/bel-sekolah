import { SoundTone, LanguageMode, AnnouncerStyle, VoiceGenderPreference, VoiceEngineType, AiVoicePreset } from '../types';

let audioCtx: AudioContext | null = null;
let cachedTerminalImpulse: AudioBuffer | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeHtmlAudioCleanup: (() => void) | null = null;

// Client-side WAV Blob cache so repeated school bells play instantaneously
const aiAudioBlobCache = new Map<string, Blob>();
const MAX_CLIENT_AUDIO_CACHE = 80;

export interface AiVoicePresetInfo {
  id: AiVoicePreset;
  label: string;
  gender: 'female' | 'male';
  description: string;
  recommended?: boolean;
}

export const AI_VOICE_PRESETS: AiVoicePresetInfo[] = [
  {
    id: 'Zephyr',
    label: '👩 Zephyr — Penyiar Wanita Muda & Hangat',
    gender: 'female',
    description: 'Karakter lembut, jernih, ramah & artikulasi seperti penyiar Bandara pada video.',
    recommended: true,
  },
  {
    id: 'Kore',
    label: '👩 Kore — Penyiar Wanita Tenang & Berwibawa',
    gender: 'female',
    description: 'Intonasi tenang, elegan, dan resmi untuk pengumuman sekolah.',
  },
  {
    id: 'Charon',
    label: '👨 Charon — Penyiar Pria Berat & Tegas',
    gender: 'male',
    description: 'Suara pria berwibawa dan mantap untuk apel atau upacara.',
  },
  {
    id: 'Fenrir',
    label: '👨 Fenrir — Penyiar Pria Resmi & Lugas',
    gender: 'male',
    description: 'Suara pria jernih dan terstruktur untuk pemberitahuan umum.',
  },
  {
    id: 'Puck',
    label: '👨 Puck — Penyiar Pria Dinamis',
    gender: 'male',
    description: 'Suara pria ringan, cepat tanggap, dan modern.',
  },
];

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Generates a realistic, smooth Airport/School PA Hall Impulse Response
 * for subtle terminal broadcast warmth without muddying speech.
 */
function getTerminalReverbBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedTerminalImpulse && cachedTerminalImpulse.sampleRate === ctx.sampleRate) {
    return cachedTerminalImpulse;
  }
  const duration = 0.65;
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * duration);
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    let lpState = 0;
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      // Short pre-delay (~18ms) then smooth exponential decay
      if (t < 0.018) {
        data[i] = 0;
        continue;
      }
      const env = Math.pow(1 - i / length, 2.8);
      const white = (Math.random() * 2 - 1) * env;
      // Gentle low-pass damping so terminal echo sounds warm, not metallic
      lpState = lpState * 0.72 + white * 0.28;
      data[i] = lpState * 0.55;
    }
  }
  cachedTerminalImpulse = impulse;
  return impulse;
}

/**
 * Stops any currently playing speech (both AI Audio and Browser SpeechSynthesis)
 */
export function stopCurrentSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (activeHtmlAudioCleanup) {
    activeHtmlAudioCleanup();
    activeHtmlAudioCleanup = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeHtmlAudio = null;
  }
}

/**
 * Announcer Style presets configuration
 */
export const ANNOUNCER_STYLE_CONFIG: Record<
  AnnouncerStyle,
  { name: string; description: string; speed: number; pitch: number; tag: string }
> = {
  airport: {
    name: 'Penyiar Bandara & PA Elegan (Gaya Video)',
    description: 'Intonasi tenang, hangat, jeda anggun, & berwibawa seperti pengumuman bandara pada video.',
    speed: 0.96,
    pitch: 1.03,
    tag: 'Seperti Video',
  },
  formal: {
    name: 'Penyiar Resmi & Protokoler',
    description: 'Suara resmi, berwibawa, artikulasi lugas dan sopan untuk sekolah.',
    speed: 0.95,
    pitch: 1.0,
    tag: 'Resmi Sekolah',
  },
  radio: {
    name: 'Penyiar Berita & Radio Broadcast',
    description: 'Dinamis, tegas, jernih, dan artikulasi tempo mantap.',
    speed: 1.0,
    pitch: 0.98,
    tag: 'Tegas & Dinamis',
  },
  gentle: {
    name: 'Penyiar Ramah & Menenangkan',
    description: 'Nada hangat, bersahabat, dan nyaman didengar untuk peserta didik.',
    speed: 0.92,
    pitch: 1.05,
    tag: 'Hangat & Ramah',
  },
  custom: {
    name: 'Kustom Pengguna',
    description: 'Kecepatan dan nada disetel manual sesuai preferensi Anda.',
    speed: 1.0,
    pitch: 1.0,
    tag: 'Manual',
  },
};

/**
 * Creates a bell chime note with harmonic overtones and natural exponential decay
 */
function playBellNote(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  volume: number = 0.5,
  decayRate: number = 2.5
) {
  // Primary harmonic structure for metallic bell sound
  const harmonics = [1, 2.01, 3.12, 4.35, 5.8];
  const gains = [1.0, 0.4, 0.25, 0.15, 0.08];

  harmonics.forEach((multiplier, i) => {
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = i === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq * multiplier, startTime);

    const noteVol = volume * gains[i];
    gainNode.gain.setValueAtTime(noteVol, startTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * (1 / (i + 1)) * decayRate);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 1);
  });
}

/**
 * Synthesize Westminster Chime sequence (Full 8-note extended bell chime sequence)
 */
function playWestminsterChime(ctx: AudioContext, masterVolume: number): number {
  const now = ctx.currentTime;
  // Notes: E4, C4, D4, G3 | G3, D4, E4, C4
  const notes = [329.63, 261.63, 293.66, 196.00, 196.00, 293.66, 329.63, 261.63];
  const noteDuration = 0.75;
  const gap = 0.12;

  notes.forEach((freq, idx) => {
    const startTime = now + idx * (noteDuration + gap);
    playBellNote(ctx, freq, startTime, 3.0, masterVolume * 0.75, 2.2);
  });

  return (notes.length * (noteDuration + gap)) + 0.65;
}

/**
 * Synthesize Classic Electric Pulsing School Bell Ring (Extended 5.5s Ring)
 */
function playClassicBell(ctx: AudioContext, masterVolume: number): number {
  const now = ctx.currentTime;
  const totalDuration = 5.5; // Extended to 5.5 seconds ring
  const strikeInterval = 0.055; // fast hammer strikes
  const totalStrikes = Math.floor(totalDuration / strikeInterval);

  for (let i = 0; i < totalStrikes; i++) {
    const startTime = now + i * strikeInterval;
    const baseFreq = 880 + (Math.random() * 24 - 12);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, startTime);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(baseFreq * 2.14, startTime);

    gain.gain.setValueAtTime(masterVolume * 0.45, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.1);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc2.start(startTime);
    osc.stop(startTime + 0.12);
    osc2.stop(startTime + 0.12);
  }

  return totalDuration + 0.25;
}

/**
 * Synthesize Japanese School Chime (Extended 8-note Ting-Tong melody)
 */
function playJapaneseChime(ctx: AudioContext, masterVolume: number): number {
  const now = ctx.currentTime;
  // Melodic 8-note sequence: A4 -> F#4 -> D4 -> A3 | A3 -> D4 -> F#4 -> A4
  const notes = [440.0, 369.99, 293.66, 220.0, 220.0, 293.66, 369.99, 440.0];
  const step = 0.75;

  notes.forEach((freq, idx) => {
    const startTime = now + idx * step;
    playBellNote(ctx, freq, startTime, 3.2, masterVolume * 0.8, 2.5);
  });

  return (notes.length * step) + 0.65;
}

/**
 * Synthesize Gamelan Resonant Gong (Double Gong Strike)
 */
function playGamelanGong(ctx: AudioContext, masterVolume: number): number {
  const now = ctx.currentTime;
  const baseFreq = 128;
  const strikes = [0, 2.8];

  strikes.forEach((strikeTime) => {
    const harmonics = [1, 1.85, 2.76, 3.8, 5.2];
    const weights = [1.0, 0.6, 0.3, 0.15, 0.08];

    harmonics.forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(baseFreq * mult, now + strikeTime);

      const lfo = ctx.createOscillator();
      lfo.frequency.setValueAtTime(3.5, now + strikeTime);
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(2.0, now + strikeTime);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now + strikeTime);

      gain.gain.setValueAtTime(masterVolume * weights[idx] * 0.85, now + strikeTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + strikeTime + 5.0);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + strikeTime);
      osc.stop(now + strikeTime + 5.2);
      lfo.stop(now + strikeTime + 5.2);
    });
  });

  return 4.3;
}

/**
 * Digital Tri-tone Beep (Extended 6-note Chime)
 */
function playDigitalBeep(ctx: AudioContext, masterVolume: number): number {
  const now = ctx.currentTime;
  const tones = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50];
  const duration = 0.28;

  tones.forEach((freq, idx) => {
    const startTime = now + idx * (duration + 0.08);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(masterVolume * 0.55, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.15);
  });

  return (tones.length * 0.36) + 0.25;
}

/**
 * Ship / Navy Brass Double Strike (Extended Quad Strike)
 */
function playShipBell(ctx: AudioContext, masterVolume: number): number {
  const now = ctx.currentTime;
  const strikes = [0, 0.25, 1.2, 1.45];

  strikes.forEach((offset) => {
    const startTime = now + offset;
    playBellNote(ctx, 1200, startTime, 2.5, masterVolume * 0.8, 2.0);
  });

  return 2.6;
}

/**
 * Brass Heavy Ring (Extended Triple Brass Strike)
 */
function playBrassBell(ctx: AudioContext, masterVolume: number): number {
  const now = ctx.currentTime;
  const strikes = [0, 1.5, 3.0];
  
  strikes.forEach((offset) => {
    playBellNote(ctx, 587.33, now + offset, 3.8, masterVolume * 0.85, 2.5);
  });
  
  return 4.3;
}

/**
 * Marimba / Wooden Mallet Tropical Chime
 */
function playMarimbaChime(ctx: AudioContext, masterVolume: number): number {
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50];
  const step = 0.22;

  notes.forEach((freq, idx) => {
    const startTime = now + idx * step;
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    subOsc.type = 'triangle';

    osc.frequency.setValueAtTime(freq, startTime);
    subOsc.frequency.setValueAtTime(freq * 0.5, startTime);

    gain.gain.setValueAtTime(masterVolume * 0.7, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.45);

    osc.connect(gain);
    subOsc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    subOsc.start(startTime);
    osc.stop(startTime + 0.5);
    subOsc.stop(startTime + 0.5);
  });

  return (notes.length * step) + 0.35;
}

/**
 * Cathedral Church Tower Bell (Deep Sovereign Toll)
 */
function playChurchBell(ctx: AudioContext, masterVolume: number): number {
  const now = ctx.currentTime;
  const strikes = [0, 2.5];
  const baseFreq = 146.83; // D3 deep fundamental

  strikes.forEach((offset) => {
    const startTime = now + offset;
    const partials = [0.5, 1.0, 1.19, 1.49, 2.0, 2.76, 3.4, 4.2];
    const weights = [0.8, 1.0, 0.4, 0.35, 0.25, 0.15, 0.1, 0.05];

    partials.forEach((mult, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(baseFreq * mult, startTime);

      gain.gain.setValueAtTime(masterVolume * weights[i] * 0.8, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 4.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 4.8);
    });
  });

  return 4.2;
}

/**
 * Tubular Orchestra Brass Chime
 */
function playTubularChime(ctx: AudioContext, masterVolume: number): number {
  const now = ctx.currentTime;
  const notes = [329.63, 415.30, 493.88, 659.25];
  const step = 0.65;

  notes.forEach((freq, idx) => {
    const startTime = now + idx * step;
    playBellNote(ctx, freq, startTime, 3.5, masterVolume * 0.8, 2.8);
  });

  return (notes.length * step) + 0.65;
}

/**
 * Airport / Bullet Train Chime (Modern Ding-Dong)
 */
function playAirportChime(ctx: AudioContext, masterVolume: number): number {
  const now = ctx.currentTime;
  const notes = [523.25, 698.46, 783.99, 1046.50];
  const step = 0.38;

  notes.forEach((freq, idx) => {
    const startTime = now + idx * step;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 2.005, startTime);

    gain.gain.setValueAtTime(masterVolume * 0.65, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 1.8);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc2.start(startTime);
    osc.stop(startTime + 2.0);
    osc2.stop(startTime + 2.0);
  });

  return (notes.length * step) + 0.55;
}

/**
 * Celesta / Glockenspiel Fairy Crystal Chime
 */
function playCelestaChime(ctx: AudioContext, masterVolume: number): number {
  const now = ctx.currentTime;
  const notes = [783.99, 1046.50, 1318.51, 1567.98, 1318.51, 1567.98];
  const step = 0.28;

  notes.forEach((freq, idx) => {
    const startTime = now + idx * step;
    playBellNote(ctx, freq, startTime, 2.5, masterVolume * 0.7, 3.2);
  });

  return (notes.length * step) + 0.45;
}

/**
 * Synthesizes a crystal-clear Public Address (PA) Announcer Paging Chime (Attention Ping)
 * Uses a crisp 4-tone Airport chime when airport style is active.
 */
export function playPagingChime(
  ctx: AudioContext,
  masterVolume: number,
  style: AnnouncerStyle = 'airport'
): number {
  const now = ctx.currentTime;
  const isAirport = style === 'airport';
  const notes = isAirport
    ? [523.25, 659.25, 783.99, 1046.50]
    : [587.33, 739.99, 880.00];
  const step = isAirport ? 0.16 : 0.14;

  notes.forEach((freq, idx) => {
    const startTime = now + idx * step;
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    subOsc.type = isAirport ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    subOsc.frequency.setValueAtTime(freq * 2.004, startTime);

    const noteVol = masterVolume * (isAirport ? 0.62 : 0.75);
    gain.gain.setValueAtTime(noteVol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + (isAirport ? 1.05 : 0.9));

    osc.connect(gain);
    subOsc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    subOsc.start(startTime);
    osc.stop(startTime + (isAirport ? 1.15 : 1.0));
    subOsc.stop(startTime + (isAirport ? 1.15 : 1.0));
  });

  return (notes.length * step) + 0.35;
}

export function triggerPagingChime(volume: number = 0.8, style: AnnouncerStyle = 'airport'): number {
  try {
    const ctx = getAudioContext();
    return playPagingChime(ctx, volume, style);
  } catch (err) {
    console.error('Error playing paging chime:', err);
    return 1.0;
  }
}

/**
 * Plays selected bell tone using Web Audio API
 * Returns total chime duration in seconds.
 */
export function triggerTone(tone: SoundTone, volume: number = 0.8): number {
  try {
    const ctx = getAudioContext();
    switch (tone) {
      case 'westminster':
        return playWestminsterChime(ctx, volume);
      case 'classic':
        return playClassicBell(ctx, volume);
      case 'japanese':
        return playJapaneseChime(ctx, volume);
      case 'gamelan':
        return playGamelanGong(ctx, volume);
      case 'digital':
        return playDigitalBeep(ctx, volume);
      case 'ship':
        return playShipBell(ctx, volume);
      case 'brass':
        return playBrassBell(ctx, volume);
      case 'marimba':
        return playMarimbaChime(ctx, volume);
      case 'church':
        return playChurchBell(ctx, volume);
      case 'tubular':
        return playTubularChime(ctx, volume);
      case 'airport':
        return playAirportChime(ctx, volume);
      case 'celesta':
        return playCelestaChime(ctx, volume);
      default:
        return playWestminsterChime(ctx, volume);
    }
  } catch (err) {
    console.error('Error playing audio tone:', err);
    return 2.0;
  }
}

/**
 * Checks if a voice is a female announcer voice across different OS and browser TTS engines
 */
export function isFemaleVoice(voice: SpeechSynthesisVoice): boolean {
  const name = (voice.name || '').toLowerCase();
  
  // Explicit male indicators that override any false positives
  if (
    name.includes('male') ||
    name.includes('pria') ||
    name.includes('laki') ||
    name.includes('ardi') ||
    name.includes('andika') ||
    name.includes('guy') ||
    name.includes('david') ||
    name.includes('mark') ||
    name.includes('george') ||
    name.includes('richard') ||
    name.includes('james') ||
    name.includes('daniel') ||
    name.includes('tom') ||
    name.includes('alex') ||
    name.includes('fred') ||
    name.includes('oliver') ||
    name.includes('stefan') ||
    name.includes('diego') ||
    name.includes('jorge') ||
    name.includes('martin') ||
    name.includes('nathan') ||
    name.includes('thomas') ||
    name.includes('google uk english male')
  ) {
    return false;
  }

  const femaleKeywords = [
    'female', 'wanita', 'perempuan', 'gadis', 'damayanti', 'siti', 'zira', 'jenny', 'aria',
    'samantha', 'victoria', 'karen', 'siri', 'moira', 'fiona', 'tessa', 'alice', 'alva',
    'clara', 'veena', 'kyoko', 'yuna', 'ting-ting', 'sin-ji', 'mei-jia', 'helena', 'carmen',
    'laura', 'paulina', 'monica', 'luciana', 'sara', 'elsa', 'anna', 'joana', 'milena',
    'yelda', 'miren', 'marina', 'zoe', 'ava', 'allison', 'susan', 'serena', 'stephanie',
    'linda', 'katherine', 'katja', 'hedda', 'marlene', 'vicki', 'eva', 'carmit', 'lekha',
    'hazel', 'sonia', 'natasha', 'ayumi', 'haruka', 'yuri', 'sayaka', 'nanami', 'meimei',
    'hiu-gaai', 'hiu-man', 'wan-lung', 'zhi-yu', 'ya-ting', 'hanhan', 'zhiwei', 'yating',
    'google bahasa indonesia', 'google us english', 'google uk english female', 'microsoft gadis',
    'microsoft siti'
  ];

  return femaleKeywords.some((kw) => name.includes(kw));
}

/**
 * Checks if a voice is a male announcer voice
 */
export function isMaleVoice(voice: SpeechSynthesisVoice): boolean {
  const name = (voice.name || '').toLowerCase();
  const maleKeywords = [
    'male', 'pria', 'laki', 'ardi', 'andika', 'guy', 'david', 'mark', 'george', 'richard',
    'james', 'daniel', 'tom', 'alex', 'fred', 'oliver', 'stefan', 'diego', 'jorge', 'martin',
    'nathan', 'thomas', 'google uk english male'
  ];
  return maleKeywords.some((kw) => name.includes(kw));
}

/**
 * Returns voice gender tag ('female' | 'male' | 'neutral')
 */
export function getVoiceGenderTag(voice: SpeechSynthesisVoice): 'female' | 'male' | 'neutral' {
  if (isFemaleVoice(voice)) return 'female';
  if (isMaleVoice(voice)) return 'male';
  return 'neutral';
}

/**
 * Checks if a voice is a high-quality Neural/Natural professional announcer voice
 */
export function isHighQualityAnnouncerVoice(voice: SpeechSynthesisVoice): boolean {
  const name = (voice.name || '').toLowerCase();
  return (
    name.includes('natural') ||
    name.includes('online') ||
    name.includes('neural') ||
    name.includes('google') ||
    name.includes('premium') ||
    name.includes('enhanced') ||
    name.includes('siri') ||
    name.includes('wavenet') ||
    name.includes('gadis') ||
    name.includes('ardi') ||
    name.includes('damayanti') ||
    name.includes('andika') ||
    name.includes('jenny') ||
    name.includes('guy') ||
    name.includes('aria') ||
    name.includes('studio')
  );
}

/**
 * List available TTS voices in browser, sorted with best announcer voices first
 */
export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const voices = window.speechSynthesis.getVoices();
  return [...voices].sort((a, b) => {
    const aHq = isHighQualityAnnouncerVoice(a) ? 1 : 0;
    const bHq = isHighQualityAnnouncerVoice(b) ? 1 : 0;
    if (aHq !== bHq) return bHq - aHq;
    return a.name.localeCompare(b.name);
  });
}

/**
 * List available voices filtered by language ('id' | 'en') and optional gender
 */
export function getAvailableVoicesForLang(
  lang: 'id' | 'en',
  genderFilter?: VoiceGenderPreference
): SpeechSynthesisVoice[] {
  const all = getAvailableVoices();
  const langFiltered = all.filter((v) => {
    const vLang = (v.lang || '').toLowerCase();
    if (lang === 'id') {
      return vLang.includes('id') || vLang.includes('ind');
    } else {
      return vLang.includes('en') || (!vLang.includes('id') && !vLang.includes('ind'));
    }
  });

  if (!genderFilter || genderFilter === 'all') {
    return langFiltered;
  }

  if (genderFilter === 'female') {
    const females = langFiltered.filter((v) => isFemaleVoice(v));
    return females.length > 0 ? females : langFiltered;
  }

  if (genderFilter === 'male') {
    const males = langFiltered.filter((v) => isMaleVoice(v));
    return males.length > 0 ? males : langFiltered;
  }

  return langFiltered;
}

/**
 * Formats time in words for natural Indonesian & English speech (e.g., "pukul 06:00 WIB" / "6:00 AM")
 */
export function getTimeAnnouncementPhrase(
  date: Date = new Date(),
  langHint: 'id' | 'en' = 'id'
): string {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const padHours = String(hours).padStart(2, '0');
  const padMinutes = String(minutes).padStart(2, '0');

  if (langHint === 'id') {
    if (minutes === 0) {
      return `Saat ini waktu menunjukkan pukul ${padHours}:00 WIB.`;
    }
    return `Saat ini waktu menunjukkan pukul ${padHours}:${padMinutes} WIB.`;
  } else {
    const period = hours >= 12 ? 'PM' : 'AM';
    const h12 = hours % 12 === 0 ? 12 : hours % 12;
    if (minutes === 0) {
      return `The time now is ${h12} o'clock ${period}.`;
    }
    return `The time now is ${h12}:${padMinutes} ${period}.`;
  }
}

/**
 * Enhances text formatting for natural, articulate professional announcer speech
 */
export function formatAnnouncerSpeechText(text: string, langHint: 'id' | 'en' = 'id'): string {
  if (!text) return '';

  let formatted = text.trim();

  if (langHint === 'id') {
    // Standardize acronyms and natural pauses for professional announcer pacing
    formatted = formatted
      // Expand common abbreviations
      .replace(/\bWIB\b/gi, 'W I B')
      .replace(/\bWITA\b/gi, 'W I T A')
      .replace(/\bWIT\b/gi, 'W I T')
      .replace(/\bs\/d\b/gi, 'sampai dengan')
      .replace(/\bdll\b/gi, 'dan lain-lain')
      .replace(/\bdsb\b/gi, 'dan sebagainya')
      .replace(/\bdst\b/gi, 'dan seterusnya')
      .replace(/\bNo\.\s*(\d+)/gi, 'Nomor $1')
      .replace(/\bno\.\s*(\d+)/gi, 'Nomor $1')
      .replace(/\bBpk\.\s*/gi, 'Bapak ')
      .replace(/\bBpk\b/gi, 'Bapak')
      .replace(/\bIbu\.\s*/gi, 'Ibu ')
      .replace(/\bDr\.\s*/gi, 'Dokter ')
      .replace(/\bSMP\b/g, 'S M P')
      .replace(/\bSMA\b/g, 'S M A')
      .replace(/\bSMK\b/g, 'S M K')
      .replace(/\bSD\b/g, 'S D')
      .replace(/\bKe-(\d+)/gi, 'ke $1')
      .replace(/\bke-(\d+)/gi, 'ke $1')
      // Ensure smooth breath pauses after opening salutations
      .replace(/^(Mohon perhatian|Perhatian|Pemberitahuan|Panggilan)([,:\.\s]+)/i, '$1, ... ')
      .replace(/^(Attention please|Attention)([,:\.\s]+)/i, '$1, ... ');
  } else {
    // English phrasing pauses
    formatted = formatted
      .replace(/^(Attention please|Attention to all|Attention)([,:\.\s]+)/i, '$1, ... ')
      .replace(/\bNo\.\s*(\d+)/gi, 'Number $1')
      .replace(/\bMr\.\s*/gi, 'Mister ')
      .replace(/\bMrs\.\s*/gi, 'Misses ')
      .replace(/\bMs\.\s*/gi, 'Miss ')
      .replace(/\bi\.e\.\b/gi, 'that is')
      .replace(/\be\.g\.\b/gi, 'for example');
  }

  // Ensure sentence ends with period for natural breath finish if missing
  if (!/[.!?]$/.test(formatted)) {
    formatted += '.';
  }

  return formatted;
}

/**
 * Formats text cleanly for Gemini AI Announcer natural speech delivery
 */
export function formatAiAnnouncerSpeechText(text: string, langHint: 'id' | 'en' = 'id'): string {
  if (!text) return '';
  let formatted = text.trim();

  if (langHint === 'id') {
    formatted = formatted
      .replace(/\bWIB\b/gi, 'W-I-B')
      .replace(/\bWITA\b/gi, 'W-I-T-A')
      .replace(/\bWIT\b/gi, 'W-I-T')
      .replace(/\bs\/d\b/gi, 'sampai dengan')
      .replace(/\bdll\b/gi, 'dan lain-lain')
      .replace(/\bdsb\b/gi, 'dan sebagainya')
      .replace(/\bdst\b/gi, 'dan seterusnya')
      .replace(/\bNo\.\s*(\d+)/gi, 'Nomor $1')
      .replace(/\bno\.\s*(\d+)/gi, 'Nomor $1')
      .replace(/\bBpk\.\s*/gi, 'Bapak ')
      .replace(/\bBpk\b/gi, 'Bapak')
      .replace(/\bIbu\.\s*/gi, 'Ibu ')
      .replace(/\bDr\.\s*/gi, 'Dokter ')
      .replace(/\bSMA\b/g, 'S-M-A')
      .replace(/\bSMK\b/g, 'S-M-K')
      .replace(/\bSMP\b/g, 'S-M-P')
      .replace(/\bKe-(\d+)/gi, 'ke $1')
      .replace(/\bke-(\d+)/gi, 'ke $1');
  } else {
    formatted = formatted
      .replace(/\bNo\.\s*(\d+)/gi, 'Number $1')
      .replace(/\bMr\.\s*/gi, 'Mister ')
      .replace(/\bMrs\.\s*/gi, 'Misses ')
      .replace(/\bMs\.\s*/gi, 'Miss ');
  }

  if (!/[.!?]$/.test(formatted)) {
    formatted += '.';
  }
  return formatted;
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

/**
 * Plays WAV Blob through Web Audio API PA Terminal Acoustic Processor
 * (warm EQ + subtle airport/hall reverb + dynamics compressor)
 */
function playWavBlobWithPaProcessor(
  blob: Blob,
  options: {
    speed: number;
    volume: number;
    paAcousticEffect: boolean;
    paReverbWet: number;
  }
): Promise<void> {
  return new Promise((resolve) => {
    stopCurrentSpeech();

    const blobUrl = URL.createObjectURL(blob);
    const audio = new Audio(blobUrl);
    activeHtmlAudio = audio;

    // Preserve natural pitch when speed is adjusted
    (audio as HTMLAudioElement & { preservesPitch?: boolean; mozPreservesPitch?: boolean; webkitPreservesPitch?: boolean }).preservesPitch = true;
    (audio as HTMLAudioElement & { webkitPreservesPitch?: boolean }).webkitPreservesPitch = true;
    (audio as HTMLAudioElement & { mozPreservesPitch?: boolean }).mozPreservesPitch = true;
    audio.playbackRate = Math.min(1.5, Math.max(0.6, options.speed));

    let sourceNode: MediaElementAudioSourceNode | null = null;
    let resolved = false;

    const cleanup = () => {
      if (resolved) return;
      resolved = true;
      try {
        if (sourceNode) sourceNode.disconnect();
      } catch {
        // ignore
      }
      URL.revokeObjectURL(blobUrl);
      if (activeHtmlAudio === audio) {
        activeHtmlAudio = null;
      }
      if (activeHtmlAudioCleanup === cleanup) {
        activeHtmlAudioCleanup = null;
      }
      resolve();
    };

    activeHtmlAudioCleanup = cleanup;

    try {
      const ctx = getAudioContext();
      sourceNode = ctx.createMediaElementSource(audio);

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(110, ctx.currentTime);

      const warmth = ctx.createBiquadFilter();
      warmth.type = 'peaking';
      warmth.frequency.setValueAtTime(260, ctx.currentTime);
      warmth.Q.setValueAtTime(0.8, ctx.currentTime);
      warmth.gain.setValueAtTime(1.8, ctx.currentTime);

      const presence = ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.setValueAtTime(2800, ctx.currentTime);
      presence.Q.setValueAtTime(1.1, ctx.currentTime);
      presence.gain.setValueAtTime(options.paAcousticEffect ? 3.2 : 1.2, ctx.currentTime);

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-18, ctx.currentTime);
      compressor.knee.setValueAtTime(12, ctx.currentTime);
      compressor.ratio.setValueAtTime(3.0, ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, ctx.currentTime);
      compressor.release.setValueAtTime(0.15, ctx.currentTime);

      const dryGain = ctx.createGain();
      dryGain.gain.setValueAtTime(1.0, ctx.currentTime);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(Math.min(1.5, Math.max(0, options.volume * 1.15)), ctx.currentTime);

      sourceNode.connect(highpass);
      highpass.connect(warmth);
      warmth.connect(presence);
      presence.connect(compressor);
      compressor.connect(dryGain);
      dryGain.connect(masterGain);

      if (options.paAcousticEffect && options.paReverbWet > 0.01) {
        const convolver = ctx.createConvolver();
        convolver.buffer = getTerminalReverbBuffer(ctx);
        const wetGain = ctx.createGain();
        wetGain.gain.setValueAtTime(Math.min(0.45, Math.max(0, options.paReverbWet)), ctx.currentTime);
        compressor.connect(convolver);
        convolver.connect(wetGain);
        wetGain.connect(masterGain);
      }

      masterGain.connect(ctx.destination);
      audio.volume = 1.0;
    } catch (err) {
      console.warn('Web Audio PA processor fallback to standard playback:', err);
      audio.volume = Math.min(1.0, Math.max(0, options.volume));
    }

    audio.onended = cleanup;
    audio.onerror = cleanup;

    audio.play().catch((err) => {
      console.warn('Audio playback failed:', err);
      cleanup();
    });
  });
}

const inFlightTtsRequests = new Map<string, Promise<Blob>>();
const IDB_NAME = 'sman1-ai-tts-db';
const IDB_STORE = 'audio_clips';

function openTtsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readClientIdbCache(key: string): Promise<Blob | null> {
  try {
    const db = await openTtsDb();
    if (!db) return null;
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeClientIdbCache(key: string, blob: Blob): Promise<void> {
  try {
    const db = await openTtsDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore storage errors
  }
}

async function fetchAiWavBlob(
  text: string,
  options: {
    langHint: 'id' | 'en';
    announcerStyle: AnnouncerStyle;
    genderPreference: VoiceGenderPreference;
    aiVoicePreset?: AiVoicePreset;
  }
): Promise<Blob> {
  const formattedText = formatAiAnnouncerSpeechText(text, options.langHint);
  const resolvedVoice: AiVoicePreset =
    options.aiVoicePreset ||
    (options.genderPreference === 'male' ? 'Charon' : 'Zephyr');

  const cacheKey = `v1|${resolvedVoice}|${options.langHint}|${options.announcerStyle}|${options.genderPreference}|${formattedText}`;
  const cachedBlob = aiAudioBlobCache.get(cacheKey);
  if (cachedBlob) return cachedBlob;

  const existingInFlight = inFlightTtsRequests.get(cacheKey);
  if (existingInFlight) return existingInFlight;

  const requestPromise = (async () => {
    const idbBlob = await readClientIdbCache(cacheKey);
    if (idbBlob) {
      aiAudioBlobCache.set(cacheKey, idbBlob);
      return idbBlob;
    }

    let response: Response;
    try {
      response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: formattedText,
          lang: options.langHint,
          voiceName: resolvedVoice,
          announcerStyle: options.announcerStyle,
          gender: options.genderPreference,
        }),
      });
    } catch {
      throw new Error('Tidak dapat menjangkau server AI Announcer (periksa koneksi atau pastikan server aktif).');
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.audioBase64) {
      if (response.status === 404) {
        throw new Error('Endpoint /api/tts tidak ditemukan (404). Pastikan aplikasi dijalankan melalui server penuh (npm run dev / node server.ts).');
      }
      throw new Error(data?.error || `Gagal menghubungi server AI Announcer (${response.status}).`);
    }

    const wavBlob = base64ToBlob(data.audioBase64, data.mimeType || 'audio/wav');
    if (aiAudioBlobCache.size >= MAX_CLIENT_AUDIO_CACHE) {
      const oldestKey = aiAudioBlobCache.keys().next().value;
      if (oldestKey) aiAudioBlobCache.delete(oldestKey);
    }
    aiAudioBlobCache.set(cacheKey, wavBlob);
    void writeClientIdbCache(cacheKey, wavBlob);
    return wavBlob;
  })().finally(() => {
    inFlightTtsRequests.delete(cacheKey);
  });

  inFlightTtsRequests.set(cacheKey, requestPromise);
  return requestPromise;
}

/**
 * Generates and plays AI Announcer audio via /api/tts (Gemini 3.8 TTS)
 */
async function speakWithAiAnnouncer(
  text: string,
  options: {
    langHint: 'id' | 'en';
    speed: number;
    volume: number;
    announcerStyle: AnnouncerStyle;
    genderPreference: VoiceGenderPreference;
    aiVoicePreset?: AiVoicePreset;
    paAcousticEffect?: boolean;
    paReverbWet?: number;
  }
): Promise<void> {
  const wavBlob = await fetchAiWavBlob(text, {
    langHint: options.langHint,
    announcerStyle: options.announcerStyle,
    genderPreference: options.genderPreference,
    aiVoicePreset: options.aiVoicePreset,
  });

  await playWavBlobWithPaProcessor(wavBlob, {
    speed: options.speed,
    volume: options.volume,
    paAcousticEffect: options.paAcousticEffect !== false,
    paReverbWet: typeof options.paReverbWet === 'number' ? options.paReverbWet : 0.22,
  });
}

/**
 * Speaks voice announcement text using browser Web Speech API
 */
function speakWithBrowserTts(
  text: string,
  options: {
    voiceName?: string;
    speed?: number;
    pitch?: number;
    volume?: number;
    langHint?: 'id' | 'en';
    announcerStyle?: AnnouncerStyle;
    genderPreference?: VoiceGenderPreference;
  }
): Promise<void> {
  return new Promise((resolve) => {
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }

    stopCurrentSpeech();

    const langHint = options.langHint || 'id';
    const optimizedText = formatAnnouncerSpeechText(text, langHint);
    const utterance = new SpeechSynthesisUtterance(optimizedText);

    const styleConfig = options.announcerStyle && options.announcerStyle !== 'custom'
      ? ANNOUNCER_STYLE_CONFIG[options.announcerStyle]
      : null;

    utterance.rate = options.speed ?? (styleConfig ? styleConfig.speed : (langHint === 'en' ? 0.90 : 0.92));

    const basePitch = options.pitch ?? (styleConfig ? styleConfig.pitch : 1.0);
    const isFemaleRequested = options.genderPreference === 'female';
    utterance.pitch = isFemaleRequested && basePitch === 1.0 ? 1.05 : basePitch;
    utterance.volume = options.volume ?? 1.0;

    const voices = window.speechSynthesis.getVoices();
    const isEn = langHint === 'en';

    let matchedVoice: SpeechSynthesisVoice | undefined;

    if (options.voiceName) {
      matchedVoice = voices.find((v) => v.name === options.voiceName);
    }

    if (!matchedVoice && isFemaleRequested) {
      if (isEn) {
        matchedVoice = voices.find(
          (v) => (v.lang.toLowerCase().includes('en-us') || v.lang.toLowerCase().includes('en-gb') || v.lang.toLowerCase().includes('en')) &&
                 isFemaleVoice(v) && isHighQualityAnnouncerVoice(v)
        ) || voices.find(
          (v) => (v.lang.toLowerCase().includes('en-us') || v.lang.toLowerCase().includes('en-gb') || v.lang.toLowerCase().includes('en')) &&
                 isFemaleVoice(v)
        );
      } else {
        matchedVoice = voices.find(
          (v) => (v.lang.toLowerCase().includes('id') || v.lang.toLowerCase().includes('ind')) &&
                 isFemaleVoice(v) && isHighQualityAnnouncerVoice(v)
        ) || voices.find(
          (v) => (v.lang.toLowerCase().includes('id') || v.lang.toLowerCase().includes('ind')) &&
                 isFemaleVoice(v)
        );
      }
    }

    if (!matchedVoice) {
      if (isEn) {
        matchedVoice = voices.find(
          (v) => (v.lang.toLowerCase().includes('en-us') || v.lang.toLowerCase().includes('en-gb') || v.lang.toLowerCase().includes('en')) && isHighQualityAnnouncerVoice(v)
        ) || voices.find((v) => v.lang.toLowerCase().includes('en-us') || v.lang.toLowerCase().includes('en-gb') || v.lang.toLowerCase().includes('en'));
      } else {
        matchedVoice = voices.find(
          (v) => (v.lang.toLowerCase().includes('id') || v.lang.toLowerCase().includes('ind')) && isHighQualityAnnouncerVoice(v)
        ) || voices.find((v) => v.lang.toLowerCase().includes('id') || v.lang.toLowerCase().includes('ind'));
      }
    }

    if (!matchedVoice) {
      matchedVoice = voices.find((v) => v.lang.toLowerCase().includes('id')) || voices.find((v) => v.lang.toLowerCase().includes('en'));
    }

    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onend = () => resolve();
    utterance.onerror = (e) => {
      console.warn('Speech synthesis error:', e);
      resolve();
    };

    window.speechSynthesis.speak(utterance);
  });
}

/**
 * Speaks voice announcement text using AI Announcer (Gemini TTS + PA Acoustic Processor)
 * or Browser Web Speech API depending on settings.
 */
export async function speakAnnouncement(
  text: string,
  options: {
    voiceEngine?: VoiceEngineType;
    aiVoicePreset?: AiVoicePreset;
    paAcousticEffect?: boolean;
    paReverbWet?: number;
    voiceName?: string;
    speed?: number;
    pitch?: number;
    volume?: number;
    langHint?: 'id' | 'en';
    announcerStyle?: AnnouncerStyle;
    genderPreference?: VoiceGenderPreference;
    allowBrowserFallback?: boolean;
    onError?: (message: string) => void;
    onEnd?: () => void;
  } = {}
): Promise<void> {
  if (!text) {
    if (options.onEnd) options.onEnd();
    return;
  }

  const engine: VoiceEngineType = options.voiceEngine || 'ai-announcer';
  const langHint = options.langHint || 'id';
  const style = options.announcerStyle && options.announcerStyle !== 'custom' ? options.announcerStyle : 'airport';
  const genderPref = options.genderPreference || 'female';
  const speed = options.speed ?? (langHint === 'en' ? 0.92 : 0.96);
  const volume = options.volume ?? 0.85;

  if (engine === 'ai-announcer') {
    try {
      await speakWithAiAnnouncer(text, {
        langHint,
        speed,
        volume,
        announcerStyle: style,
        genderPreference: genderPref,
        aiVoicePreset: options.aiVoicePreset,
        paAcousticEffect: options.paAcousticEffect,
        paReverbWet: options.paReverbWet,
      });
      if (options.onEnd) options.onEnd();
      return;
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Gagal memutar suara AI Announcer.';
      console.warn('AI Announcer error:', errMsg);
      if (options.onError) options.onError(errMsg);

      if (!options.allowBrowserFallback) {
        if (options.onEnd) options.onEnd();
        return;
      }
      // Graceful fallback only when allowBrowserFallback is explicitly true (e.g. automatic scheduled bells)
    }
  }

  await speakWithBrowserTts(text, {
    voiceName: options.voiceName,
    speed: options.speed,
    pitch: options.pitch,
    volume: options.volume,
    langHint: options.langHint,
    announcerStyle: options.announcerStyle,
    genderPreference: options.genderPreference,
  });

  if (options.onEnd) options.onEnd();
}

/**
 * Full combined bell sequence: Tone chime first, optional Announcer Paging Chime,
 * then professional voice announcement based on language mode (Supports ID, EN, or Bilingual)
 */
export async function playFullBellSequence(
  tone: SoundTone,
  announcementText: string,
  settings: {
    volume: number;
    voiceEngine?: VoiceEngineType;
    aiVoicePreset?: AiVoicePreset;
    paAcousticEffect?: boolean;
    paReverbWet?: number;
    voiceSpeed?: number;
    voiceSpeedId?: number;
    voiceSpeedEn?: number;
    voicePitch: number;
    selectedVoiceName?: string;
    selectedVoiceNameId?: string;
    selectedVoiceNameEn?: string;
    voiceGender?: VoiceGenderPreference;
    repeatChimeCount?: number;
    languageMode?: LanguageMode;
    announcerStyle?: AnnouncerStyle;
    enablePagingChime?: boolean;
    includeTimeToAnnouncement?: boolean;
    timeAnnouncementDelaySeconds?: number;
    allowBrowserFallback?: boolean;
    onError?: (message: string) => void;
  },
  announcementTextEn?: string,
  itemLanguageMode?: LanguageMode,
  itemRepeatChimeCount?: number,
  specificTime?: string
): Promise<void> {
  const repeats = Math.max(1, Number(itemRepeatChimeCount ?? settings.repeatChimeCount) || 1);
  const mode = itemLanguageMode || settings.languageMode || 'bilingual';
  const shouldPlayPaging = settings.enablePagingChime !== false;
  const pauseDelayMs = Math.max(200, Math.round(((settings.timeAnnouncementDelaySeconds ?? 0.6) * 1000)));
  const activeStyle: AnnouncerStyle = settings.announcerStyle || 'airport';
  const voiceEngine: VoiceEngineType = settings.voiceEngine || 'ai-announcer';

  const speedId = settings.voiceSpeedId ?? settings.voiceSpeed ?? 0.96;
  const speedEn = settings.voiceSpeedEn ?? settings.voiceSpeed ?? 0.92;
  const voiceIdName = settings.selectedVoiceNameId || settings.selectedVoiceName || '';
  const voiceEnName = settings.selectedVoiceNameEn || settings.selectedVoiceName || '';
  const genderPref = settings.voiceGender || 'female';

  const rawTextId = announcementText ? announcementText.trim() : '';
  const rawTextEn = announcementTextEn ? announcementTextEn.trim() : '';

  let timePhraseId = '';
  let timePhraseEn = '';

  if (settings.includeTimeToAnnouncement) {
    let now = new Date();
    if (specificTime && /^\d{1,2}:\d{2}$/.test(specificTime)) {
      const [h, m] = specificTime.split(':').map(Number);
      now = new Date();
      now.setHours(h, m, 0, 0);
    }
    timePhraseId = getTimeAnnouncementPhrase(now, 'id');
    timePhraseEn = getTimeAnnouncementPhrase(now, 'en');
  }

  const hasIdContent = Boolean(rawTextId || timePhraseId);
  const hasEnContent = Boolean(rawTextEn || timePhraseEn);

  // When using AI Announcer with short pause (<= 1.0s), combine time + announcement into one natural clip to save 50% API quota & avoid mid-speech delay
  const combineTimeAndText = voiceEngine === 'ai-announcer' && pauseDelayMs <= 1000;
  const combinedIdText = combineTimeAndText && timePhraseId && rawTextId ? `${timePhraseId} ... ${rawTextId}` : '';
  const mainEn = rawTextEn || (mode === 'en' ? rawTextId : '');
  const combinedEnText = combineTimeAndText && timePhraseEn && mainEn ? `${timePhraseEn} ... ${mainEn}` : '';

  // Prefetch AI TTS clips in parallel WHILE the bell chime rings so speech starts immediately
  if (voiceEngine === 'ai-announcer') {
    const prefetchStyle: AnnouncerStyle = activeStyle === 'custom' ? 'airport' : activeStyle;
    const toPrefetch: Array<{ text: string; lang: 'id' | 'en' }> = [];
    if (mode !== 'en') {
      if (combinedIdText) {
        toPrefetch.push({ text: combinedIdText, lang: 'id' });
      } else {
        if (timePhraseId) toPrefetch.push({ text: timePhraseId, lang: 'id' });
        if (rawTextId) toPrefetch.push({ text: rawTextId, lang: 'id' });
      }
    }
    if (mode !== 'id') {
      if (combinedEnText) {
        toPrefetch.push({ text: combinedEnText, lang: 'en' });
      } else {
        if (timePhraseEn) toPrefetch.push({ text: timePhraseEn, lang: 'en' });
        if (mainEn) toPrefetch.push({ text: mainEn, lang: 'en' });
      }
    }
    for (const item of toPrefetch) {
      void fetchAiWavBlob(item.text, {
        langHint: item.lang,
        announcerStyle: prefetchStyle,
        genderPreference: genderPref,
        aiVoicePreset: settings.aiVoicePreset,
      }).catch(() => {
        // Error will be handled properly when speakAnnouncement runs
      });
    }
  }

  // 1. Primary Bell Chime Sequence (Ring 'repeats' times) with crisp transition into voice
  for (let r = 0; r < repeats; r++) {
    const chimeDurationSec = triggerTone(tone, settings.volume);
    const interGapMs = r < repeats - 1 ? 250 : 120;
    await new Promise((res) => setTimeout(res, (chimeDurationSec * 1000) + interGapMs));
  }

  const commonVoiceOpts = {
    voiceEngine,
    aiVoicePreset: settings.aiVoicePreset,
    paAcousticEffect: settings.paAcousticEffect,
    paReverbWet: settings.paReverbWet,
    pitch: settings.voicePitch,
    volume: settings.volume,
    announcerStyle: activeStyle,
    genderPreference: genderPref,
    allowBrowserFallback: settings.allowBrowserFallback ?? true,
    onError: settings.onError,
  };

  // Helper to speak Indonesian sequence (Time -> Configured Short Pause -> Notification)
  const speakIndonesianPart = async () => {
    if (combinedIdText) {
      await speakAnnouncement(combinedIdText, {
        ...commonVoiceOpts,
        voiceName: voiceIdName,
        speed: speedId,
        langHint: 'id',
      });
      return;
    }

    if (timePhraseId) {
      await speakAnnouncement(timePhraseId, {
        ...commonVoiceOpts,
        voiceName: voiceIdName,
        speed: speedId,
        langHint: 'id',
      });

      if (rawTextId) {
        await new Promise((res) => setTimeout(res, pauseDelayMs));
      }
    }

    if (rawTextId) {
      await speakAnnouncement(rawTextId, {
        ...commonVoiceOpts,
        voiceName: voiceIdName,
        speed: speedId,
        langHint: 'id',
      });
    }
  };

  // Helper to speak English sequence (Time -> Configured Short Pause -> Notification)
  const speakEnglishPart = async () => {
    if (combinedEnText) {
      await speakAnnouncement(combinedEnText, {
        ...commonVoiceOpts,
        voiceName: voiceEnName,
        speed: speedEn,
        langHint: 'en',
      });
      return;
    }

    if (timePhraseEn) {
      await speakAnnouncement(timePhraseEn, {
        ...commonVoiceOpts,
        voiceName: voiceEnName,
        speed: speedEn,
        langHint: 'en',
      });

      if (mainEn) {
        await new Promise((res) => setTimeout(res, pauseDelayMs));
      }
    }

    if (mainEn) {
      await speakAnnouncement(mainEn, {
        ...commonVoiceOpts,
        voiceName: voiceEnName,
        speed: speedEn,
        langHint: 'en',
      });
    }
  };

  // 2. Process Speech Announcement immediately after the bell chime
  if (mode === 'id') {
    if (hasIdContent) {
      await speakIndonesianPart();
    }
  } else if (mode === 'en') {
    if (hasEnContent) {
      await speakEnglishPart();
    }
  } else {
    if (hasIdContent) {
      await speakIndonesianPart();
    }

    if (hasEnContent) {
      await new Promise((res) => setTimeout(res, 300));
      if (shouldPlayPaging) {
        const preEnChimeDur = triggerPagingChime(settings.volume, activeStyle);
        await new Promise((res) => setTimeout(res, (preEnChimeDur * 1000) + 100));
      }

      await speakEnglishPart();
    }
  }
}
