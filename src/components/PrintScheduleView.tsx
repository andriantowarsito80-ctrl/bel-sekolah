import React from 'react';
import { Printer, X, School, Calendar, Clock } from 'lucide-react';
import { BellScheduleItem, DayOfWeek, AppSettings } from '../types';

interface PrintScheduleViewProps {
  isOpen: boolean;
  onClose: () => void;
  scheduleItems: BellScheduleItem[];
  settings: AppSettings;
}

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const PrintScheduleView: React.FC<PrintScheduleViewProps> = ({
  isOpen,
  onClose,
  scheduleItems,
  settings,
}) => {
  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const daysToDisplay: DayOfWeek[] = [1, 2, 3, 4, 5, 6]; // Senin - Sabtu

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="w-full max-w-4xl bg-white text-slate-900 p-8 rounded-2xl shadow-2xl my-8 relative">
        {/* Top Control Bar (Hidden when printing) */}
        <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-200 print:hidden">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-800">Cetak Jadwal Bel Sekolah</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Sekarang (Print)</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Area */}
        <div className="space-y-6 print:p-0">
          {/* Official Letterhead Header */}
          <div className="text-center border-b-2 border-slate-900 pb-4">
            <h1 className="text-2xl font-black uppercase tracking-wide text-slate-900">
              {settings.schoolName || 'SMA / SMK NEGERI 1'}
            </h1>
            <p className="text-sm font-semibold text-slate-600 mt-1">
              JADWAL WAKTU BEL BERDERING & KEGIATAN PEMBELAJARAN
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Tahun Ajaran 2026/2027 — Berlaku Efektif Mulai Hari Ini
            </p>
          </div>

          {/* Timetable Grids */}
          <div className="space-y-6">
            {daysToDisplay.map((dayNum) => {
              const dayItems = scheduleItems
                .filter((i) => i.days.includes(dayNum))
                .sort((a, b) => a.time.localeCompare(b.time));

              if (dayItems.length === 0) return null;

              return (
                <div key={dayNum} className="border border-slate-300 rounded-lg overflow-hidden">
                  <div className="bg-slate-800 text-white font-bold px-4 py-2 text-sm uppercase flex justify-between">
                    <span>HARI {DAY_NAMES[dayNum].toUpperCase()}</span>
                    <span className="text-xs text-slate-300 font-normal">{dayItems.length} Kegiatan</span>
                  </div>

                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold uppercase">
                        <th className="p-2.5 border-r border-slate-300 w-24">Waktu</th>
                        <th className="p-2.5 border-r border-slate-300">Kegiatan / Jam Pelajaran</th>
                        <th className="p-2.5 border-r border-slate-300 w-32">Kategori</th>
                        <th className="p-2.5">Pengumuman Suara</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dayItems.map((item, index) => (
                        <tr
                          key={item.id}
                          className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50'}
                        >
                          <td className="p-2.5 border-t border-r border-slate-200 font-mono font-bold text-slate-800">
                            {item.time} WIB
                          </td>
                          <td className="p-2.5 border-t border-r border-slate-200 font-bold text-slate-800">
                            {item.title}
                          </td>
                          <td className="p-2.5 border-t border-r border-slate-200 capitalize font-medium text-slate-600">
                            {item.type}
                          </td>
                          <td className="p-2.5 border-t border-slate-200 italic text-slate-600">
                            {item.announcementText || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>

          {/* Footer Approval Signature Block */}
          <div className="pt-8 grid grid-cols-2 text-center text-xs text-slate-700 mt-12">
            <div>
              <p>Mengetahui,</p>
              <p className="font-bold mt-1">Kepala Sekolah</p>
              <div className="h-16"></div>
              <p className="font-bold underline">_________________________</p>
              <p className="text-[10px]">NIP. 19780101 200501 1 001</p>
            </div>
            <div>
              <p>Diperiksa Oleh,</p>
              <p className="font-bold mt-1">Wakil Kepala Kurikulum</p>
              <div className="h-16"></div>
              <p className="font-bold underline">_________________________</p>
              <p className="text-[10px]">NIP. 19820512 200802 2 003</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
