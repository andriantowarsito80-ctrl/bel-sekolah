import React, { useEffect, useState } from 'react';
import { Bell, BellOff, Volume2, VolumeX, ShieldAlert, Sparkles, Sun, Moon, Lock, Unlock, Volume1 } from 'lucide-react';
import { AppSettings, BellScheduleItem } from '../types';
import { speakAnnouncement, triggerPagingChime, getTimeAnnouncementPhrase } from '../utils/audioSynthesizer';

interface HeaderClockProps {
  settings: AppSettings;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  nextBellItem: BellScheduleItem | null;
  timeRemainingSeconds: number | null;
  activeBellItem: BellScheduleItem | null;
  onAudioInitClick: () => void;
  isAudioInitialized: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const HeaderClock: React.FC<HeaderClockProps> = ({
  settings,
  onUpdateSettings,
  nextBellItem,
  timeRemainingSeconds,
  activeBellItem,
  onAudioInitClick,
  isAudioInitialized,
  theme,
  onToggleTheme,
}) => {
  const [time, setTime] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('id-ID', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatCountdown = (totalSeconds: number | null) => {
    if (totalSeconds === null || totalSeconds < 0) return '--:--:--';
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  const [isSpeakingTime, setIsSpeakingTime] = useState<boolean>(false);

  const handleSpeakCurrentTime = async () => {
    if (isSpeakingTime) return;
    setIsSpeakingTime(true);
    try {
      const activeStyle = settings.announcerStyle || 'airport';
      if (settings.enablePagingChime !== false) {
        const pDur = triggerPagingChime(settings.volume, activeStyle);
        await new Promise((res) => setTimeout(res, pDur * 1000 + 200));
      }
      const phraseId = getTimeAnnouncementPhrase(time, 'id');
      const phraseEn = getTimeAnnouncementPhrase(time, 'en');
      const speedId = settings.voiceSpeedId ?? settings.voiceSpeed ?? 0.96;
      const speedEn = settings.voiceSpeedEn ?? settings.voiceSpeed ?? 0.92;
      const commonOpts = {
        voiceEngine: settings.voiceEngine || 'ai-announcer',
        aiVoicePreset: settings.aiVoicePreset || 'Zephyr',
        paAcousticEffect: settings.paAcousticEffect ?? true,
        paReverbWet: settings.paReverbWet ?? 0.22,
        pitch: settings.voicePitch,
        volume: settings.volume,
        announcerStyle: activeStyle,
        genderPreference: settings.voiceGender || 'female',
        allowBrowserFallback: true,
      };

      if (settings.languageMode === 'en') {
        await speakAnnouncement(phraseEn, {
          ...commonOpts,
          voiceName: settings.selectedVoiceNameEn || settings.selectedVoiceName,
          speed: speedEn,
          langHint: 'en',
        });
      } else if (settings.languageMode === 'bilingual') {
        await speakAnnouncement(phraseId, {
          ...commonOpts,
          voiceName: settings.selectedVoiceNameId || settings.selectedVoiceName,
          speed: speedId,
          langHint: 'id',
        });
        await new Promise((res) => setTimeout(res, 400));
        if (settings.enablePagingChime !== false) {
          const pDur2 = triggerPagingChime(settings.volume, activeStyle);
          await new Promise((res) => setTimeout(res, pDur2 * 1000 + 200));
        }
        await speakAnnouncement(phraseEn, {
          ...commonOpts,
          voiceName: settings.selectedVoiceNameEn || settings.selectedVoiceName,
          speed: speedEn,
          langHint: 'en',
        });
      } else {
        await speakAnnouncement(phraseId, {
          ...commonOpts,
          voiceName: settings.selectedVoiceNameId || settings.selectedVoiceName,
          speed: speedId,
          langHint: 'id',
        });
      }
    } finally {
      setIsSpeakingTime(false);
    }
  };

  return (
    <div className={`p-6 rounded-2xl transition-colors duration-300 border ${
      theme === 'dark' 
        ? 'bg-slate-900/90 border-slate-800 text-white shadow-xl' 
        : 'bg-white border-slate-200/80 text-slate-900 shadow-sm'
    }`}>
      {/* Top Bar: School Title & Controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-slate-200/60 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-indigo-600/20 shrink-0">
            <Bell className="w-6 h-6 animate-pulse text-white" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {settings.schoolName || 'SMA / SMK Negeri 1'}
            </h1>
            <p className="text-xs md:text-sm font-medium text-slate-500 dark:text-slate-400">
              {settings.schoolSubtitle || 'Sistem Bel Sekolah Otomatis & Pengumuman Suara'}
            </p>
          </div>
        </div>

        {/* Quick System Action Toggles */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Audio Initializer Badge */}
          {!isAudioInitialized && (
            <button
              onClick={onAudioInitClick}
              className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 text-xs font-semibold flex items-center gap-1.5 transition-all animate-bounce"
            >
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <span>Aktifkan Audio Context</span>
            </button>
          )}

          {/* Auto-Play Toggle */}
          <button
            onClick={() => onUpdateSettings({ isAutoPlayEnabled: !settings.isAutoPlayEnabled })}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-all border ${
              settings.isAutoPlayEnabled
                ? 'bg-green-50 border-green-200 text-green-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-400'
                : 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-400'
            }`}
          >
            {settings.isAutoPlayEnabled ? (
              <>
                <span className="w-2 h-2 rounded-full bg-green-500 animate-ping" />
                <span>Otomatis: AKTIF</span>
              </>
            ) : (
              <>
                <BellOff className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Otomatis: JEDA</span>
              </>
            )}
          </button>

          {/* Wake Lock Toggle */}
          <button
            onClick={() => onUpdateSettings({ wakeLockEnabled: !settings.wakeLockEnabled })}
            title={settings.wakeLockEnabled ? "Layar Tetap Menyala (Cegah Sleep)" : "Layar Bisa Sleep"}
            className={`p-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all border ${
              settings.wakeLockEnabled
                ? 'bg-slate-100 border-slate-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
                : 'bg-slate-50 border-slate-200 text-slate-400'
            }`}
          >
            {settings.wakeLockEnabled ? <Lock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> : <Unlock className="w-4 h-4" />}
            <span className="hidden sm:inline">Keep Screen</span>
          </button>

          {/* Theme Toggle */}
          <button
            onClick={onToggleTheme}
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:border-slate-700 transition-all"
            title="Ganti Tema Gelap / Terang"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
          </button>
        </div>
      </div>

      {/* Main Clock & Countdown Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-center">
        {/* Big Live Digital Clock */}
        <div className="lg:col-span-7 flex flex-col justify-center items-center lg:items-start text-center lg:text-left">
          <div className="flex items-center gap-2 mb-1">
            <div className="text-xs uppercase tracking-wider text-slate-400 dark:text-slate-400 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-600 animate-ping" />
              Waktu Perangkat
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              WIB / Real-Time
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-4">
            <div className="text-5xl sm:text-6xl md:text-7xl font-black font-mono tracking-tight text-indigo-600 dark:text-indigo-400">
              {formatTime(time)}
            </div>

            {/* Direct Button: Speak Current Time */}
            <button
              type="button"
              disabled={isSpeakingTime}
              onClick={handleSpeakCurrentTime}
              title="Bunyikan suara waktu saat ini melalui pengeras suara / speaker"
              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-indigo-600/20 transition-all disabled:opacity-50"
            >
              <Volume1 className={`w-4 h-4 ${isSpeakingTime ? 'animate-bounce' : ''}`} />
              <span>{isSpeakingTime ? 'Mengumumkan Waktu...' : 'Ucapkan Waktu Saat Ini'}</span>
            </button>
          </div>

          <div className="text-sm md:text-base font-semibold text-slate-500 dark:text-slate-400 mt-1">
            {formatDate(time)}
          </div>
        </div>

        {/* Next Bell Countdown Card - Deep Professional Dark/Indigo Card */}
        <div className="lg:col-span-5 bg-slate-900 text-white border border-slate-800 rounded-2xl p-6 relative overflow-hidden shadow-md">
          <div className="absolute top-0 right-0 p-3 opacity-10">
            <Sparkles className="w-24 h-24 text-indigo-300" />
          </div>

          <div className="relative z-10">
            <div className="text-[11px] font-bold uppercase tracking-widest text-indigo-300/80 mb-2 flex items-center justify-between">
              <span>Bel Berikutnya</span>
              {activeBellItem && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                  Sedang Berlangsung
                </span>
              )}
            </div>

            {nextBellItem ? (
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-xl font-bold text-white truncate max-w-[200px] sm:max-w-[260px]">
                    {nextBellItem.title}
                  </div>
                  <div className="text-xs font-mono font-bold text-indigo-300 px-2.5 py-1 rounded-lg bg-indigo-950 border border-indigo-800">
                    {nextBellItem.time} WIB
                  </div>
                </div>

                {/* Countdown display */}
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-xs text-slate-400">Hitung Mundur:</span>
                  <span className="text-2xl font-black font-mono text-amber-400 tracking-wider">
                    {formatCountdown(timeRemainingSeconds)}
                  </span>
                </div>

                {/* Announcement Preview */}
                {nextBellItem.announcementText && (
                  <p className="text-xs text-slate-300 italic line-clamp-1 mt-3 border-t border-slate-800 pt-2.5">
                    &ldquo;{nextBellItem.announcementText}&rdquo;
                  </p>
                )}
              </div>
            ) : (
              <div className="py-4 text-center">
                <p className="text-sm font-semibold text-slate-300">
                  Tidak ada jadwal bel tersisa untuk hari ini.
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Semua bel harian telah selesai berdering atau belum ada jadwal aktif.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
