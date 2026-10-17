import React from 'react';
import { 
  Calendar, 
  Bell, 
  Clock, 
  AlertTriangle, 
  Globe, 
  Mic, 
  Activity, 
  Volume1, 
  ArrowRight,
  Sparkles,
  Radio,
  CheckCircle2,
  Hourglass
} from 'lucide-react';
import { AppSettings, BellScheduleItem, DayOfWeek } from '../types';

interface MetricStatCardsProps {
  settings: AppSettings;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  scheduleItems: BellScheduleItem[];
  selectedDay: DayOfWeek;
  nextBellItem: BellScheduleItem | null;
  timeRemainingSeconds: number | null;
  activeBellItem: BellScheduleItem | null;
  logsCount: number;
  onNavigateToTab: (tab: string) => void;
  onOpenAudioSettings: () => void;
  onSpeakTime: () => void;
}

export const MetricStatCards: React.FC<MetricStatCardsProps> = ({
  settings,
  onUpdateSettings,
  scheduleItems,
  selectedDay,
  nextBellItem,
  timeRemainingSeconds,
  activeBellItem,
  logsCount,
  onNavigateToTab,
  onOpenAudioSettings,
  onSpeakTime,
}) => {
  // Count active bells for today
  const activeTodayCount = scheduleItems.filter(
    (item) => item.isEnabled && item.days.includes(selectedDay)
  ).length;

  const formatCountdown = (totalSeconds: number | null) => {
    if (totalSeconds === null || totalSeconds < 0) return '00:00';
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  const announcerStyleLabels: Record<string, string> = {
    formal: 'Penyiar Resmi',
    airport: 'Penyiar Bandara',
    radio: 'Penyiar Radio',
    gentle: 'Penyiar Ramah',
    custom: 'Suara Kustom',
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. CYAN CARD: Total Jadwal Aktif */}
      <div className="bg-[#00c0ef] text-white rounded-2xl shadow-md overflow-hidden relative group hover:shadow-lg transition-all flex flex-col justify-between">
        <div className="p-5 flex justify-between items-start">
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-black font-mono tracking-tight">
              {activeTodayCount}
            </div>
            <div className="text-xs uppercase font-bold tracking-wider opacity-90">
              Jadwal Bel Aktif
            </div>
            <div className="text-[11px] opacity-80 line-clamp-1">
              Hari ini ({['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][selectedDay]})
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 backdrop-blur-sm group-hover:scale-110 transition-transform">
            <Calendar className="w-6 h-6 text-white" />
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigateToTab('schedule')}
          className="w-full py-2 px-5 bg-black/15 hover:bg-black/25 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border-t border-white/10"
        >
          <span>Kelola Jadwal Bel</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* 2. GREEN CARD: Status Bel Otomatis */}
      <div className={`text-white rounded-2xl shadow-md overflow-hidden relative group hover:shadow-lg transition-all flex flex-col justify-between ${
        settings.isAutoPlayEnabled ? 'bg-[#00a65a]' : 'bg-slate-700'
      }`}>
        <div className="p-5 flex justify-between items-start">
          <div className="space-y-1">
            <div className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2">
              {settings.isAutoPlayEnabled ? 'AKTIF' : 'JEDA'}
              {settings.isAutoPlayEnabled && (
                <span className="w-3 h-3 rounded-full bg-white animate-ping" />
              )}
            </div>
            <div className="text-xs uppercase font-bold tracking-wider opacity-90">
              Status Bel Otomatis
            </div>
            <div className="text-[11px] opacity-80 line-clamp-1">
              {settings.isAutoPlayEnabled ? 'Sinkron WIB & Siaga Bunyi' : 'Bel otomatis dimatikan'}
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 backdrop-blur-sm group-hover:scale-110 transition-transform">
            <Radio className="w-6 h-6 text-white" />
          </div>
        </div>
        <button
          type="button"
          onClick={() => onUpdateSettings({ isAutoPlayEnabled: !settings.isAutoPlayEnabled })}
          className="w-full py-2 px-5 bg-black/15 hover:bg-black/25 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border-t border-white/10"
        >
          <span>{settings.isAutoPlayEnabled ? 'Jeda Otomatis' : 'Aktifkan Otomatis'}</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* 3. ORANGE/AMBER CARD: Jadwal Bel Berikutnya */}
      <div className="bg-[#f39c12] text-white rounded-2xl shadow-md overflow-hidden relative group hover:shadow-lg transition-all flex flex-col justify-between">
        <div className="p-5 flex justify-between items-start">
          <div className="space-y-1">
            <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight">
              {nextBellItem ? `${nextBellItem.time} WIB` : 'Selesai'}
            </div>
            <div className="text-xs uppercase font-bold tracking-wider opacity-90">
              Bel Berikutnya
            </div>
            <div className="text-[11px] opacity-90 font-medium truncate max-w-[170px] sm:max-w-[200px]">
              {nextBellItem ? nextBellItem.title : 'Semua jadwal hari ini selesai'}
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 backdrop-blur-sm group-hover:scale-110 transition-transform">
            <Clock className="w-6 h-6 text-white" />
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigateToTab('schedule')}
          className="w-full py-2 px-5 bg-black/15 hover:bg-black/25 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border-t border-white/10"
        >
          <span>Lihat Urutan Bel</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* 4. RED/CRIMSON CARD: Hitung Mundur Bel */}
      <div className="bg-[#dd4b39] text-white rounded-2xl shadow-md overflow-hidden relative group hover:shadow-lg transition-all flex flex-col justify-between">
        <div className="p-5 flex justify-between items-start">
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-black font-mono tracking-tight">
              {formatCountdown(timeRemainingSeconds)}
            </div>
            <div className="text-xs uppercase font-bold tracking-wider opacity-90">
              Hitung Mundur Bel
            </div>
            <div className="text-[11px] opacity-80 line-clamp-1">
              {timeRemainingSeconds !== null ? 'Waktu tersisa menuju bel berikutnya' : 'Standby / Hari Baru'}
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 backdrop-blur-sm group-hover:scale-110 transition-transform">
            <Hourglass className="w-6 h-6 text-white animate-spin-slow" />
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigateToTab('manual')}
          className="w-full py-2 px-5 bg-black/15 hover:bg-black/25 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border-t border-white/10"
        >
          <span>Bunyikan Manual</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* 5. INDIGO CARD: Mode Bahasa Narator */}
      <div className="bg-indigo-600 text-white rounded-2xl shadow-md overflow-hidden relative group hover:shadow-lg transition-all flex flex-col justify-between">
        <div className="p-5 flex justify-between items-start">
          <div className="space-y-1">
            <div className="text-xl sm:text-2xl font-black tracking-tight uppercase">
              {settings.languageMode === 'bilingual' ? 'Bilingual (ID/EN)' : settings.languageMode === 'id' ? 'Bahasa Indonesia' : 'English Only'}
            </div>
            <div className="text-xs uppercase font-bold tracking-wider opacity-90">
              Bahasa Narator
            </div>
            <div className="text-[11px] opacity-80 line-clamp-1">
              Pengumuman dwibahasa otomatis
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 backdrop-blur-sm group-hover:scale-110 transition-transform">
            <Globe className="w-6 h-6 text-white" />
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAudioSettings}
          className="w-full py-2 px-5 bg-black/15 hover:bg-black/25 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border-t border-white/10"
        >
          <span>Atur Bahasa Suara</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* 6. PURPLE CARD: Karakter Suara Announcer */}
      <div className="bg-purple-600 text-white rounded-2xl shadow-md overflow-hidden relative group hover:shadow-lg transition-all flex flex-col justify-between">
        <div className="p-5 flex justify-between items-start">
          <div className="space-y-1">
            <div className="text-xl sm:text-2xl font-black tracking-tight">
              {announcerStyleLabels[settings.announcerStyle || 'formal'] || 'Penyiar Resmi'}
            </div>
            <div className="text-xs uppercase font-bold tracking-wider opacity-90">
              Gaya Karakter Voice
            </div>
            <div className="text-[11px] opacity-80 line-clamp-1">
              {settings.enablePagingChime !== false ? 'Paging Chime Aktif' : 'Tanpa Paging Chime'}
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 backdrop-blur-sm group-hover:scale-110 transition-transform">
            <Mic className="w-6 h-6 text-white" />
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAudioSettings}
          className="w-full py-2 px-5 bg-black/15 hover:bg-black/25 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border-t border-white/10"
        >
          <span>Ganti Karakter Voice</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* 7. TEAL CARD: Riwayat Log */}
      <div className="bg-teal-600 text-white rounded-2xl shadow-md overflow-hidden relative group hover:shadow-lg transition-all flex flex-col justify-between">
        <div className="p-5 flex justify-between items-start">
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-black font-mono tracking-tight">
              {logsCount}
            </div>
            <div className="text-xs uppercase font-bold tracking-wider opacity-90">
              Riwayat Bunyi Hari Ini
            </div>
            <div className="text-[11px] opacity-80 line-clamp-1">
              Catatan bel & pengumuman
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 backdrop-blur-sm group-hover:scale-110 transition-transform">
            <Activity className="w-6 h-6 text-white" />
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigateToTab('logs')}
          className="w-full py-2 px-5 bg-black/15 hover:bg-black/25 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border-t border-white/10"
        >
          <span>Buka Log Riwayat</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* 8. ORANGE CARD: Ucapkan Waktu Real-Time */}
      <div className="bg-orange-500 text-white rounded-2xl shadow-md overflow-hidden relative group hover:shadow-lg transition-all flex flex-col justify-between">
        <div className="p-5 flex justify-between items-start">
          <div className="space-y-1">
            <div className="text-xl sm:text-2xl font-black tracking-tight">
              Waktu Otomatis
            </div>
            <div className="text-xs uppercase font-bold tracking-wider opacity-90">
              Pemberitahuan Waktu
            </div>
            <div className="text-[11px] opacity-80 line-clamp-1">
              {settings.includeTimeToAnnouncement !== false ? `Aktif (Jeda ${(settings.timeAnnouncementDelaySeconds ?? 2.0).toFixed(1)}s)` : 'Non-aktif'}
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 backdrop-blur-sm group-hover:scale-110 transition-transform">
            <Volume1 className="w-6 h-6 text-white" />
          </div>
        </div>
        <button
          type="button"
          onClick={onSpeakTime}
          className="w-full py-2 px-5 bg-black/15 hover:bg-black/25 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border-t border-white/10"
        >
          <span>Ucapkan Waktu Sekarang</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>
    </div>
  );
};
