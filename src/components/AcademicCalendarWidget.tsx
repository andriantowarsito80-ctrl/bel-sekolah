import React, { useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, BookOpen, Award, Sparkles, CheckCircle2 } from 'lucide-react';
import { BellScheduleItem, DayOfWeek } from '../types';

interface AcademicCalendarWidgetProps {
  selectedDay: DayOfWeek;
  onSelectDay: (day: DayOfWeek) => void;
  scheduleItems: BellScheduleItem[];
  theme: 'dark' | 'light';
}

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export const AcademicCalendarWidget: React.FC<AcademicCalendarWidgetProps> = ({
  selectedDay,
  onSelectDay,
  scheduleItems,
  theme,
}) => {
  const [currentDate, setCurrentDate] = useState<Date>(new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

  // Calendar cells
  const blanks = Array.from({ length: firstDayOfMonth }, (_, i) => i);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // Agenda list sample for school calendar
  const schoolAgendas = [
    { date: 'Senin - Kamis', title: 'Kegiatan Belajar Mengajar (KBM Reguler)', tag: 'KBM', color: 'bg-emerald-500 text-white' },
    { date: 'Jumat Pagi', title: 'Senam Pagi, Krida & Sholat Jumat Berjamaah', tag: 'Imtaq', color: 'bg-indigo-500 text-white' },
    { date: 'Sabtu', title: 'Kegiatan Ekstrakurikuler & Pengembangan Bakat', tag: 'Ekskul', color: 'bg-amber-500 text-white' },
    { date: 'Minggu', title: 'Hari Libur Akhir Pekan', tag: 'Libur', color: 'bg-rose-500 text-white' },
  ];

  return (
    <div className={`rounded-2xl border transition-all overflow-hidden ${
      theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
    }`}>
      {/* Header bar styled like admin panel */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-3 text-white flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-sm">
          <CalendarIcon className="w-5 h-5" />
          <span>Kalender Akademik & Agenda Sekolah</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={handlePrevMonth}
            className="p-1 rounded-lg hover:bg-white/20 transition-all text-white"
            title="Bulan Sebelumnya"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold px-2 py-0.5 rounded bg-white/20">
            {MONTH_NAMES[month]} {year}
          </span>
          <button
            onClick={handleNextMonth}
            className="p-1 rounded-lg hover:bg-white/20 transition-all text-white"
            title="Bulan Berikutnya"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-5 space-y-4">
        {/* Calendar Grid */}
        <div>
          <div className="grid grid-cols-7 gap-1 text-center mb-2">
            {DAY_LABELS.map((dayLabel, idx) => (
              <div
                key={dayLabel}
                className={`text-[11px] font-bold py-1 ${
                  idx === 0 ? 'text-rose-500' : idx === 5 ? 'text-emerald-500' : 'text-slate-400'
                }`}
              >
                {dayLabel}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {blanks.map((blank) => (
              <div key={`blank-${blank}`} className="h-8" />
            ))}

            {days.map((d) => {
              const dateObj = new Date(year, month, d);
              const dayOfWeek = dateObj.getDay() as DayOfWeek;
              const isTodayDate = isCurrentMonth && today.getDate() === d;
              const isSelectedDay = selectedDay === dayOfWeek;
              const hasBells = scheduleItems.some((item) => item.isEnabled && item.days.includes(dayOfWeek));

              return (
                <button
                  key={`day-${d}`}
                  onClick={() => onSelectDay(dayOfWeek)}
                  className={`h-8 rounded-lg text-xs font-bold flex flex-col items-center justify-center relative transition-all ${
                    isTodayDate
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                      : isSelectedDay
                      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/40 font-black'
                      : dayOfWeek === 0
                      ? 'text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{d}</span>
                  {hasBells && !isTodayDate && (
                    <span className="w-1 h-1 rounded-full bg-emerald-500 absolute bottom-1" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Agenda Cards */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
            <span>Keterangan Jadwal & Agenda</span>
          </div>

          <div className="space-y-1.5">
            {schoolAgendas.map((agenda, i) => (
              <div
                key={i}
                className={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition-all ${
                  theme === 'dark' ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${agenda.color}`}>
                    {agenda.tag}
                  </span>
                  <div>
                    <div className="font-bold text-slate-800 dark:text-slate-100">{agenda.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{agenda.date}</div>
                  </div>
                </div>
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
