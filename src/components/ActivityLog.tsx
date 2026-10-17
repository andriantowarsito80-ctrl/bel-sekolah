import React from 'react';
import { History, Trash2, CheckCircle2, Clock, Volume2, Sparkles } from 'lucide-react';
import { BellLog } from '../types';

interface ActivityLogProps {
  logs: BellLog[];
  onClearLogs: () => void;
  theme: 'dark' | 'light';
}

export const ActivityLog: React.FC<ActivityLogProps> = ({ logs, onClearLogs, theme }) => {
  return (
    <div className={`p-6 rounded-2xl border transition-colors duration-300 ${
      theme === 'dark' ? 'bg-slate-900/90 border-slate-800 text-white shadow-xl' : 'bg-white border-slate-200/80 text-slate-900 shadow-sm'
    }`}>
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200/60 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Riwayat Bel Berdering Hari Ini</h2>
        </div>
        {logs.length > 0 && (
          <button
            onClick={onClearLogs}
            className="text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400 flex items-center gap-1 font-semibold transition-all"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Bersihkan Riwayat</span>
          </button>
        )}
      </div>

      {logs.length === 0 ? (
        <div className="py-8 text-center text-slate-500">
          <Clock className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-xs font-semibold">Belum ada catatan bel berdering hari ini.</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {logs.map((log) => (
            <div
              key={log.id}
              className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                theme === 'dark' ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </span>
                <div>
                  <div className="font-bold text-slate-800 dark:text-white flex items-center gap-2">
                    <span>{log.title}</span>
                    <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold uppercase ${
                      log.triggeredBy === 'auto'
                        ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                        : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    }`}>
                      {log.triggeredBy === 'auto' ? 'Otomatis' : 'Manual'}
                    </span>
                  </div>
                  {log.announcementText && (
                    <div className="text-slate-400 text-[11px] italic truncate max-w-xs sm:max-w-md">
                      &ldquo;{log.announcementText}&rdquo;
                    </div>
                  )}
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="font-mono font-bold text-indigo-400 text-xs">{log.timeString}</div>
                <div className="text-[10px] text-slate-500 uppercase">{log.tone}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
