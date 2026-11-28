import React, { useState, useEffect, useRef } from 'react';
import { 
  Bell, 
  Clock, 
  Settings, 
  Printer, 
  Volume2, 
  Calendar, 
  Activity, 
  Info, 
  Sliders, 
  HelpCircle,
  Play,
  VolumeX,
  Layers,
  LayoutDashboard,
  Radio,
  FileSpreadsheet,
  Volume1,
  UserCheck,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { HeaderClock } from './components/HeaderClock';
import { ManualSoundPad } from './components/ManualSoundPad';
import { ScheduleManager } from './components/ScheduleManager';
import { RunningTextBar } from './components/RunningTextBar';
import { ActivityLog } from './components/ActivityLog';
import { AudioSettingsModal } from './components/AudioSettingsModal';
import { PrintScheduleView } from './components/PrintScheduleView';
import { AcademicCalendarWidget } from './components/AcademicCalendarWidget';
import { MetricStatCards } from './components/MetricStatCards';

import { BellScheduleItem, DayOfWeek, AppSettings, BellLog, SoundTone, BellType } from './types';
import { DEFAULT_PRESETS } from './data/defaultSchedules';
import { triggerTone, speakAnnouncement, playFullBellSequence, triggerPagingChime, getTimeAnnouncementPhrase } from './utils/audioSynthesizer';

export default function App() {
  // Theme state: light / dark
  const [theme, setTheme] = useState<'dark' | 'light'>('light');

  // Active Dashboard Navigation Tab
  const [activeTab, setActiveTab] = useState<'dashboard' | 'schedule' | 'manual' | 'calendar' | 'logs'>('dashboard');

  // App Settings
  const defaultSettings: AppSettings = {
    schoolName: 'SMA Negeri 1 Majalaya Kabupaten Karawang',
    schoolSubtitle: 'Sistem Bel Sekolah Otomatis & Pengumuman Suara Announcer',
    activePresetId: 'regular-senin-kamis',
    isAutoPlayEnabled: true,
    volume: 0.8,
    voiceEngine: 'ai-announcer',
    aiVoicePreset: 'Zephyr',
    paAcousticEffect: true,
    paReverbWet: 0.22,
    voiceSpeed: 0.96,
    voiceSpeedId: 0.96,
    voiceSpeedEn: 0.92,
    voicePitch: 1.03,
    selectedVoiceName: '',
    selectedVoiceNameId: '',
    selectedVoiceNameEn: '',
    voiceGender: 'female',
    runningText: 'Selamat Datang di SMA Negeri 1 Majalaya Kabupaten Karawang — Budayakan Senyum, Salam, Sapa, Sopan, Santun dan Disiplin Waktu!',
    wakeLockEnabled: true,
    repeatChimeCount: 1,
    languageMode: 'bilingual',
    announcerStyle: 'airport',
    enablePagingChime: true,
    includeTimeToAnnouncement: true,
    timeAnnouncementDelaySeconds: 0.6,
  };

  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('school_bell_settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const resolvedSchoolName =
          !parsed.schoolName || parsed.schoolName === 'SMA / SMK Negeri 1' || parsed.schoolName.includes('SMA / SMK')
            ? 'SMA Negeri 1 Majalaya Kabupaten Karawang'
            : parsed.schoolName;

        const isFirstAiMigration = !parsed.voiceEngine;

        return {
          ...defaultSettings,
          ...parsed,
          schoolName: resolvedSchoolName,
          voiceEngine: parsed.voiceEngine || 'ai-announcer',
          aiVoicePreset: parsed.aiVoicePreset || 'Zephyr',
          paAcousticEffect: parsed.paAcousticEffect ?? true,
          paReverbWet: typeof parsed.paReverbWet === 'number' ? parsed.paReverbWet : 0.22,
          voiceSpeedId: typeof parsed.voiceSpeedId === 'number' ? parsed.voiceSpeedId : (parsed.voiceSpeed || 0.96),
          voiceSpeedEn: typeof parsed.voiceSpeedEn === 'number' ? parsed.voiceSpeedEn : (parsed.voiceSpeed ? Math.max(0.8, parsed.voiceSpeed - 0.02) : 0.92),
          voiceGender: parsed.voiceGender || 'female',
          selectedVoiceNameId: parsed.selectedVoiceNameId || parsed.selectedVoiceName || '',
          selectedVoiceNameEn: parsed.selectedVoiceNameEn || parsed.selectedVoiceName || '',
          repeatChimeCount: Number(parsed.repeatChimeCount) || 1,
          languageMode: parsed.languageMode || 'bilingual',
          announcerStyle: isFirstAiMigration ? 'airport' : (parsed.announcerStyle || 'airport'),
          enablePagingChime: parsed.enablePagingChime ?? true,
          includeTimeToAnnouncement: parsed.includeTimeToAnnouncement ?? true,
          timeAnnouncementDelaySeconds:
            typeof parsed.timeAnnouncementDelaySeconds === 'number'
              ? Math.min(parsed.timeAnnouncementDelaySeconds, 0.8)
              : 0.6,
        };
      } catch (e) {}
    }
    return defaultSettings;
  });

  // Schedule Items State
  const [scheduleItems, setScheduleItems] = useState<BellScheduleItem[]>(() => {
    const saved = localStorage.getItem('school_bell_items');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    const defaultPreset = DEFAULT_PRESETS.find((p) => p.id === 'regular-senin-kamis') || DEFAULT_PRESETS[0];
    return defaultPreset.items;
  });

  // Active Selected Day (Default to current day, or Monday if Sunday)
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() => {
    const day = new Date().getDay() as DayOfWeek;
    return day === 0 ? 1 : day;
  });

  // Bell Logs
  const [logs, setLogs] = useState<BellLog[]>(() => {
    const saved = localStorage.getItem('school_bell_logs');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [];
  });

  // UI Modals
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isPrintOpen, setIsPrintOpen] = useState<boolean>(false);
  const [isAudioInitialized, setIsAudioInitialized] = useState<boolean>(false);

  // Next Bell & Active State Tracking
  const [nextBellItem, setNextBellItem] = useState<BellScheduleItem | null>(null);
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState<number | null>(null);
  const [activeBellItem, setActiveBellItem] = useState<BellScheduleItem | null>(null);

  // Ref to store last triggered bell ID + date string to prevent double ringing
  const lastTriggeredRef = useRef<string>('');

  // Save Settings & Schedule to LocalStorage
  useEffect(() => {
    localStorage.setItem('school_bell_settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem('school_bell_items', JSON.stringify(scheduleItems));
  }, [scheduleItems]);

  useEffect(() => {
    localStorage.setItem('school_bell_logs', JSON.stringify(logs));
  }, [logs]);

  // Screen Wake Lock Handling
  useEffect(() => {
    let wakeLockObj: any = null;
    const requestWakeLock = async () => {
      if (settings.wakeLockEnabled && 'wakeLock' in navigator) {
        try {
          wakeLockObj = await (navigator as any).wakeLock.request('screen');
        } catch (err) {
          console.warn('Wake Lock request error:', err);
        }
      }
    };

    requestWakeLock();

    return () => {
      if (wakeLockObj) {
        wakeLockObj.release().catch(() => {});
      }
    };
  }, [settings.wakeLockEnabled]);

  // Initialize Web Audio on User Interaction
  const handleInitAudio = () => {
    triggerTone('digital', 0.01);
    setIsAudioInitialized(true);
  };

  // Add Log Entry
  const addLog = (
    title: string,
    tone: SoundTone,
    text: string,
    type: BellType,
    triggeredBy: 'auto' | 'manual' = 'auto'
  ) => {
    const now = new Date();
    const newLog: BellLog = {
      id: 'log-' + Date.now(),
      timestamp: now.toISOString(),
      timeString: now.toLocaleTimeString('id-ID', { hour12: false }),
      title,
      tone,
      announcementText: text,
      triggeredBy,
      type,
    };
    setLogs((prev) => [newLog, ...prev.slice(0, 49)]); // Keep last 50 logs
  };

  // Update Schedule Items & sync to localStorage and custom items backup
  const handleUpdateScheduleItems = (newItems: BellScheduleItem[], isPresetChange: boolean = false) => {
    setScheduleItems(newItems);
    try {
      localStorage.setItem('school_bell_items', JSON.stringify(newItems));
      if (!isPresetChange) {
        setSettings((prev) => ({ ...prev, activePresetId: 'custom' }));
        localStorage.setItem('school_bell_custom_items', JSON.stringify(newItems));
      }
    } catch (e) {
      console.error('Failed saving schedule to localStorage:', e);
    }
  };

  // Select Preset Handler
  const handleSelectPreset = (presetId: string) => {
    if (presetId === 'custom') {
      const savedCustom = localStorage.getItem('school_bell_custom_items');
      if (savedCustom) {
        try {
          const parsed = JSON.parse(savedCustom);
          if (Array.isArray(parsed) && parsed.length > 0) {
            handleUpdateScheduleItems(parsed, true);
            setSettings((prev) => ({ ...prev, activePresetId: 'custom' }));
            return;
          }
        } catch (e) {
          console.error('Failed reading custom items:', e);
        }
      }
    }

    const found = DEFAULT_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setSettings((prev) => ({ ...prev, activePresetId: presetId }));
      handleUpdateScheduleItems(found.items, true);
    }
  };

  // Speak Current Time on Demand
  const handleSpeakCurrentTime = async () => {
    try {
      const activeStyle = settings.announcerStyle || 'airport';
      if (settings.enablePagingChime !== false) {
        const pDur = triggerPagingChime(settings.volume, activeStyle);
        await new Promise((res) => setTimeout(res, pDur * 1000 + 80));
      }
      const phraseId = getTimeAnnouncementPhrase(new Date(), 'id');
      const phraseEn = getTimeAnnouncementPhrase(new Date(), 'en');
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
    } catch (err) {
      console.warn('Speech error:', err);
    }
  };

  // MAIN CLOCK TICK ENGINE & AUTOMATIC BELL TRIGGER
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const currentDay = now.getDay() as DayOfWeek;
      const hoursStr = String(now.getHours()).padStart(2, '0');
      const minutesStr = String(now.getMinutes()).padStart(2, '0');
      const secondsNum = now.getSeconds();
      const currentTimeStr = `${hoursStr}:${minutesStr}`;
      const dateStr = now.toISOString().split('T')[0];

      // Get enabled bell items for today
      const todayItems = scheduleItems
        .filter((item) => item.isEnabled && item.days.includes(currentDay))
        .sort((a, b) => a.time.localeCompare(b.time));

      // Find Next Bell Item
      const upcomingItem = todayItems.find((item) => item.time > currentTimeStr);
      
      if (upcomingItem) {
        setNextBellItem(upcomingItem);

        // Calculate seconds remaining until next bell
        const [targetH, targetM] = upcomingItem.time.split(':').map(Number);
        const targetDate = new Date(now);
        targetDate.setHours(targetH, targetM, 0, 0);

        const diffMs = targetDate.getTime() - now.getTime();
        setTimeRemainingSeconds(Math.max(0, Math.floor(diffMs / 1000)));
      } else {
        setNextBellItem(null);
        setTimeRemainingSeconds(null);
      }

      // Check Active Bell Period
      const currentActive = todayItems
        .filter((item) => item.time <= currentTimeStr)
        .pop();
      setActiveBellItem(currentActive || null);

      // AUTOMATIC BELL TRIGGER LOGIC
      if (settings.isAutoPlayEnabled && secondsNum === 0) {
        const matchingBell = todayItems.find((item) => item.time === currentTimeStr);

        if (matchingBell) {
          const triggerKey = `${matchingBell.id}-${dateStr}-${currentTimeStr}`;

          if (lastTriggeredRef.current !== triggerKey) {
            lastTriggeredRef.current = triggerKey;

            // Trigger full bell sequence (Chime + Speech - Language Mode ID / EN / Bilingual)
            playFullBellSequence(
              matchingBell.tone,
              matchingBell.announcementText,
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
              },
              matchingBell.announcementTextEn,
              matchingBell.languageMode,
              matchingBell.repeatChimeCount,
              matchingBell.time
            );

            // Log activity
            addLog(
              matchingBell.title,
              matchingBell.tone,
              matchingBell.announcementText,
              matchingBell.type,
              'auto'
            );
          }
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [scheduleItems, settings]);

  return (
    <div
      onClick={() => {
        if (!isAudioInitialized) handleInitAudio();
      }}
      className={`min-h-screen transition-colors duration-300 font-sans ${
        theme === 'dark' ? 'bg-[#0f172a] text-slate-100' : 'bg-[#f1f5f9] text-slate-900'
      }`}
    >
      {/* Top Admin Navigation Header (Matching School Management Portal style) */}
      <header className="bg-[#1e293b] text-white border-b border-slate-700/80 sticky top-0 z-40 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          {/* Brand & School Name */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-cyan-400 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 font-black text-sm">
              <Bell className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-sm tracking-tight text-white flex items-center gap-2">
                <span>{settings.schoolName || 'SMA / SMK Negeri 1'}</span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-cyan-500 text-white uppercase tracking-wider hidden sm:inline-block">
                  SIM Bel PRO
                </span>
              </span>
              <span className="text-[11px] text-slate-400 font-medium hidden md:block">
                Dashboard &rsaquo; Control Panel &rsaquo; Sistem Bel Sekolah Otomatis WIB
              </span>
            </div>
          </div>

          {/* Right Profile & Quick Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Operator Nadine Profile Badge */}
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-800/80 border border-slate-700 text-xs text-slate-200">
              <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center font-bold text-[10px] text-white">
                ON
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <div className="font-bold text-[11px] text-white">Operator Nadine</div>
                <div className="text-[9px] text-emerald-400 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Admin Bel Online
                </div>
              </div>
            </div>

            {/* Print Button */}
            <button
              onClick={() => setIsPrintOpen(true)}
              title="Cetak Jadwal Bel"
              className="p-2 sm:px-3 sm:py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition-all"
            >
              <Printer className="w-4 h-4 text-cyan-400" />
              <span className="hidden md:inline">Cetak Jadwal</span>
            </button>

            {/* Audio Settings Button */}
            <button
              onClick={() => setIsSettingsOpen(true)}
              title="Pengaturan Suara & Audio"
              className="p-2 sm:px-3 sm:py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/30"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">Pengaturan Suara</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Top Announcement Marquee */}
        <RunningTextBar
          runningText={settings.runningText}
          onUpdateRunningText={(text) => setSettings({ ...settings, runningText: text })}
          theme={theme}
        />

        {/* Primary Clock & Live Status Header */}
        <HeaderClock
          settings={settings}
          onUpdateSettings={(newSet) => setSettings({ ...settings, ...newSet })}
          nextBellItem={nextBellItem}
          timeRemainingSeconds={timeRemainingSeconds}
          activeBellItem={activeBellItem}
          onAudioInitClick={handleInitAudio}
          isAudioInitialized={isAudioInitialized}
          theme={theme}
          onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        />

        {/* Dynamic Colorful Metric Stat Cards (Cyan, Emerald, Amber, Rose, Indigo, Purple, Teal, Orange) */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <LayoutDashboard className="w-4 h-4 text-indigo-500" />
              <span>Ringkasan Metrik &amp; Status Operasional Bel</span>
            </h2>
            <span className="text-xs text-slate-400 font-medium">
              Update Real-Time WIB
            </span>
          </div>

          <MetricStatCards
            settings={settings}
            onUpdateSettings={(newSet) => setSettings({ ...settings, ...newSet })}
            scheduleItems={scheduleItems}
            selectedDay={selectedDay}
            nextBellItem={nextBellItem}
            timeRemainingSeconds={timeRemainingSeconds}
            activeBellItem={activeBellItem}
            logsCount={logs.length}
            onNavigateToTab={(tab) => {
              if (tab === 'schedule') setActiveTab('schedule');
              if (tab === 'manual') setActiveTab('manual');
              if (tab === 'logs') setActiveTab('logs');
              if (tab === 'calendar') setActiveTab('calendar');
            }}
            onOpenAudioSettings={() => setIsSettingsOpen(true)}
            onSpeakTime={handleSpeakCurrentTime}
          />
        </div>

        {/* Multi-Tab Workspace Navigation */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
              activeTab === 'dashboard'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard Lengkap</span>
          </button>

          <button
            onClick={() => setActiveTab('schedule')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
              activeTab === 'schedule'
                ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Manajemen Jadwal Bel</span>
          </button>

          <button
            onClick={() => setActiveTab('manual')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
              activeTab === 'manual'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Radio className="w-4 h-4" />
            <span>Konsol Operator &amp; Sound Pad</span>
          </button>

          <button
            onClick={() => setActiveTab('calendar')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
              activeTab === 'calendar'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Kalender Akademik</span>
          </button>

          <button
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
              activeTab === 'logs'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Riwayat Bel ({logs.length})</span>
          </button>
        </div>

        {/* Tab Content Rendering */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Top Row: Operator Manual Pad & Academic Calendar Matrix */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7">
                <ManualSoundPad
                  settings={settings}
                  onLogBell={(title, tone, text, type) => addLog(title, tone, text, type, 'manual')}
                  theme={theme}
                />
              </div>
              <div className="lg:col-span-5">
                <AcademicCalendarWidget
                  selectedDay={selectedDay}
                  onSelectDay={(day) => setSelectedDay(day)}
                  scheduleItems={scheduleItems}
                  theme={theme}
                />
              </div>
            </div>

            {/* Schedule Manager Table */}
            <ScheduleManager
              scheduleItems={scheduleItems}
              onUpdateScheduleItems={(items) => handleUpdateScheduleItems(items, false)}
              presets={DEFAULT_PRESETS}
              activePresetId={settings.activePresetId}
              onSelectPreset={handleSelectPreset}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              volume={settings.volume}
              voiceEngine={settings.voiceEngine}
              aiVoicePreset={settings.aiVoicePreset}
              paAcousticEffect={settings.paAcousticEffect}
              paReverbWet={settings.paReverbWet}
              selectedVoiceName={settings.selectedVoiceName}
              selectedVoiceNameId={settings.selectedVoiceNameId}
              selectedVoiceNameEn={settings.selectedVoiceNameEn}
              voiceSpeed={settings.voiceSpeed}
              voiceSpeedId={settings.voiceSpeedId}
              voiceSpeedEn={settings.voiceSpeedEn}
              voicePitch={settings.voicePitch}
              voiceGender={settings.voiceGender}
              repeatChimeCount={settings.repeatChimeCount}
              languageMode={settings.languageMode}
              announcerStyle={settings.announcerStyle}
              enablePagingChime={settings.enablePagingChime}
              includeTimeToAnnouncement={settings.includeTimeToAnnouncement}
              timeAnnouncementDelaySeconds={settings.timeAnnouncementDelaySeconds}
              theme={theme}
            />

            {/* Activity Log */}
            <ActivityLog
              logs={logs}
              onClearLogs={() => setLogs([])}
              theme={theme}
            />
          </div>
        )}

        {activeTab === 'schedule' && (
          <div className="space-y-6">
            <ScheduleManager
              scheduleItems={scheduleItems}
              onUpdateScheduleItems={(items) => handleUpdateScheduleItems(items, false)}
              presets={DEFAULT_PRESETS}
              activePresetId={settings.activePresetId}
              onSelectPreset={handleSelectPreset}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              volume={settings.volume}
              voiceEngine={settings.voiceEngine}
              aiVoicePreset={settings.aiVoicePreset}
              paAcousticEffect={settings.paAcousticEffect}
              paReverbWet={settings.paReverbWet}
              selectedVoiceName={settings.selectedVoiceName}
              selectedVoiceNameId={settings.selectedVoiceNameId}
              selectedVoiceNameEn={settings.selectedVoiceNameEn}
              voiceSpeed={settings.voiceSpeed}
              voiceSpeedId={settings.voiceSpeedId}
              voiceSpeedEn={settings.voiceSpeedEn}
              voicePitch={settings.voicePitch}
              voiceGender={settings.voiceGender}
              repeatChimeCount={settings.repeatChimeCount}
              languageMode={settings.languageMode}
              announcerStyle={settings.announcerStyle}
              enablePagingChime={settings.enablePagingChime}
              includeTimeToAnnouncement={settings.includeTimeToAnnouncement}
              timeAnnouncementDelaySeconds={settings.timeAnnouncementDelaySeconds}
              theme={theme}
            />
          </div>
        )}

        {activeTab === 'manual' && (
          <div className="space-y-6">
            <ManualSoundPad
              settings={settings}
              onLogBell={(title, tone, text, type) => addLog(title, tone, text, type, 'manual')}
              theme={theme}
            />
          </div>
        )}

        {activeTab === 'calendar' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6">
                <AcademicCalendarWidget
                  selectedDay={selectedDay}
                  onSelectDay={(day) => setSelectedDay(day)}
                  scheduleItems={scheduleItems}
                  theme={theme}
                />
              </div>
              <div className="lg:col-span-6">
                <ScheduleManager
                  scheduleItems={scheduleItems}
                  onUpdateScheduleItems={(items) => handleUpdateScheduleItems(items, false)}
                  presets={DEFAULT_PRESETS}
                  activePresetId={settings.activePresetId}
                  onSelectPreset={handleSelectPreset}
                  selectedDay={selectedDay}
                  onSelectDay={setSelectedDay}
                  volume={settings.volume}
                  voiceEngine={settings.voiceEngine}
                  aiVoicePreset={settings.aiVoicePreset}
                  paAcousticEffect={settings.paAcousticEffect}
                  paReverbWet={settings.paReverbWet}
                  selectedVoiceName={settings.selectedVoiceName}
                  selectedVoiceNameId={settings.selectedVoiceNameId}
                  selectedVoiceNameEn={settings.selectedVoiceNameEn}
                  voiceSpeed={settings.voiceSpeed}
                  voiceSpeedId={settings.voiceSpeedId}
                  voiceSpeedEn={settings.voiceSpeedEn}
                  voicePitch={settings.voicePitch}
                  voiceGender={settings.voiceGender}
                  repeatChimeCount={settings.repeatChimeCount}
                  languageMode={settings.languageMode}
                  announcerStyle={settings.announcerStyle}
                  enablePagingChime={settings.enablePagingChime}
                  includeTimeToAnnouncement={settings.includeTimeToAnnouncement}
                  timeAnnouncementDelaySeconds={settings.timeAnnouncementDelaySeconds}
                  theme={theme}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="space-y-6">
            <ActivityLog
              logs={logs}
              onClearLogs={() => setLogs([])}
              theme={theme}
            />
          </div>
        )}

        {/* Footer info */}
        <footer className="text-center text-xs text-slate-500 py-6 border-t border-slate-200 dark:border-slate-800 space-y-1">
          <p className="font-semibold text-slate-600 dark:text-slate-400">
            © {new Date().getFullYear()} {settings.schoolName || 'SMA / SMK Negeri 1'} — Sistem Bel Sekolah Otomatis Berbasis Audio Synthesizer &amp; Indonesian PA Text-To-Speech
          </p>
          <p className="text-[11px] text-slate-400">
            Waktu Standar Indonesia (WIB) &bull; Mode Bilingual English-Indonesian &bull; Status Operator Online
          </p>
        </footer>
      </div>

      {/* Audio Settings Modal */}
      <AudioSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={(newSet) => setSettings({ ...settings, ...newSet })}
        theme={theme}
      />

      {/* Printable Schedule View Modal */}
      <PrintScheduleView
        isOpen={isPrintOpen}
        onClose={() => setIsPrintOpen(false)}
        scheduleItems={scheduleItems}
        settings={settings}
      />
    </div>
  );
}

