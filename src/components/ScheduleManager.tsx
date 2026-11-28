import React, { useState } from 'react';
import { Calendar, Plus, Edit2, Trash2, Download, Upload, Check, X, Clock, Play, Volume2, Copy, FileText, Filter, Tag, FileSpreadsheet, HelpCircle, FileCheck, AlertTriangle, Globe } from 'lucide-react';
import { BellScheduleItem, DayOfWeek, SoundTone, BellType, SchedulePreset, LanguageMode, AnnouncerStyle, VoiceGenderPreference, VoiceEngineType, AiVoicePreset } from '../types';
import { triggerTone, speakAnnouncement, playFullBellSequence } from '../utils/audioSynthesizer';

interface ScheduleManagerProps {
  scheduleItems: BellScheduleItem[];
  onUpdateScheduleItems: (items: BellScheduleItem[]) => void;
  presets: SchedulePreset[];
  activePresetId: string;
  onSelectPreset: (presetId: string) => void;
  selectedDay: DayOfWeek;
  onSelectDay: (day: DayOfWeek) => void;
  volume: number;
  voiceEngine?: VoiceEngineType;
  aiVoicePreset?: AiVoicePreset;
  paAcousticEffect?: boolean;
  paReverbWet?: number;
  selectedVoiceName: string;
  selectedVoiceNameId?: string;
  selectedVoiceNameEn?: string;
  voiceSpeed: number;
  voiceSpeedId?: number;
  voiceSpeedEn?: number;
  voicePitch: number;
  voiceGender?: VoiceGenderPreference;
  repeatChimeCount?: number;
  languageMode?: LanguageMode;
  announcerStyle?: AnnouncerStyle;
  enablePagingChime?: boolean;
  includeTimeToAnnouncement?: boolean;
  timeAnnouncementDelaySeconds?: number;
  theme: 'dark' | 'light';
}

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const ScheduleManager: React.FC<ScheduleManagerProps> = ({
  scheduleItems,
  onUpdateScheduleItems,
  presets,
  activePresetId,
  onSelectPreset,
  selectedDay,
  onSelectDay,
  volume,
  voiceEngine,
  aiVoicePreset,
  paAcousticEffect,
  paReverbWet,
  selectedVoiceName,
  selectedVoiceNameId,
  selectedVoiceNameEn,
  voiceSpeed,
  voiceSpeedId,
  voiceSpeedEn,
  voicePitch,
  voiceGender,
  repeatChimeCount = 1,
  languageMode = 'bilingual',
  announcerStyle,
  enablePagingChime,
  includeTimeToAnnouncement,
  timeAnnouncementDelaySeconds,
  theme,
}) => {
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<BellScheduleItem | null>(null);
  const [isTemplateGuideOpen, setIsTemplateGuideOpen] = useState<boolean>(false);
  const [isConfirmClearOpen, setIsConfirmClearOpen] = useState<boolean>(false);
  const [itemToDelete, setItemToDelete] = useState<BellScheduleItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 3500);
  };

  // Clear all schedule items action
  const handleClearAllSchedules = () => {
    onUpdateScheduleItems([]);
    setIsConfirmClearOpen(false);
    showToast('Seluruh jadwal bel telah berhasil dikosongkan.');
  };

  // Confirm delete single item action
  const handleConfirmDeleteSingleItem = () => {
    if (!itemToDelete) return;
    const updated = scheduleItems.filter((item) => item.id !== itemToDelete.id);
    onUpdateScheduleItems(updated);
    setItemToDelete(null);
    showToast(`Jadwal "${itemToDelete.title}" (${itemToDelete.time}) berhasil dihapus.`);
  };

  // Download Excel / CSV Template for Bulk Upload (4 Columns: Hari, Jam, Pengumuman_Indonesia, Pengumuman_Inggris separated by Semicolon for Excel compatibility)
  const handleDownloadExcelTemplate = () => {
    const headers = ['Hari', 'Jam', 'Pengumuman_Indonesia', 'Pengumuman_Inggris'];
    const sampleRows = [
      ['Senin', '06:45', 'Upacara Bendera Hari Senin dan Persiapan Pembelajaran', 'Monday Flag Ceremony and Learning Preparation'],
      ['Senin', '07:15', 'Saatnya jam pelajaran pertama hari Senin dimulai', 'The first lesson on Monday is about to begin'],
      ['Selasa', '07:00', 'Saatnya jam pelajaran pertama hari Selasa dimulai', 'The first lesson on Tuesday is about to begin'],
      ['Rabu', '07:00', 'Saatnya jam pelajaran pertama hari Rabu dimulai', 'The first lesson on Wednesday is about to begin'],
      ['Kamis', '07:00', 'Saatnya jam pelajaran pertama hari Kamis dimulai', 'The first lesson on Thursday is about to begin'],
      ['Jumat', '07:00', 'Kegiatan Imtaq dan Senam Pagi Hari Jumat', 'Morning Spiritual Gathering and Exercises on Friday'],
      ['Jumat', '11:30', 'Saatnya istirahat pertama dan persiapan Sholat Jumat', 'First break time and Friday Prayer preparation'],
      ['Sabtu', '07:00', 'Kegiatan Ekstrakurikuler Hari Sabtu', 'Saturday Extracurricular Activities'],
    ];

    // 'sep=;\r\n' tells Microsoft Excel on all locales to separate columns by semicolon automatically
    const csvContent = '\uFEFF' + 'sep=;\r\n' + [
      headers.join(';'),
      ...sampleRows.map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(';'))
    ].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.href = url;
    downloadAnchor.setAttribute('download', 'templat_jadwal_bel_sekolah.csv');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    URL.revokeObjectURL(url);
  };

  const parseCSVToItems = (text: string): BellScheduleItem[] => {
    let lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
    if (lines.length === 0) return [];

    // Strip sep=... header if Excel added it
    if (lines[0].toLowerCase().startsWith('sep=')) {
      lines = lines.slice(1);
    }
    if (lines.length === 0) return [];

    const firstLineLower = lines[0].toLowerCase();
    const startIndex = (firstLineLower.includes('hari') || firstLineLower.includes('jam') || firstLineLower.includes('pengumuman')) ? 1 : 0;
    const items: BellScheduleItem[] = [];

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i];
      // Determine delimiter per line (supports Semicolon, Tab, or Comma)
      let delimiter = ';';
      if (line.includes('\t')) {
        delimiter = '\t';
      } else if (line.includes(';')) {
        delimiter = ';';
      } else if (line.includes(',')) {
        delimiter = ',';
      }
      
      const cells: string[] = [];
      let insideQuote = false;
      let currentCell = '';

      for (let c = 0; c < line.length; c++) {
        const char = line[c];
        if (char === '"') {
          insideQuote = !insideQuote;
        } else if (char === delimiter && !insideQuote) {
          cells.push(currentCell.trim());
          currentCell = '';
        } else {
          currentCell += char;
        }
      }
      cells.push(currentCell.trim());

      if (cells.length < 2) continue;

      let daysStr = '';
      let rawTime = '';
      let announcementText = '';
      let rawAnnouncementTextEn = '';

      // Check column counts:
      // 4 columns: [Hari, Jam, Pengumuman_ID, Pengumuman_EN]
      // 3 columns: [Hari, Jam, Pengumuman_ID]
      // 2 columns: [Jam, Pengumuman_ID]
      if (cells.length >= 4) {
        daysStr = cells[0]?.replace(/"/g, '').trim() || '1,2,3,4,5,6';
        rawTime = cells[1]?.replace(/"/g, '').trim() || '07:00';
        announcementText = cells[2]?.replace(/"/g, '').trim() || '';
        rawAnnouncementTextEn = cells[3]?.replace(/"/g, '').trim() || '';
      } else if (cells.length === 3) {
        daysStr = cells[0]?.replace(/"/g, '').trim() || '1,2,3,4,5,6';
        rawTime = cells[1]?.replace(/"/g, '').trim() || '07:00';
        announcementText = cells[2]?.replace(/"/g, '').trim() || '';
      } else {
        // 2-column fallback (Jam, Pengumuman)
        daysStr = '1,2,3,4,5,6';
        rawTime = cells[0]?.replace(/"/g, '').trim() || '07:00';
        announcementText = cells[1]?.replace(/"/g, '').trim() || '';
      }

      let time = rawTime;
      if (time.length === 4 && time.includes(':')) {
        time = '0' + time;
      }

      const lowerText = announcementText.toLowerCase();

      // Smart Auto-Assign Bell Category & Tone
      let type: BellType = 'masuk';
      let tone: SoundTone = 'japanese';

      if (lowerText.includes('istirahat') || lowerText.includes('break')) {
        type = 'istirahat';
        tone = 'japanese';
      } else if (lowerText.includes('pulang') || lowerText.includes('dismissal')) {
        type = 'pulang';
        tone = 'westminster';
      } else if (lowerText.includes('upacara') || lowerText.includes('apel') || lowerText.includes('flag')) {
        type = 'upacara';
        tone = 'westminster';
      } else if (lowerText.includes('ujian') || lowerText.includes('exam')) {
        type = 'ujian';
        tone = 'digital';
      } else if (lowerText.includes('masuk')) {
        type = 'masuk';
        tone = 'westminster';
      } else {
        type = 'kegiatan';
        tone = 'japanese';
      }

      // Title derived cleanly from text
      let title = announcementText;
      if (title.length > 35) {
        title = title.substring(0, 35) + '...';
      }
      if (!title) title = `Bel Jam ${time}`;

      // English announcement text (Use explicit 4th column from CSV if provided, else auto-translate)
      let announcementTextEn = rawAnnouncementTextEn;
      if (!announcementTextEn) {
        if (lowerText.includes('istirahat pertama') || lowerText.includes('1st break')) {
          announcementTextEn = 'It is time for the first break.';
        } else if (lowerText.includes('istirahat kedua') || lowerText.includes('2nd break')) {
          announcementTextEn = 'It is time for the second break.';
        } else if (lowerText.includes('istirahat')) {
          announcementTextEn = 'It is time for break.';
        } else if (lowerText.includes('pulang')) {
          announcementTextEn = 'School hours have ended. Have a safe journey home.';
        } else if (lowerText.includes('upacara')) {
          announcementTextEn = 'Attention please, the flag ceremony will begin shortly.';
        } else if (lowerText.includes('pertama') || lowerText.includes(' ke-1') || lowerText.includes(' ke 1')) {
          announcementTextEn = 'It is time for the first period.';
        } else if (lowerText.includes('kedua') || lowerText.includes(' ke-2') || lowerText.includes(' ke 2')) {
          announcementTextEn = 'It is time for the second period.';
        } else if (lowerText.includes('ketiga') || lowerText.includes(' ke-3') || lowerText.includes(' ke 3')) {
          announcementTextEn = 'It is time for the third period.';
        } else if (lowerText.includes('keempat') || lowerText.includes(' ke-4') || lowerText.includes(' ke 4')) {
          announcementTextEn = 'It is time for the fourth period.';
        } else if (lowerText.includes('kelima') || lowerText.includes(' ke-5') || lowerText.includes(' ke 5')) {
          announcementTextEn = 'It is time for the fifth period.';
        } else if (lowerText.includes('keenam') || lowerText.includes(' ke-6') || lowerText.includes(' ke 6')) {
          announcementTextEn = 'It is time for the sixth period.';
        }
      }

      // Parse Active Days (e.g. "Senin", "Selasa", "Jumat", "Senin - Sabtu")
      let days: DayOfWeek[] = [1, 2, 3, 4, 5, 6];
      if (daysStr) {
        const parsedDays: number[] = [];
        const lowerDaysStr = daysStr.toLowerCase();

        if (lowerDaysStr.includes('senin') && (lowerDaysStr.includes('sabtu') || lowerDaysStr.includes('sab'))) {
          parsedDays.push(1, 2, 3, 4, 5, 6);
        } else if (lowerDaysStr.includes('senin') && (lowerDaysStr.includes('jumat') || lowerDaysStr.includes('jum'))) {
          parsedDays.push(1, 2, 3, 4, 5);
        } else {
          if (lowerDaysStr.includes('senin')) parsedDays.push(1);
          if (lowerDaysStr.includes('selasa')) parsedDays.push(2);
          if (lowerDaysStr.includes('rabu')) parsedDays.push(3);
          if (lowerDaysStr.includes('kamis')) parsedDays.push(4);
          if (lowerDaysStr.includes('jumat')) parsedDays.push(5);
          if (lowerDaysStr.includes('sabtu')) parsedDays.push(6);
          if (lowerDaysStr.includes('minggu')) parsedDays.push(0);

          const parts = daysStr.split(/[;, -]+/);
          parts.forEach((p) => {
            const num = parseInt(p, 10);
            if (!isNaN(num) && num >= 0 && num <= 6) {
              parsedDays.push(num);
            }
          });
        }

        if (parsedDays.length > 0) {
          days = Array.from(new Set(parsedDays)) as DayOfWeek[];
        }
      }

      items.push({
        id: `csv-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`,
        time,
        title,
        type,
        tone,
        announcementText,
        announcementTextEn,
        days,
        isEnabled: true,
      });
    }

    return items;
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        if (file.name.endsWith('.json')) {
          const imported = JSON.parse(content);
          if (Array.isArray(imported)) {
            onUpdateScheduleItems(imported);
            showToast('Berhasil mengimpor jadwal bel dari file JSON! (Tersimpan otomatis)');
          }
        } else {
          // CSV / Text / Excel export
          const imported = parseCSVToItems(content);
          if (imported.length > 0) {
            onUpdateScheduleItems(imported);
            showToast(`Berhasil mengimpor ${imported.length} jadwal bel dari Excel/CSV! (Tersimpan otomatis)`);
          } else {
            showToast('File Excel/CSV tidak berisi data jadwal bel yang valid.');
          }
        }
      } catch (err) {
        showToast('Gagal membaca file. Pastikan format file sesuai templat.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Form State
  const [formData, setFormData] = useState<{
    time: string;
    title: string;
    type: BellType;
    tone: SoundTone;
    announcementText: string;
    announcementTextEn: string;
    languageMode: LanguageMode;
    repeatChimeCount: number;
    days: DayOfWeek[];
    isEnabled: boolean;
  }>({
    time: '07:00',
    title: 'Jam Pelajaran',
    type: 'masuk',
    tone: 'japanese',
    announcementText: 'Saatnya jam pelajaran dimulai.',
    announcementTextEn: 'It is time to start the lesson.',
    languageMode: 'bilingual',
    repeatChimeCount: 1,
    days: [1, 2, 3, 4, 5],
    isEnabled: true,
  });

  const filteredItems = scheduleItems
    .filter((item) => item.days.includes(selectedDay))
    .sort((a, b) => a.time.localeCompare(b.time));

  const handleToggleItem = (id: string) => {
    const updated = scheduleItems.map((item) =>
      item.id === id ? { ...item, isEnabled: !item.isEnabled } : item
    );
    onUpdateScheduleItems(updated);
  };

  const handleDeleteItem = (id: string) => {
    const found = scheduleItems.find((i) => i.id === id);
    if (found) {
      setItemToDelete(found);
    }
  };

  const handleOpenAddModal = () => {
    setEditingItem(null);
    setFormData({
      time: '07:00',
      title: 'Jam Pelajaran Baru',
      type: 'masuk',
      tone: 'japanese',
      announcementText: 'Saatnya jam pelajaran dimulai.',
      announcementTextEn: 'It is time to start the class.',
      languageMode: 'bilingual',
      repeatChimeCount: 1,
      days: [selectedDay === 0 ? 1 : selectedDay],
      isEnabled: true,
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (item: BellScheduleItem) => {
    setEditingItem(item);
    setFormData({
      time: item.time,
      title: item.title,
      type: item.type,
      tone: item.tone,
      announcementText: item.announcementText || '',
      announcementTextEn: item.announcementTextEn || '',
      languageMode: item.languageMode || 'bilingual',
      repeatChimeCount: item.repeatChimeCount || 1,
      days: [...item.days],
      isEnabled: item.isEnabled,
    });
    setIsAddModalOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.time || !formData.title) return;

    if (editingItem) {
      const updated = scheduleItems.map((item) =>
        item.id === editingItem.id
          ? {
              ...item,
              time: formData.time,
              title: formData.title,
              type: formData.type,
              tone: formData.tone,
              announcementText: formData.announcementText,
              announcementTextEn: formData.announcementTextEn,
              languageMode: formData.languageMode,
              repeatChimeCount: formData.repeatChimeCount,
              days: formData.days,
              isEnabled: formData.isEnabled,
            }
          : item
      );
      onUpdateScheduleItems(updated);
    } else {
      const newItem: BellScheduleItem = {
        id: 'bell-' + Date.now(),
        time: formData.time,
        title: formData.title,
        type: formData.type,
        tone: formData.tone,
        announcementText: formData.announcementText,
        announcementTextEn: formData.announcementTextEn,
        languageMode: formData.languageMode,
        repeatChimeCount: formData.repeatChimeCount,
        days: formData.days,
        isEnabled: formData.isEnabled,
      };
      onUpdateScheduleItems([...scheduleItems, newItem]);
    }

    setIsAddModalOpen(false);
  };

  const handleTestRowAudio = async (item: BellScheduleItem) => {
    await playFullBellSequence(
      item.tone,
      item.announcementText,
      {
        volume: volume,
        voiceEngine: voiceEngine,
        aiVoicePreset: aiVoicePreset,
        paAcousticEffect: paAcousticEffect,
        paReverbWet: paReverbWet,
        voiceSpeed: voiceSpeed,
        voiceSpeedId: voiceSpeedId,
        voiceSpeedEn: voiceSpeedEn,
        voicePitch: voicePitch,
        selectedVoiceName: selectedVoiceName,
        selectedVoiceNameId: selectedVoiceNameId,
        selectedVoiceNameEn: selectedVoiceNameEn,
        voiceGender: voiceGender,
        repeatChimeCount: repeatChimeCount,
        languageMode: languageMode as LanguageMode,
        announcerStyle: announcerStyle,
        enablePagingChime: enablePagingChime,
        includeTimeToAnnouncement: includeTimeToAnnouncement,
        timeAnnouncementDelaySeconds: timeAnnouncementDelaySeconds,
        allowBrowserFallback: true,
        onError: (msg) => showToast(msg),
      },
      item.announcementTextEn,
      item.languageMode,
      item.repeatChimeCount,
      item.time
    );
  };

  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(scheduleItems, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `jadwal_bel_sekolah_${DAY_NAMES[selectedDay].toLowerCase()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target?.result as string);
        if (Array.isArray(imported)) {
          onUpdateScheduleItems(imported);
          showToast('Berhasil mengimpor jadwal bel!');
        }
      } catch (err) {
        showToast('Gagal membaca file JSON. Pastikan format file sesuai.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const getTypeBadge = (type: BellType) => {
    switch (type) {
      case 'masuk':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 shadow-xs">Bel Masuk</span>;
      case 'istirahat':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 shadow-xs">Istirahat</span>;
      case 'pulang':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shadow-xs">Bel Pulang</span>;
      case 'ujian':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 shadow-xs">Ujian</span>;
      case 'upacara':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 shadow-xs">Upacara</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 shadow-xs">Pelajaran</span>;
    }
  };

  return (
    <div className={`p-6 rounded-2xl border transition-colors duration-300 ${
      theme === 'dark' ? 'bg-slate-900/90 border-slate-800 text-white shadow-xl' : 'bg-white border-slate-200/80 text-slate-900 shadow-sm'
    }`}>
      {/* Header Controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 pb-4 border-b border-slate-200/60 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-extrabold flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Calendar className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <span>Manajemen Jadwal Bel Sekolah</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Kelola jam berdering, suara bel, dan pengumuman suara harian.
          </p>
        </div>

        {/* Presets & Import/Export & Excel Template */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Preset Selector */}
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <span className="text-xs text-slate-500 dark:text-slate-400 pl-2 font-medium">Preset:</span>
            <select
              value={activePresetId}
              onChange={(e) => onSelectPreset(e.target.value)}
              className="bg-white dark:bg-slate-900 text-slate-800 dark:text-white text-xs font-semibold rounded-lg px-2 py-1 outline-none border border-slate-300 dark:border-slate-700"
            >
              {(activePresetId === 'custom' || localStorage.getItem('school_bell_custom_items')) && (
                <option value="custom">✏️ Jadwal Khusus / Impor User {activePresetId === 'custom' ? '(Aktif)' : ''}</option>
              )}
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Download Excel Template */}
          <button
            onClick={handleDownloadExcelTemplate}
            title="Unduh Templat Format Excel / CSV"
            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span className="hidden sm:inline">Templat Excel</span>
          </button>

          {/* Template Guide Modal Button */}
          <button
            onClick={() => setIsTemplateGuideOpen(true)}
            title="Petunjuk Format Excel"
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1 transition-all"
          >
            <HelpCircle className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span className="hidden md:inline">Panduan</span>
          </button>

          {/* Export JSON */}
          <button
            onClick={handleExportJSON}
            title="Ekspor Jadwal ke JSON"
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1 transition-all"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Ekspor</span>
          </button>

          {/* Import CSV / JSON */}
          <label
            title="Impor Jadwal dari File Excel (CSV) atau JSON"
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span className="hidden sm:inline">Impor</span>
            <input type="file" accept=".csv,.json,.txt" onChange={handleImportFile} className="hidden" />
          </label>

          {/* Delete All Schedules Button */}
          <button
            onClick={() => setIsConfirmClearOpen(true)}
            title="Hapus Seluruh Jadwal Bel"
            className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/50 hover:bg-rose-100 dark:hover:bg-rose-900/80 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1 transition-all"
          >
            <Trash2 className="w-4 h-4 text-rose-500" />
            <span className="hidden md:inline">Hapus Semua</span>
          </button>

          {/* Add Item Button */}
          <button
            onClick={handleOpenAddModal}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/20"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Bel</span>
          </button>
        </div>
      </div>

      {/* Days Tabs (Senin - Sabtu) */}
      <div className="flex overflow-x-auto gap-2 pb-3 mb-6 no-scrollbar border-b border-slate-200/60 dark:border-slate-800">
        {[1, 2, 3, 4, 5, 6, 0].map((d) => {
          const dayNum = d as DayOfWeek;
          const isSelected = selectedDay === dayNum;
          const itemCount = scheduleItems.filter((i) => i.days.includes(dayNum)).length;

          const dayColors: Record<number, { active: string; badge: string }> = {
            1: { active: 'bg-cyan-600 text-white shadow-cyan-600/30', badge: 'bg-white/25 text-white' },
            2: { active: 'bg-emerald-600 text-white shadow-emerald-600/30', badge: 'bg-white/25 text-white' },
            3: { active: 'bg-amber-600 text-white shadow-amber-600/30', badge: 'bg-white/25 text-white' },
            4: { active: 'bg-purple-600 text-white shadow-purple-600/30', badge: 'bg-white/25 text-white' },
            5: { active: 'bg-teal-600 text-white shadow-teal-600/30', badge: 'bg-white/25 text-white' },
            6: { active: 'bg-rose-600 text-white shadow-rose-600/30', badge: 'bg-white/25 text-white' },
            0: { active: 'bg-indigo-600 text-white shadow-indigo-600/30', badge: 'bg-white/25 text-white' },
          };

          const activeStyle = dayColors[dayNum] || dayColors[1];

          return (
            <button
              key={dayNum}
              onClick={() => onSelectDay(dayNum)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap shadow-sm ${
                isSelected
                  ? `${activeStyle.active} scale-105 shadow-md`
                  : 'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{DAY_NAMES[dayNum]}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                isSelected ? activeStyle.badge : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
              }`}>
                {itemCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Schedule Items Table / List */}
      {filteredItems.length === 0 ? (
        <div className="py-12 text-center border-2 border-dashed border-slate-800 rounded-xl">
          <Clock className="w-10 h-10 text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-400">Belum ada jadwal bel untuk hari {DAY_NAMES[selectedDay]}</p>
          <p className="text-xs text-slate-500 mt-1">Klik tombol &quot;Tambah Bel&quot; untuk menambahkan Waktu baru.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`p-4 rounded-xl border transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-3 ${
                item.isEnabled
                  ? theme === 'dark' 
                    ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700' 
                    : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  : 'opacity-50 bg-slate-900/30 border-slate-900/50'
              }`}
            >
              {/* Left Info */}
              <div className="flex items-center gap-3 w-full md:w-auto">
                {/* Time Badge */}
                <div className="px-3 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-mono font-black text-base flex items-center gap-1">
                  <Clock className="w-4 h-4 text-indigo-400" />
                  <span>{item.time}</span>
                </div>

                {/* Title & Details */}
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-slate-800 dark:text-white">
                      {item.title}
                    </span>
                    {getTypeBadge(item.type)}
                  </div>
                  <div className="space-y-0.5 mt-0.5">
                    {item.announcementText && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 italic line-clamp-1 flex items-center gap-1">
                        <span className="not-italic font-bold text-[10px] uppercase px-1 py-0.2 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300">ID</span>
                        &ldquo;{item.announcementText}&rdquo;
                      </p>
                    )}
                    {item.announcementTextEn && (
                      <p className="text-xs text-indigo-500 dark:text-indigo-400 italic line-clamp-1 flex items-center gap-1">
                        <span className="not-italic font-bold text-[10px] uppercase px-1 py-0.2 rounded bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">EN</span>
                        &ldquo;{item.announcementTextEn}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Controls */}
              <div className="flex items-center justify-between md:justify-end gap-2 w-full md:w-auto pt-2 md:pt-0 border-t md:border-0 border-slate-800">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-mono text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700 uppercase flex items-center gap-1.5">
                    <span>{item.tone}</span>
                    {(item.repeatChimeCount || 1) > 1 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold text-[10px] tracking-wide border border-amber-500/30">
                        {item.repeatChimeCount}x
                      </span>
                    )}
                  </span>
                  {item.languageMode && item.languageMode !== 'bilingual' && (
                    <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 uppercase">
                      {item.languageMode}
                    </span>
                  )}
                </div>

                {/* Test Audio Button */}
                <button
                  onClick={() => handleTestRowAudio(item)}
                  title="Putar Suara Bel Ini"
                  className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 transition-all border border-indigo-500/20"
                >
                  <Volume2 className="w-4 h-4" />
                </button>

                {/* Toggle Enable Button */}
                <button
                  onClick={() => handleToggleItem(item.id)}
                  title={item.isEnabled ? 'Nonaktifkan Bel Ini' : 'Aktifkan Bel Ini'}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                    item.isEnabled
                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                      : 'bg-slate-800 border-slate-700 text-slate-500'
                  }`}
                >
                  {item.isEnabled ? 'Aktif' : 'Nonaktif'}
                </button>

                {/* Edit Item */}
                <button
                  onClick={() => handleOpenEditModal(item)}
                  title="Edit Bel"
                  className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition-all border border-slate-700"
                >
                  <Edit2 className="w-4 h-4" />
                </button>

                {/* Delete Item */}
                <button
                  onClick={() => handleDeleteItem(item.id)}
                  title="Hapus Bel"
                  className="p-2 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition-all border border-rose-500/20"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className={`w-full max-w-lg p-6 rounded-2xl border shadow-2xl transition-all ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800'
          }`}>
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold">
                {editingItem ? 'Edit Jadwal Bel' : 'Tambah Jadwal Bel Baru'}
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {/* Time */}
                <div>
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">Jam Berdering (HH:mm)</label>
                  <input
                    type="time"
                    value={formData.time}
                    onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                    required
                    className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-sm font-mono font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Type */}
                <div>
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">Kategori Bel</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as BellType })}
                    className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-sm font-semibold outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="masuk">Bel Masuk Kelas</option>
                    <option value="istirahat">Bel Istirahat</option>
                    <option value="pulang">Bel Pulang Sekolah</option>
                    <option value="kegiatan">Jam Pelajaran Regular</option>
                    <option value="upacara">Upacara / Apel</option>
                    <option value="ujian">Ujian Sekolah</option>
                  </select>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">Nama Kegiatan / Pelajaran</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Contoh: Jam Pelajaran ke-1"
                  required
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Tone selection & Repeat count */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">Nada Suara Bel</label>
                  <select
                    value={formData.tone}
                    onChange={(e) => setFormData({ ...formData, tone: e.target.value as SoundTone })}
                    className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                  >
                    <option value="westminster">🔔 Westminster Chime (Klasik 4 Nada)</option>
                    <option value="japanese">🎵 Japanese School Chime (Melodis Ding-Dong)</option>
                    <option value="gamelan">🪘 Gamelan Gong Tradisional (Resonan Metalik)</option>
                    <option value="classic">⚡ Bel Elektrik Getar (Dering Berkelanjutan)</option>
                    <option value="digital">📟 Digital Tri-Tone Beep (Melodi Digital)</option>
                    <option value="marimba">🪵 Marimba Wooden Chime (Pengontrol Kayu Warm)</option>
                    <option value="airport">🛫 Airport Station Chime (Chime Bandara/Stasiun)</option>
                    <option value="tubular">🎺 Tubular Brass Chime (Lonceng Tabung Orkes)</option>
                    <option value="celesta">✨ Celesta Fairy Bells (Melodis Kristal)</option>
                    <option value="church">⛪ Cathedral Church Bell (Lonceng Gereja Katedral)</option>
                    <option value="ship">⚓ Ship Brass Double Bell (Lonceng Kapal Bahari)</option>
                    <option value="brass">🔔 Heavy Brass Bell (Lonceng Perunggu Berat)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1 flex items-center justify-between">
                    <span>Pengulangan Nada Bel</span>
                    <span className="text-[10px] text-indigo-500 font-mono font-bold">1x - 3x</span>
                  </label>
                  <select
                    value={formData.repeatChimeCount}
                    onChange={(e) => setFormData({ ...formData, repeatChimeCount: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                  >
                    <option value={1}>🔔 1 Kali Berdering (Standard)</option>
                    <option value={2}>🔔🔔 2 Kali Berdering (Diulang 2x)</option>
                    <option value={3}>🔔🔔🔔 3 Kali Berdering (Diulang 3x)</option>
                  </select>
                </div>
              </div>

              {/* Language Mode Selector */}
              <div>
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1 flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Bahasa Pengumuman Suara</span>
                </label>
                <select
                  value={formData.languageMode}
                  onChange={(e) => setFormData({ ...formData, languageMode: e.target.value as LanguageMode })}
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                >
                  <option value="bilingual">🇮🇩🇬🇧 Indonesia &amp; Inggris (Bilingual — Dengan Bel Sebelum Bahasa Inggris)</option>
                  <option value="id">🇮🇩 Bahasa Indonesia Saja</option>
                  <option value="en">🇬🇧 Bahasa Inggris Saja (English Only)</option>
                </select>
              </div>

              {/* Speech announcement Indonesian */}
              <div>
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">
                  Teks Pengumuman Suara (Bahasa Indonesia)
                </label>
                <textarea
                  value={formData.announcementText}
                  onChange={(e) => setFormData({ ...formData, announcementText: e.target.value })}
                  placeholder="Contoh: Saatnya jam pelajaran pertama dimulai."
                  rows={2}
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Speech announcement English (Bilingual) */}
              <div>
                <label className="text-xs font-bold text-indigo-500 dark:text-indigo-400 block mb-1 flex items-center justify-between">
                  <span>Teks Pengumuman Suara (Bahasa Inggris / English - Opsional)</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20">2 Bahasa / Bilingual</span>
                </label>
                <textarea
                  value={formData.announcementTextEn}
                  onChange={(e) => setFormData({ ...formData, announcementTextEn: e.target.value })}
                  placeholder="Contoh: It is time to start the first lesson."
                  rows={2}
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Days Checkbox Selection */}
              <div>
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1.5">Hari Aktif Berdering</label>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5, 6, 0].map((dayNum) => {
                    const d = dayNum as DayOfWeek;
                    const isChecked = formData.days.includes(d);

                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          const newDays = isChecked
                            ? formData.days.filter((x) => x !== d)
                            : [...formData.days, d];
                          setFormData({ ...formData, days: newDays });
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                          isChecked
                            ? 'bg-indigo-600 border-indigo-500 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {DAY_NAMES[d]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Buttons */}
              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/20"
                >
                  Simpan Jadwal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Template Guide Modal */}
      {isTemplateGuideOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl relative my-8">
            <button
              onClick={() => setIsTemplateGuideOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Panduan Format Excel untuk Impor Massal
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Format kolom dan petunjuk pengisian spreadsheet
                </p>
              </div>
            </div>

            <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
              <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl">
                <p className="font-semibold text-indigo-900 dark:text-indigo-300">
                  💡 Tips Pengisian di Microsoft Excel / Google Sheets:
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  Unduh file templat dengan menekan tombol <strong>&quot;Unduh Templat Excel (.csv)&quot;</strong> di bawah, lalu buka di Excel atau Google Sheets. Isikan jadwal sesuai format kolom berikut:
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left border border-slate-200 dark:border-slate-800">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold">
                      <th className="p-2 border border-slate-200 dark:border-slate-800">Kolom</th>
                      <th className="p-2 border border-slate-200 dark:border-slate-800">Format / Contoh Value</th>
                      <th className="p-2 border border-slate-200 dark:border-slate-800">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="p-2 font-mono font-bold border border-slate-200 dark:border-slate-800">1. Hari</td>
                      <td className="p-2 font-mono border border-slate-200 dark:border-slate-800 text-emerald-600 dark:text-emerald-400">Senin - Sabtu</td>
                      <td className="p-2 border border-slate-200 dark:border-slate-800">Nama hari aktif (misal: <em>Senin - Sabtu</em>, <em>Senin - Jumat</em>, atau angka <em>1,2,3,4,5,6</em>)</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-mono font-bold border border-slate-200 dark:border-slate-800">2. Jam</td>
                      <td className="p-2 font-mono border border-slate-200 dark:border-slate-800 text-indigo-600 dark:text-indigo-400">07:15</td>
                      <td className="p-2 border border-slate-200 dark:border-slate-800">Format waktu 24 jam berdering (HH:MM)</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-mono font-bold border border-slate-200 dark:border-slate-800">3. Pengumuman_Indonesia</td>
                      <td className="p-2 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200">Saatnya jam pelajaran pertama hari Senin dimulai</td>
                      <td className="p-2 border border-slate-200 dark:border-slate-800">Teks pengumuman suara Bahasa Indonesia. Kategori &amp; nada bel dikonfigurasi otomatis.</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-mono font-bold border border-slate-200 dark:border-slate-800">4. Pengumuman_Inggris</td>
                      <td className="p-2 border border-slate-200 dark:border-slate-800 text-indigo-600 dark:text-indigo-400">The first lesson on Monday is about to begin</td>
                      <td className="p-2 border border-slate-200 dark:border-slate-800">Teks pengumuman suara Bahasa Inggris (English Announcement untuk mode bilingual/Inggris).</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  onClick={handleDownloadExcelTemplate}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-2 shadow-md transition-all"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Unduh Templat Excel (.csv)</span>
                </button>

                <button
                  onClick={() => setIsTemplateGuideOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Single Item Confirmation Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/50 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-3 bg-rose-100 dark:bg-rose-950/60 rounded-xl">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Hapus Jadwal Bel Ini?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Konfirmasi Penghapusan</p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-indigo-500 text-sm">{itemToDelete.time}</span>
                <span className="font-bold text-slate-800 dark:text-white text-sm">{itemToDelete.title}</span>
              </div>
              {itemToDelete.announcementText && (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                  &ldquo;{itemToDelete.announcementText}&rdquo;
                </p>
              )}
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400">
              Apakah Anda yakin ingin menghapus bel jadwal ini? Tindakan ini dapat dibatalkan dengan memilih ulang Preset.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setItemToDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmDeleteSingleItem}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Jadwal</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete All Confirmation Modal */}
      {isConfirmClearOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/50 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-3 bg-rose-100 dark:bg-rose-950/60 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Kosongkan Seluruh Jadwal?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Konfirmasi Penghapusan</p>
              </div>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300">
              Apakah Anda yakin ingin menghapus <strong>seluruh {scheduleItems.length} jadwal bel</strong>? Semua jadwal bel yang tersimpan akan dikosongkan dan tidak dapat dibatalkan.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setIsConfirmClearOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
              >
                Batal
              </button>
              <button
                onClick={handleClearAllSchedules}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Ya, Hapus Semua</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-2 text-xs font-semibold animate-bounce">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="ml-2 text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
