import React, { useEffect, useState } from 'react';
import {
  Settings,
  X,
  Volume2,
  Mic,
  Play,
  Sliders,
  School,
  Sparkles,
  Globe,
  Radio,
  BellRing,
  Clock,
  Heart,
  Plane,
  AlertCircle,
  Square
} from 'lucide-react';
import { AppSettings, SoundTone, LanguageMode, AnnouncerStyle, VoiceGenderPreference, VoiceEngineType, AiVoicePreset } from '../types';
import {
  triggerTone,
  triggerPagingChime,
  speakAnnouncement,
  stopCurrentSpeech,
  getAvailableVoices,
  getAvailableVoicesForLang,
  isFemaleVoice,
  isMaleVoice,
  isHighQualityAnnouncerVoice,
  playFullBellSequence,
  ANNOUNCER_STYLE_CONFIG,
  AI_VOICE_PRESETS,
} from '../utils/audioSynthesizer';

interface AudioSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  theme: 'dark' | 'light';
}

export const AudioSettingsModal: React.FC<AudioSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  theme,
}) => {
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [testingTone, setTestingTone] = useState<SoundTone | null>(null);
  const [isTestingPaging, setIsTestingPaging] = useState<boolean>(false);
  const [isTestingFullSpeech, setIsTestingFullSpeech] = useState<boolean>(false);
  const [isTestingIdSpeech, setIsTestingIdSpeech] = useState<boolean>(false);
  const [isTestingEnSpeech, setIsTestingEnSpeech] = useState<boolean>(false);
  const [isTestingVideoStyle, setIsTestingVideoStyle] = useState<boolean>(false);
  const [ttsError, setTtsError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const voices = getAvailableVoices();
      setAvailableVoices(voices);
      setTtsError(null);

      // Listen for voice list updates in browser
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = () => {
          setAvailableVoices(getAvailableVoices());
        };
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const currentVoiceEngine: VoiceEngineType = settings.voiceEngine || 'ai-announcer';
  const currentAiPreset: AiVoicePreset = settings.aiVoicePreset || 'Zephyr';
  const currentPaEffect = settings.paAcousticEffect ?? true;
  const currentPaReverbWet = typeof settings.paReverbWet === 'number' ? settings.paReverbWet : 0.22;
  const currentGenderPref: VoiceGenderPreference = settings.voiceGender || 'female';
  const speedId = settings.voiceSpeedId ?? settings.voiceSpeed ?? 0.96;
  const speedEn = settings.voiceSpeedEn ?? settings.voiceSpeed ?? 0.92;
  const currentStyle = settings.announcerStyle || 'airport';

  const handleTestTone = async (tone: SoundTone) => {
    setTestingTone(tone);
    const durSec = triggerTone(tone, settings.volume);
    await new Promise((res) => setTimeout(res, durSec * 1000 + 200));
    setTestingTone(null);
  };

  const handleTestPagingChime = async () => {
    setIsTestingPaging(true);
    const dur = triggerPagingChime(settings.volume, currentStyle);
    await new Promise((res) => setTimeout(res, dur * 1000 + 200));
    setIsTestingPaging(false);
  };

  const handleSelectAnnouncerStyle = (styleKey: AnnouncerStyle) => {
    const config = ANNOUNCER_STYLE_CONFIG[styleKey];
    if (styleKey === 'custom') {
      onUpdateSettings({ announcerStyle: 'custom' });
    } else {
      onUpdateSettings({
        announcerStyle: styleKey,
        voiceSpeedId: config.speed,
        voiceSpeedEn: Math.max(0.8, Number((config.speed - 0.04).toFixed(2))),
        voicePitch: config.pitch,
      });
    }
  };

  const handleTestVideoAirportStyle = async () => {
    setIsTestingVideoStyle(true);
    setTtsError(null);
    try {
      const pDur = triggerPagingChime(settings.volume, 'airport');
      await new Promise((res) => setTimeout(res, pDur * 1000 + 180));
      await speakAnnouncement(
        'Perhatian! Perhatian! Kepada seluruh siswa-siswi S-M-A Negeri 1 Majalaya Kabupaten Karawang, jam pelajaran pertama akan segera dimulai. Dipersilahkan memasuki ruang kelas masing-masing dengan tertib. Terima kasih.',
        {
          voiceEngine: currentVoiceEngine,
          aiVoicePreset: currentAiPreset === 'Charon' || currentAiPreset === 'Fenrir' || currentAiPreset === 'Puck' ? currentAiPreset : 'Zephyr',
          paAcousticEffect: currentPaEffect,
          paReverbWet: currentPaReverbWet,
          voiceName: settings.selectedVoiceNameId || settings.selectedVoiceName,
          speed: speedId,
          pitch: settings.voicePitch,
          volume: settings.volume,
          langHint: 'id',
          announcerStyle: 'airport',
          genderPreference: currentGenderPref,
          allowBrowserFallback: false,
          onError: (msg) => setTtsError(msg),
        }
      );
    } finally {
      setIsTestingVideoStyle(false);
    }
  };

  const handleTestIdSpeech = async () => {
    setIsTestingIdSpeech(true);
    setTtsError(null);
    try {
      await speakAnnouncement(
        'Perhatian seluruh siswa. Jam pelajaran pertama dimulai, silakan masuk ke kelas masing-masing.',
        {
          voiceEngine: currentVoiceEngine,
          aiVoicePreset: currentAiPreset,
          paAcousticEffect: currentPaEffect,
          paReverbWet: currentPaReverbWet,
          voiceName: settings.selectedVoiceNameId || settings.selectedVoiceName,
          speed: speedId,
          pitch: settings.voicePitch,
          volume: settings.volume,
          langHint: 'id',
          announcerStyle: currentStyle,
          genderPreference: currentGenderPref,
          allowBrowserFallback: false,
          onError: (msg) => setTtsError(msg),
        }
      );
    } finally {
      setIsTestingIdSpeech(false);
    }
  };

  const handleTestEnSpeech = async () => {
    setIsTestingEnSpeech(true);
    setTtsError(null);
    try {
      await speakAnnouncement(
        'Attention please. The first lesson is about to begin. Please be seated in your classroom.',
        {
          voiceEngine: currentVoiceEngine,
          aiVoicePreset: currentAiPreset,
          paAcousticEffect: currentPaEffect,
          paReverbWet: currentPaReverbWet,
          voiceName: settings.selectedVoiceNameEn || settings.selectedVoiceName,
          speed: speedEn,
          pitch: settings.voicePitch,
          volume: settings.volume,
          langHint: 'en',
          announcerStyle: currentStyle,
          genderPreference: currentGenderPref,
          allowBrowserFallback: false,
          onError: (msg) => setTtsError(msg),
        }
      );
    } finally {
      setIsTestingEnSpeech(false);
    }
  };

  const handleTestVoiceSpeech = async () => {
    setIsTestingFullSpeech(true);
    setTtsError(null);
    try {
      await playFullBellSequence(
        'airport',
        'Perhatian seluruh peserta didik. Jam pelajaran pertama akan segera dimulai. Terima kasih.',
        {
          volume: settings.volume,
          voiceEngine: currentVoiceEngine,
          aiVoicePreset: currentAiPreset,
          paAcousticEffect: currentPaEffect,
          paReverbWet: currentPaReverbWet,
          voiceSpeedId: speedId,
          voiceSpeedEn: speedEn,
          voicePitch: settings.voicePitch,
          selectedVoiceNameId: settings.selectedVoiceNameId,
          selectedVoiceNameEn: settings.selectedVoiceNameEn,
          selectedVoiceName: settings.selectedVoiceName,
          voiceGender: currentGenderPref,
          repeatChimeCount: settings.repeatChimeCount,
          languageMode: settings.languageMode,
          announcerStyle: currentStyle,
          enablePagingChime: settings.enablePagingChime,
          includeTimeToAnnouncement: settings.includeTimeToAnnouncement,
          timeAnnouncementDelaySeconds: settings.timeAnnouncementDelaySeconds,
          allowBrowserFallback: false,
          onError: (msg) => setTtsError(msg),
        },
        'Attention please. The first lesson is about to begin. Please be seated in your classroom. Thank you.',
        undefined,
        undefined,
        '07:00'
      );
    } finally {
      setIsTestingFullSpeech(false);
    }
  };

  const idVoices = getAvailableVoicesForLang('id', currentGenderPref);
  const enVoices = getAvailableVoicesForLang('en', currentGenderPref);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 rounded-2xl border shadow-2xl transition-all ${
        theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800'
      }`}>
        <div className="flex justify-between items-center mb-5 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-indigo-500" />
            <h2 className="text-lg font-bold">Pengaturan Sistem & Suara Announcer</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-6">
          {/* School Details */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-400 flex items-center gap-1.5">
                <School className="w-4 h-4" />
                <span>Identitas Sekolah</span>
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                Resmi SMAN 1 Majalaya Kab. Karawang
              </span>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">Nama Sekolah</label>
              <input
                type="text"
                value={settings.schoolName || 'SMA Negeri 1 Majalaya Kabupaten Karawang'}
                onChange={(e) => onUpdateSettings({ schoolName: e.target.value })}
                placeholder="SMA Negeri 1 Majalaya Kabupaten Karawang"
                className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-sm font-semibold outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">Sub-Judul / Slogan</label>
              <input
                type="text"
                value={settings.schoolSubtitle || 'Sistem Bel Sekolah Otomatis & Pengumuman Suara Announcer'}
                onChange={(e) => onUpdateSettings({ schoolSubtitle: e.target.value })}
                placeholder="Sistem Bel Sekolah Otomatis & Pengumuman Suara Announcer"
                className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Master Volume & Chime Settings */}
          <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-400 flex items-center gap-1.5">
              <Volume2 className="w-4 h-4" />
              <span>Pengaturan Output Suara (Speaker)</span>
            </h3>

            {/* Volume Slider */}
            <div>
              <div className="flex justify-between items-center text-xs font-semibold mb-1">
                <span className="text-slate-500 dark:text-slate-400">Volume Master Speaker:</span>
                <span className="font-mono text-indigo-500 dark:text-indigo-400 font-bold">{Math.round(settings.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={settings.volume}
                onChange={(e) => onUpdateSettings({ volume: parseFloat(e.target.value) })}
                className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
            </div>

            {/* Repeat Count */}
            <div>
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">Pengulangan Nada Bel</label>
              <select
                value={settings.repeatChimeCount}
                onChange={(e) => onUpdateSettings({ repeatChimeCount: parseInt(e.target.value) })}
                className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-sm outline-none font-medium"
              >
                <option value={1}>1 Kali Berdering</option>
                <option value={2}>2 Kali Berdering</option>
                <option value={3}>3 Kali Berdering</option>
              </select>
            </div>
          </div>

          {/* Announcer Voice Style Section */}
          <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-400 flex items-center gap-1.5">
                <Radio className="w-4 h-4" />
                <span>Gaya &amp; Karakter Suara Announcer Profesional</span>
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                Fitur Announcer Pro
              </span>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pilih karakter intonasi pembacaan narasi agar terdengar seperti penyiar publik (Public Address) profesional dengan artikulasi jernih dan berwibawa:
            </p>

            {/* Style Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(Object.keys(ANNOUNCER_STYLE_CONFIG) as AnnouncerStyle[]).map((styleKey) => {
                const conf = ANNOUNCER_STYLE_CONFIG[styleKey];
                const isSelected = currentStyle === styleKey;
                return (
                  <button
                    key={styleKey}
                    type="button"
                    onClick={() => handleSelectAnnouncerStyle(styleKey)}
                    className={`p-3 rounded-xl border text-left transition-all relative ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        {conf.name}
                      </span>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                      }`}>
                        {conf.tag}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {conf.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Paging Chime Option */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-indigo-500" />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Chime Pembuka Paging Announcer
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Bunyikan nada intro 3-tone attention sebelum suara announcer berbicara
                    </div>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.enablePagingChime !== false}
                    onChange={(e) => onUpdateSettings({ enablePagingChime: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-indigo-600"></div>
                </label>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  disabled={isTestingPaging}
                  onClick={handleTestPagingChime}
                  className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-700 hover:bg-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-300 dark:hover:bg-indigo-900/60 text-[11px] font-bold flex items-center gap-1 transition-all"
                >
                  <Play className="w-3 h-3" />
                  <span>{isTestingPaging ? 'Membunyikan...' : 'Tes Chime Intro Paging'}</span>
                </button>
              </div>
            </div>

            {/* Time Announcement Option (e.g. "Saat ini waktu menunjukkan pukul 06:00 WIB") */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-500" />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Pemberitahuan Waktu Jam Otomatis
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Ucapkan waktu jam (contoh: <em>&ldquo;Saat ini waktu menunjukkan pukul 06:00 WIB&rdquo;</em>) di awal narasi bel
                    </div>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.includeTimeToAnnouncement !== false}
                    onChange={(e) => onUpdateSettings({ includeTimeToAnnouncement: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-indigo-600"></div>
                </label>
              </div>

              {settings.includeTimeToAnnouncement !== false && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <span>⏱️ Jeda Menuju Pengumuman Pemberitahuan:</span>
                      <span className="px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-mono font-black text-xs">
                        {(settings.timeAnnouncementDelaySeconds ?? 0.6).toFixed(1)} Detik
                      </span>
                    </label>
                  </div>

                  {/* Delay Slider */}
                  <input
                    type="range"
                    min="0.2"
                    max="3.0"
                    step="0.1"
                    value={settings.timeAnnouncementDelaySeconds ?? 0.6}
                    onChange={(e) => onUpdateSettings({ timeAnnouncementDelaySeconds: parseFloat(e.target.value) })}
                    className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                  />

                  {/* Quick Preset Buttons */}
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <span className="text-[10px] text-slate-400">Pilihan Cepat:</span>
                    {[0.3, 0.5, 0.6, 1.0, 1.5, 2.0].map((sec) => {
                      const isCurrent = (settings.timeAnnouncementDelaySeconds ?? 0.6) === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => onUpdateSettings({ timeAnnouncementDelaySeconds: sec })}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                            isCurrent
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {sec}s
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-[10px] text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 p-2 rounded-lg border border-indigo-100 dark:border-indigo-900/50 leading-relaxed">
                    💡 <strong>Alur Suara:</strong> Nada bel &rarr; Suara waktu jam &rarr; <em>(Jeda {(settings.timeAnnouncementDelaySeconds ?? 0.6).toFixed(1)} detik)</em> &rarr; Suara pengumuman pemberitahuan.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Text-To-Speech Voice Engine */}
          <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-400 flex items-center gap-1.5">
                <Mic className="w-4 h-4" />
                <span>Mesin Suara &amp; Karakter Announcer (TTS)</span>
              </h3>
              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                {currentVoiceEngine === 'ai-announcer' ? '✈️ AI Announcer Natural' : '💻 Browser TTS'}
              </span>
            </div>

            {/* 0. Voice Engine Selector (AI Announcer vs Browser TTS) */}
            <div className="p-3.5 rounded-xl border border-cyan-200 dark:border-cyan-900/60 bg-gradient-to-br from-cyan-50/80 via-indigo-50/50 to-white dark:from-cyan-950/40 dark:via-indigo-950/30 dark:to-slate-900/60 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  <span>Pilih Sumber Mesin Suara</span>
                </label>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-600 text-white">
                  Suara Seperti Video Bandara
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ voiceEngine: 'ai-announcer', announcerStyle: currentStyle === 'custom' ? 'airport' : currentStyle })}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    currentVoiceEngine === 'ai-announcer'
                      ? 'border-cyan-500 bg-white dark:bg-slate-800 ring-2 ring-cyan-500/30 shadow-sm'
                      : 'border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-slate-800/40 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Plane className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                      <span>AI Announcer Natural</span>
                    </span>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-cyan-100 text-cyan-800 dark:bg-cyan-900/60 dark:text-cyan-300">
                      Rekomendasi
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Suara manusia alami, lembut, berwibawa &amp; intonasi layaknya penyiar bandara pada video referensi.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateSettings({ voiceEngine: 'browser-tts' })}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    currentVoiceEngine === 'browser-tts'
                      ? 'border-indigo-500 bg-white dark:bg-slate-800 ring-2 ring-indigo-500/30 shadow-sm'
                      : 'border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-slate-800/40 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      💻 Browser TTS Standar
                    </span>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                      Offline
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Menggunakan suara bawaan sistem operasi / browser tanpa koneksi internet.
                  </p>
                </button>
              </div>

              {currentVoiceEngine === 'ai-announcer' && (
                <div className="space-y-3 pt-2 border-t border-cyan-200/70 dark:border-cyan-900/50">
                  {/* AI Voice Preset Selector */}
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Karakter Suara Penyiar AI:
                    </label>
                    <select
                      value={currentAiPreset}
                      onChange={(e) => {
                        const preset = e.target.value as AiVoicePreset;
                        const info = AI_VOICE_PRESETS.find((p) => p.id === preset);
                        onUpdateSettings({
                          aiVoicePreset: preset,
                          voiceGender: info ? info.gender : currentGenderPref,
                        });
                      }}
                      className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-xs outline-none font-semibold"
                    >
                      {AI_VOICE_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label} {p.recommended ? '⭐ (Mirip Video)' : ''}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                      {AI_VOICE_PRESETS.find((p) => p.id === currentAiPreset)?.description}
                    </p>
                  </div>

                  {/* PA Terminal Acoustic Effect Toggle + Reverb Slider */}
                  <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          🔊 Efek Akustik Speaker PA (Gema Terminal Bandara)
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          Menambahkan kehangatan mikrofon PA &amp; gema ruangan halus seperti di video
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={currentPaEffect}
                          onChange={(e) => onUpdateSettings({ paAcousticEffect: e.target.checked })}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-cyan-600"></div>
                      </label>
                    </div>

                    {currentPaEffect && (
                      <div className="pt-1">
                        <div className="flex justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                          <span>Kadar Gema / Resonansi Ruangan PA:</span>
                          <span className="font-mono text-cyan-600 dark:text-cyan-400 font-bold">
                            {Math.round((currentPaReverbWet / 0.45) * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="0.45"
                          step="0.03"
                          value={currentPaReverbWet}
                          onChange={(e) => onUpdateSettings({ paReverbWet: parseFloat(e.target.value) })}
                          className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                        />
                      </div>
                    )}
                  </div>

                  {/* Quick Video-Style Preview Button */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isTestingVideoStyle}
                      onClick={handleTestVideoAirportStyle}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-60"
                    >
                      <Plane className="w-3.5 h-3.5" />
                      <span>
                        {isTestingVideoStyle
                          ? 'Memutar Suara Gaya Video Bandara...'
                          : 'Tes Suara Gaya Bandara (Seperti Video Upload)'}
                      </span>
                    </button>
                    {isTestingVideoStyle && (
                      <button
                        type="button"
                        onClick={() => {
                          stopCurrentSpeech();
                          setIsTestingVideoStyle(false);
                        }}
                        className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <Square className="w-3 h-3 fill-white" />
                        <span>Stop</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {ttsError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] flex flex-col gap-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{ttsError}</span>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ voiceEngine: 'browser-tts' });
                        setTtsError(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold transition-all"
                    >
                      Beralih ke Browser TTS Sementara
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 1. Voice Gender Selection (Wanita / Pria / Semua) */}
            <div className="p-3.5 rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-gradient-to-r from-indigo-50/70 via-purple-50/40 to-slate-50 dark:from-indigo-950/40 dark:via-purple-950/20 dark:to-slate-900/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Heart className="w-4 h-4 text-pink-500" />
                  <span>Pilihan Karakter Suara Announcer</span>
                </label>
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                  {currentGenderPref === 'female' ? '👩 Suara Wanita Aktif' : currentGenderPref === 'male' ? '👨 Suara Pria Aktif' : '🌐 Semua Suara'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      voiceGender: 'female',
                      voicePitch: 1.03,
                      aiVoicePreset: currentAiPreset === 'Kore' ? 'Kore' : 'Zephyr',
                    })
                  }
                  className={`p-2.5 rounded-xl border text-center transition-all ${
                    currentGenderPref === 'female'
                      ? 'border-pink-500 bg-pink-50 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300 font-bold ring-2 ring-pink-500/20 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <div className="text-base mb-0.5">👩</div>
                  <div className="text-xs font-bold">Suara Wanita</div>
                  <div className="text-[10px] opacity-75">Lembut &amp; Jelas</div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      voiceGender: 'male',
                      voicePitch: 0.98,
                      aiVoicePreset: currentAiPreset === 'Fenrir' || currentAiPreset === 'Puck' ? currentAiPreset : 'Charon',
                    })
                  }
                  className={`p-2.5 rounded-xl border text-center transition-all ${
                    currentGenderPref === 'male'
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold ring-2 ring-blue-500/20 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <div className="text-base mb-0.5">👨</div>
                  <div className="text-xs font-bold">Suara Pria</div>
                  <div className="text-[10px] opacity-75">Tegas &amp; Berwibawa</div>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateSettings({ voiceGender: 'all' })}
                  className={`p-2.5 rounded-xl border text-center transition-all ${
                    currentGenderPref === 'all'
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold ring-2 ring-indigo-500/20 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <div className="text-base mb-0.5">🌐</div>
                  <div className="text-xs font-bold">Semua Suara</div>
                  <div className="text-[10px] opacity-75">Default Sistem</div>
                </button>
              </div>

              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                💡 <strong>Keunggulan Suara Wanita:</strong> Artikulasi nada lebih mudah didengar di ruangan kelas dan lorong sekolah yang ramai dengan intonasi ramah dan bersahabat.
              </p>
            </div>

            {/* Language Mode Selector */}
            <div>
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                <Globe className="w-3.5 h-3.5 text-indigo-500" />
                <span>Mode Bahasa Pengumuman</span>
              </label>
              <select
                value={settings.languageMode || 'bilingual'}
                onChange={(e) => onUpdateSettings({ languageMode: e.target.value as LanguageMode })}
                className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-sm outline-none font-medium"
              >
                <option value="id">🇮🇩 Bahasa Indonesia Saja</option>
                <option value="en">🇬🇧 Bahasa Inggris Saja (English Only)</option>
                <option value="bilingual">🇮🇩🇬🇧 Indonesia &amp; Inggris (Bilingual — Suara Bahasa Indonesia kemudian Bahasa Inggris)</option>
              </select>
            </div>

            {/* 2. SEPARATE SPEED CONTROLS (ID vs EN) */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-indigo-500" />
                  <span>Pemisahan Kecepatan Suara Announcer</span>
                </h4>
                <span className="text-[10px] text-slate-500 font-medium">Bisa diatur independen</span>
              </div>

              {/* A. Indonesian Voice Speed */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                    <span>🇮🇩 Kecepatan Suara Bahasa Indonesia:</span>
                  </span>
                  <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded">
                    {speedId.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="0.6"
                  max="1.4"
                  step="0.02"
                  value={speedId}
                  onChange={(e) => onUpdateSettings({ voiceSpeedId: parseFloat(e.target.value), announcerStyle: 'custom' })}
                  className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <div className="flex justify-between items-center pt-1">
                  <div className="flex gap-1">
                    {[0.85, 0.95, 1.0, 1.1].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => onUpdateSettings({ voiceSpeedId: s, announcerStyle: 'custom' })}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          speedId === s
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={isTestingIdSpeech}
                    onClick={handleTestIdSpeech}
                    className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-700 hover:bg-indigo-200 dark:bg-indigo-900/50 dark:text-indigo-300 text-[11px] font-bold flex items-center gap-1 transition-all"
                  >
                    <Play className="w-3 h-3" />
                    <span>{isTestingIdSpeech ? 'Berbicara...' : 'Tes Suara Indonesia'}</span>
                  </button>
                </div>
              </div>

              {/* B. Foreign / English Voice Speed */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                    <span>🇬🇧 Kecepatan Suara Bahasa Asing (Inggris):</span>
                  </span>
                  <span className="font-mono text-purple-600 dark:text-purple-400 font-bold bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded">
                    {speedEn.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="0.6"
                  max="1.4"
                  step="0.02"
                  value={speedEn}
                  onChange={(e) => onUpdateSettings({ voiceSpeedEn: parseFloat(e.target.value), announcerStyle: 'custom' })}
                  className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-600"
                />
                <div className="flex justify-between items-center pt-1">
                  <div className="flex gap-1">
                    {[0.80, 0.90, 1.0, 1.1].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => onUpdateSettings({ voiceSpeedEn: s, announcerStyle: 'custom' })}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          speedEn === s
                            ? 'bg-purple-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={isTestingEnSpeech}
                    onClick={handleTestEnSpeech}
                    className="px-2.5 py-1 rounded-lg bg-purple-100 text-purple-700 hover:bg-purple-200 dark:bg-purple-900/50 dark:text-purple-300 text-[11px] font-bold flex items-center gap-1 transition-all"
                  >
                    <Play className="w-3 h-3" />
                    <span>{isTestingEnSpeech ? 'Speaking...' : 'Tes Suara Inggris'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 3. DEDICATED VOICE PICKERS (Browser TTS Fallback / Manual) */}
            {currentVoiceEngine === 'browser-tts' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Indonesian Voice Picker */}
                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-400 block mb-1">
                      🇮🇩 Suara Khusus Bahasa Indonesia
                    </label>
                    <select
                      value={settings.selectedVoiceNameId || settings.selectedVoiceName || ''}
                      onChange={(e) => onUpdateSettings({ selectedVoiceNameId: e.target.value, selectedVoiceName: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-xs outline-none font-medium"
                    >
                      <option value="">
                        {currentGenderPref === 'female'
                          ? '👩 Otomatis (Suara Wanita Indonesia Terbaik)'
                          : currentGenderPref === 'male'
                          ? '👨 Otomatis (Suara Pria Indonesia Terbaik)'
                          : '🌐 Otomatis (Sistem Terbaik)'}
                      </option>
                      {idVoices.map((voice, idx) => {
                        const isFem = isFemaleVoice(voice);
                        const isM = isMaleVoice(voice);
                        const isHq = isHighQualityAnnouncerVoice(voice);
                        return (
                          <option key={idx} value={voice.name}>
                            {isFem ? '👩 [Wanita] ' : isM ? '👨 [Pria] ' : ''}
                            {isHq ? '⭐ ' : ''}
                            {voice.name}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* English Voice Picker */}
                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-400 block mb-1">
                      🇬🇧 Suara Khusus Bahasa Inggris
                    </label>
                    <select
                      value={settings.selectedVoiceNameEn || ''}
                      onChange={(e) => onUpdateSettings({ selectedVoiceNameEn: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-xs outline-none font-medium"
                    >
                      <option value="">
                        {currentGenderPref === 'female'
                          ? '👩 Otomatis (Suara Wanita Inggris Natural)'
                          : currentGenderPref === 'male'
                          ? '👨 Otomatis (Suara Pria Inggris Natural)'
                          : '🌐 Otomatis (Sistem Terbaik)'}
                      </option>
                      {enVoices.map((voice, idx) => {
                        const isFem = isFemaleVoice(voice);
                        const isM = isMaleVoice(voice);
                        const isHq = isHighQualityAnnouncerVoice(voice);
                        return (
                          <option key={idx} value={voice.name}>
                            {isFem ? '👩 [Wanita] ' : isM ? '👨 [Pria] ' : ''}
                            {isHq ? '⭐ ' : ''}
                            {voice.name} ({voice.lang})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                {/* Pitch / Tone control */}
                <div>
                  <div className="flex justify-between items-center text-xs font-semibold mb-1">
                    <span className="text-slate-500 dark:text-slate-400">Tinggi Nada Suara (Pitch / Kehangatan):</span>
                    <span className="font-mono text-indigo-500 dark:text-indigo-400 font-bold">{settings.voicePitch.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.8"
                    max="1.3"
                    step="0.02"
                    value={settings.voicePitch}
                    onChange={(e) => onUpdateSettings({ voicePitch: parseFloat(e.target.value), announcerStyle: 'custom' })}
                    className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                  <div className="flex justify-between items-center text-[10px] text-slate-400 pt-1">
                    <span>0.8x (Berat/Rendah)</span>
                    <span className="text-indigo-500 font-medium">1.05x (Optimal Suara Wanita Jernih)</span>
                    <span>1.3x (Tinggi/Melengking)</span>
                  </div>
                </div>
              </>
            )}

            {/* Full Bell & Bilingual Speech Simulation Button */}
            <button
              onClick={handleTestVoiceSpeech}
              disabled={isTestingFullSpeech}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-500 hover:to-purple-500 text-xs font-bold shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>
                {isTestingFullSpeech
                  ? 'Sedang Memutar Simulasi Bel + Pengumuman Lengkap...'
                  : 'Uji Coba Rangkaian Lengkap (Bel + Waktu + Pengumuman Bilingual)'}
              </span>
            </button>
          </div>

          {/* Test Audio Chimes */}
          <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-400 flex items-center gap-1.5">
              <Sliders className="w-4 h-4" />
              <span>Uji Coba 12 Pilihan Nada Bel Utama</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { name: 'Westminster', id: 'westminster' as SoundTone },
                { name: 'Japanese Chime', id: 'japanese' as SoundTone },
                { name: 'Gamelan Gong', id: 'gamelan' as SoundTone },
                { name: 'Bel Elektrik', id: 'classic' as SoundTone },
                { name: 'Digital Beep', id: 'digital' as SoundTone },
                { name: 'Marimba Wood', id: 'marimba' as SoundTone },
                { name: 'Airport Chime', id: 'airport' as SoundTone },
                { name: 'Tubular Brass', id: 'tubular' as SoundTone },
                { name: 'Celesta Crystal', id: 'celesta' as SoundTone },
                { name: 'Cathedral Church', id: 'church' as SoundTone },
                { name: 'Ship Brass', id: 'ship' as SoundTone },
                { name: 'Heavy Brass', id: 'brass' as SoundTone },
              ].map((t) => (
                <button
                  key={t.id}
                  disabled={testingTone !== null}
                  onClick={() => handleTestTone(t.id)}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all ${
                    testingTone === t.id
                      ? 'bg-indigo-600 text-white border-indigo-500 animate-pulse'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{t.name}</span>
                  <Play className="w-3.5 h-3.5 text-indigo-500" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-500 shadow-md shadow-indigo-600/30"
          >
            Tutup &amp; Terapkan Pengaturan
          </button>
        </div>
      </div>
    </div>
  );
};
