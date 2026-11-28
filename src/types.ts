export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0=Minggu, 1=Senin, ..., 6=Sabtu

export type BellType = 'masuk' | 'istirahat' | 'pulang' | 'upacara' | 'kegiatan' | 'ujian' | 'darurat';

export type SoundTone = 
  | 'westminster'
  | 'classic'
  | 'japanese'
  | 'gamelan'
  | 'digital'
  | 'ship'
  | 'brass'
  | 'marimba'
  | 'church'
  | 'tubular'
  | 'airport'
  | 'celesta';

export type LanguageMode = 'id' | 'en' | 'bilingual';

export type AnnouncerStyle = 'formal' | 'airport' | 'radio' | 'gentle' | 'custom';

export type VoiceGenderPreference = 'female' | 'male' | 'all';

export type VoiceEngineType = 'ai-announcer' | 'browser-tts';

export type AiVoicePreset = 'Zephyr' | 'Kore' | 'Puck' | 'Charon' | 'Fenrir';

export interface BellScheduleItem {
  id: string;
  time: string; // HH:mm format (e.g. "07:00")
  title: string; // e.g. "Jam Pelajaran ke-1"
  type: BellType;
  tone: SoundTone;
  announcementText: string; // Teks pengumuman Bahasa Indonesia
  announcementTextEn?: string; // Teks pengumuman Bahasa Inggris (Optional)
  languageMode?: LanguageMode; // Optional item-specific language override
  repeatChimeCount?: number; // Optional item-specific chime repeat count (1 to 3)
  days: DayOfWeek[]; // [1,2,3,4,5,6] for Mon-Sat
  isEnabled: boolean;
}

export interface SchedulePreset {
  id: string;
  name: string;
  description: string;
  items: BellScheduleItem[];
}

export interface BellLog {
  id: string;
  timestamp: string; // ISO string
  timeString: string; // "07:00:00"
  title: string;
  tone: SoundTone;
  announcementText: string;
  triggeredBy: 'auto' | 'manual';
  type: BellType;
}

export interface AppSettings {
  schoolName: string;
  schoolSubtitle: string;
  activePresetId: string;
  isAutoPlayEnabled: boolean;
  volume: number; // 0.0 to 1.0
  voiceEngine?: VoiceEngineType; // 'ai-announcer' (Gemini TTS like video) | 'browser-tts'
  aiVoicePreset?: AiVoicePreset; // 'Zephyr' | 'Kore' | 'Puck' | 'Charon' | 'Fenrir'
  paAcousticEffect?: boolean; // Terminal/Hall PA speaker warmth + subtle reverb
  paReverbWet?: number; // 0.0 to 0.45 subtle hall resonance
  voiceSpeed: number; // legacy fallback (0.5 to 1.5)
  voiceSpeedId?: number; // 0.5 to 1.5 (Kecepatan Suara Bahasa Indonesia)
  voiceSpeedEn?: number; // 0.5 to 1.5 (Kecepatan Suara Bahasa Asing / Inggris)
  voicePitch: number; // 0.5 to 1.5
  selectedVoiceName: string; // TTS voice name fallback
  selectedVoiceNameId?: string; // TTS voice name for Indonesian
  selectedVoiceNameEn?: string; // TTS voice name for English/Foreign
  voiceGender?: VoiceGenderPreference; // 'female' | 'male' | 'all'
  runningText: string;
  wakeLockEnabled: boolean;
  repeatChimeCount: number; // 1 to 3 times
  languageMode: LanguageMode; // 'id' | 'en' | 'bilingual'
  announcerStyle?: AnnouncerStyle; // 'formal' | 'airport' | 'radio' | 'gentle' | 'custom'
  enablePagingChime?: boolean; // Paging chime before announcer speaks
  includeTimeToAnnouncement?: boolean; // Announce time (e.g. "Saat ini waktu menunjukkan pukul 06:00 WIB")
  timeAnnouncementDelaySeconds?: number; // Pause/delay in seconds after announcing time before starting main announcement (e.g. 1.0 - 5.0s, default 2.0s)
}
