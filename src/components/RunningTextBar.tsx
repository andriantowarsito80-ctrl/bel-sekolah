import React, { useState } from 'react';
import { Megaphone, Edit3, Check, X } from 'lucide-react';

interface RunningTextBarProps {
  runningText: string;
  onUpdateRunningText: (text: string) => void;
  theme: 'dark' | 'light';
}

export const RunningTextBar: React.FC<RunningTextBarProps> = ({
  runningText,
  onUpdateRunningText,
  theme,
}) => {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [inputText, setInputText] = useState<string>(runningText);

  const handleSave = () => {
    onUpdateRunningText(inputText);
    setIsEditing(false);
  };

  return (
    <div className={`rounded-xl border p-2.5 flex items-center gap-3 overflow-hidden transition-colors ${
      theme === 'dark' ? 'bg-indigo-950/40 border-indigo-900/60 text-indigo-200' : 'bg-indigo-50 border-indigo-100 text-indigo-900'
    }`}>
      {/* Icon Badge */}
      <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-600 text-white font-bold text-xs uppercase tracking-wider shrink-0 shadow-sm">
        <Megaphone className="w-3.5 h-3.5 animate-bounce" />
        <span>Info Sekolah</span>
      </div>

      {/* Marquee Content or Edit Mode */}
      {isEditing ? (
        <div className="flex-1 flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            className="flex-1 bg-slate-900 text-white px-3 py-1 text-xs rounded-lg border border-indigo-500 outline-none"
            placeholder="Tulis running text pengumuman sekolah..."
          />
          <button
            onClick={handleSave}
            className="p-1 rounded bg-emerald-600 text-white text-xs hover:bg-emerald-500"
          >
            <Check className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsEditing(false)}
            className="p-1 rounded bg-slate-700 text-slate-300 text-xs hover:bg-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-hidden relative">
          <div className="whitespace-nowrap animate-marquee inline-block font-semibold text-xs tracking-wide">
            {runningText || 'Selamat Datang di Sistem Bel Sekolah Otomatis — Budayakan Senyum, Salam, Sapa, dan Disiplin Waktu!'}
          </div>
        </div>
      )}

      {/* Edit Trigger */}
      {!isEditing && (
        <button
          onClick={() => {
            setInputText(runningText);
            setIsEditing(true);
          }}
          title="Edit Running Text"
          className="p-1.5 rounded-lg hover:bg-indigo-500/20 text-indigo-400 shrink-0 transition-all"
        >
          <Edit3 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
