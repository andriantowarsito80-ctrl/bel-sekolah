import React, { useState } from 'react';
import { Volume2, Play, Mic, AlertTriangle, LogOut, Coffee, School, BellRing, Sparkles, Send } from 'lucide-react';
import { SoundTone, AppSettings } from '../types';
import { triggerTone, speakAnnouncement, playFullBellSequence } from '../utils/audioSynthesizer';

interface ManualSoundPadProps {
  settings: AppSettings;
  onLogBell: (title: string, tone: SoundTone, text: string, type: 'masuk' | 'istirahat' | 'pulang' | 'upacara' | 'darurat') => void;
  theme: 'dark' | 'light';
}

export const ManualSoundPad: React.FC<ManualSoundPadProps> = ({
  settings,
  onLogBell,
  theme,
}) => {
  const [selectedTone, setSelectedTone] = useState<SoundTone>('airport');
  const [customAnnouncementText, setCustomAnnouncementText] = useState<string>('');
  const [customAnnouncementTextEn, setCustomAnnouncementTextEn] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);

  const quickPresets = [
    {
      title: 'Bel Masuk Kelas',
      icon: School,
      tone: 'japanese' as SoundTone,
      text: 'Panggilan kepada seluruh siswa-siswi, saatnya masuk kelas untuk memulai pelajaran.',
      textEn: 'Attention to all students, it is time to enter the classroom to start the lesson.',
      type: 'masuk' as const,
      color: 'from-blue-600 to-indigo-700 hover:from-blue-500 hover:to-indigo-600',
    },
    {
      title: 'Bel Istirahat',
      icon: Coffee,
      tone: 'gamelan' as SoundTone,
      text: 'Saatnya jam istirahat. Selamat beristirahat kepada seluruh Bapak Ibu Guru dan siswa.',
      textEn: 'It is time for break. Have a pleasant break to all teachers and students.',
      type: 'istirahat' as const,
      color: 'from-amber-600 to-orange-700 hover:from-amber-500 hover:to-orange-600',
    },
    {
      title: 'Bel Pulang Sekolah',
      icon: LogOut,
      tone: 'westminster' as SoundTone,
      text: 'Pelajaran hari ini telah selesai. Selamat pulang dan hati-hati di jalan.',
      textEn: 'Today\'s lessons have ended. Have a safe journey home.',
      type: 'pulang' as const,
      color: 'from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600',
    },
    {
      title: 'Bel Darurat / Evakuasi',
      icon: AlertTriangle,
      tone: 'classic' as SoundTone,
      text: 'Perhatian! Diberitahukan kepada seluruh warga sekolah, harap segera mengosongkan ruangan dan berkumpul di titik kumpul aman.',
      textEn: 'Attention! Emergency evacuation. Please vacate all classrooms immediately and gather at the safe assembly point.',
      type: 'darurat' as const,
      color: 'from-rose-600 to-red-700 hover:from-rose-500 hover:to-red-600 animate-pulse',
    },
  ];

  const presetAnnouncements = [
    {
      id: 'Perhatian! Perhatian! Kepada seluruh siswa-siswi SMA Negeri 1 Majalaya Kabupaten Karawang, jam pelajaran pertama akan segera dimulai. Dipersilahkan memasuki ruang kelas masing-masing dengan tertib. Terima kasih.',
      en: 'Attention please! Attention please! To all students of SMA Negeri 1 Majalaya, the first lesson is about to begin. Please proceed to your respective classrooms in an orderly manner. Thank you.',
    },
    { id: 'Saat ini waktu menunjukkan pukul 06:00 WIB. Pintu gerbang sekolah telah dibuka, selamat pagi kepada seluruh warga sekolah.', en: 'The time is 6:00 AM. School gates are now open. Good morning to all students and teachers.' },
    { id: 'Saat ini waktu menunjukkan pukul 07:00 WIB. Jam pelajaran pertama resmi dimulai, selamat belajar.', en: 'The time is 7:00 AM. The first lesson is officially starting, have a great study session.' },
    { id: 'Panggilan kepada ketua kelas seluruh tingkat, harap menuju ke ruang tata usaha.', en: 'Calling all class leaders, please proceed to the administration office.' },
    { id: 'Diberitahukan kepada seluruh Bapak Ibu Guru, rapat mingguan akan dimulai di ruang guru.', en: 'Attention all teachers, the weekly meeting will start in the teachers room.' },
    { id: 'Waktu Istirahat telah selesai. Dimohon para siswa segera kembali ke kelas.', en: 'Break time is over. All students please return to class immediately.' },
  ];

  const handleTriggerQuickBell = async (
    title: string,
    tone: SoundTone,
    text: string,
    type: 'masuk' | 'istirahat' | 'pulang' | 'upacara' | 'darurat',
    textEn?: string
  ) => {
    if (isPlaying) return;
    setIsPlaying(true);
    setTtsNotice(null);

    try {
      onLogBell(title, tone, text, type);
      await playFullBellSequence(
        tone,
        text,
        {
          volume: settings.volume,
          voiceEngine: settings.voiceEngine,
          aiVoicePreset: settings.aiVoicePreset,
          paAcousticEffect: settings.paAcousticEffect,
          paReverbWet: settings.paReverbWet,
          voiceSpeed: settings.voiceSpeed,
          voiceSpeedId: settings.voiceSpeedId,
          voiceSpeedEn: settings.voiceSpeedEn,
          voicePitch: settings.voicePitch,
          selectedVoiceName: settings.selectedVoiceName,
          selectedVoiceNameId: settings.selectedVoiceNameId,
          selectedVoiceNameEn: settings.selectedVoiceNameEn,
          voiceGender: settings.voiceGender,
          repeatChimeCount: settings.repeatChimeCount,
          languageMode: settings.languageMode,
          announcerStyle: settings.announcerStyle,
          enablePagingChime: settings.enablePagingChime,
          includeTimeToAnnouncement: settings.includeTimeToAnnouncement,
          timeAnnouncementDelaySeconds: settings.timeAnnouncementDelaySeconds,
          allowBrowserFallback: true,
          onError: (msg) => setTtsNotice(msg),
        },
        textEn
      );
    } finally {
      setIsPlaying(false);
    }
  };

  const handleBroadcastCustomSpeech = async () => {
    if (!customAnnouncementText.trim() || isPlaying) return;
    setIsPlaying(true);
    setTtsNotice(null);

    try {
      onLogBell('Pengumuman Suara Langsung', selectedTone, customAnnouncementText, 'masuk');
      await playFullBellSequence(
        selectedTone,
        customAnnouncementText,
        {
          volume: settings.volume,
          voiceEngine: settings.voiceEngine,
          aiVoicePreset: settings.aiVoicePreset,
          paAcousticEffect: settings.paAcousticEffect,
          paReverbWet: settings.paReverbWet,
          voiceSpeed: settings.voiceSpeed,
          voiceSpeedId: settings.voiceSpeedId,
          voiceSpeedEn: settings.voiceSpeedEn,
          voicePitch: settings.voicePitch,
          selectedVoiceName: settings.selectedVoiceName,
          selectedVoiceNameId: settings.selectedVoiceNameId,
          selectedVoiceNameEn: settings.selectedVoiceNameEn,
          voiceGender: settings.voiceGender,
          repeatChimeCount: settings.repeatChimeCount,
          languageMode: settings.languageMode,
          announcerStyle: settings.announcerStyle,
          enablePagingChime: settings.enablePagingChime,
          includeTimeToAnnouncement: settings.includeTimeToAnnouncement,
          timeAnnouncementDelaySeconds: settings.timeAnnouncementDelaySeconds,
          allowBrowserFallback: true,
          onError: (msg) => setTtsNotice(msg),
        },
        customAnnouncementTextEn
      );
    } finally {
      setIsPlaying(false);
    }
  };

  return (
    <div className={`p-6 rounded-2xl border transition-colors duration-300 ${
      theme === 'dark' ? 'bg-slate-900/90 border-slate-800 text-white shadow-xl' : 'bg-white border-slate-200/80 text-slate-900 shadow-sm'
    }`}>
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200/60 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <BellRing className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Tombol Bel Manual & Pengumuman</h2>
        </div>
        <span className="text-xs text-slate-400 font-mono font-medium">Operator Console</span>
      </div>

      {/* Quick Bell Buttons Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {quickPresets.map((preset, idx) => {
          const Icon = preset.icon;
          return (
            <button
              key={idx}
              disabled={isPlaying}
              onClick={() => handleTriggerQuickBell(preset.title, preset.tone, preset.text, preset.type, preset.textEn)}
              className={`p-4 rounded-xl bg-gradient-to-r ${preset.color} text-white shadow-md flex flex-col justify-between h-32 text-left transition-all transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <div className="flex justify-between items-start">
                <span className="p-2 rounded-lg bg-white/10 backdrop-blur-md">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-black/20">
                  {preset.tone}
                </span>
              </div>
              <div>
                <div className="font-extrabold text-sm leading-tight">{preset.title}</div>
                <div className="text-[11px] text-white/80 line-clamp-1 mt-1">{preset.text}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Custom Broadcast Announcement Box */}
      <div className={`p-4 rounded-xl border ${
        theme === 'dark' ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200/80'
      }`}>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5 uppercase tracking-wider">
            <Mic className="w-4 h-4" />
            Pengumuman Suara Teks Langsung
          </label>

          {/* Tone selector */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Nada Awalan:</span>
            <select
              value={selectedTone}
              onChange={(e) => setSelectedTone(e.target.value as SoundTone)}
              className="bg-white dark:bg-slate-800 text-slate-800 dark:text-white rounded-lg px-2 py-1 text-xs border border-slate-300 dark:border-slate-700 font-semibold outline-none"
            >
              <option value="westminster">Westminster Chime</option>
              <option value="japanese">Japanese Chime</option>
              <option value="gamelan">Gamelan Gong</option>
              <option value="classic">Bel Elektrik</option>
              <option value="digital">Digital Beep</option>
              <option value="marimba">Marimba Wood</option>
              <option value="airport">Airport Chime</option>
              <option value="tubular">Tubular Brass</option>
              <option value="celesta">Celesta Crystal</option>
              <option value="church">Cathedral Church Bell</option>
              <option value="ship">Ship Brass Bell</option>
              <option value="brass">Heavy Brass Bell</option>
            </select>
          </div>
        </div>

        {/* Text Areas for Bilingual Broadcast */}
        <div className="space-y-2 mb-2">
          <div>
            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-0.5">Bahasa Indonesia</label>
            <textarea
              value={customAnnouncementText}
              onChange={(e) => setCustomAnnouncementText(e.target.value)}
              placeholder="Ketik pengumuman bahasa Indonesia di sini..."
              rows={2}
              className={`w-full p-2.5 rounded-lg text-xs transition-all focus:ring-2 focus:ring-indigo-500 outline-none border ${
                theme === 'dark' 
                  ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500' 
                  : 'bg-white border-slate-300 text-slate-800 placeholder-slate-400'
              }`}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-indigo-500 dark:text-indigo-400 block mb-0.5">Bahasa Inggris / English (Opsional)</label>
            <textarea
              value={customAnnouncementTextEn}
              onChange={(e) => setCustomAnnouncementTextEn(e.target.value)}
              placeholder="Ketik pengumuman bahasa Inggris di sini (opsional)..."
              rows={1}
              className={`w-full p-2.5 rounded-lg text-xs transition-all focus:ring-2 focus:ring-indigo-500 outline-none border ${
                theme === 'dark' 
                  ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500' 
                  : 'bg-white border-slate-300 text-slate-800 placeholder-slate-400'
              }`}
            />
          </div>
        </div>

        {/* Preset quick chips */}
        <div className="flex flex-wrap gap-1.5 mt-2 mb-3">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold self-center">Contoh Teks:</span>
          {presetAnnouncements.map((presetObj, i) => (
            <button
              key={i}
              onClick={() => {
                setCustomAnnouncementText(presetObj.id);
                setCustomAnnouncementTextEn(presetObj.en);
              }}
              className="text-[11px] px-2.5 py-1 rounded-full bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 border border-slate-300/60 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/20 dark:hover:bg-indigo-500/20 transition-all truncate max-w-[280px]"
            >
              {presetObj.id}
            </button>
          ))}
        </div>

        {/* TTS Notice if fallback triggered */}
        {ttsNotice && (
          <div className="mb-3 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[11px] flex items-center justify-between gap-2">
            <span>⚠️ {ttsNotice} (Beralih sementara ke suara Browser TTS)</span>
            <button
              type="button"
              onClick={() => setTtsNotice(null)}
              className="font-bold underline shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Action Button */}
        <div className="flex justify-end gap-2">
          <button
            disabled={!customAnnouncementText.trim() || isPlaying}
            onClick={handleBroadcastCustomSpeech}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2 transition-all disabled:opacity-50 shadow-md shadow-indigo-600/20"
          >
            <Send className="w-4 h-4" />
            <span>{isPlaying ? 'Menyiapkan & Membunyikan...' : 'Bunyikan Pengumuman Suara'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
