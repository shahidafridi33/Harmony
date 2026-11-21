import React, { useState } from 'react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';
import {
  RotateCcw,
  Pill,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  X,
  Volume2,
  History,
  Calendar,
  Check,
  ShieldCheck,
  Filter,
  Pencil,
  Sun,
} from 'lucide-react';
import { MedicationItem } from '../types';
import { useDeviceLocalClock } from '../hooks/useDeviceLocalClock';
import { isMedicationOverdue } from '../utils/timeSort';

export const MedicationsScreen: React.FC = () => {
  const {
    medications,
    medicationHistory,
    markMedicationTaken,
    unmarkMedicationTaken,
    addMedication,
    editMedication,
    deleteMedication,
    lastDeletedMedication,
    undoDeleteMedication,
    setActiveScreen,
    contrastMode,
    role,
  } = useSmartHome();

  const currentTime = useDeviceLocalClock(5000);
  // Active view tab: 'schedule' or 'history'
  const [activeTab, setActiveTab] = useState<'schedule' | 'history'>('schedule');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'today' | 'yesterday'>('all');

  // Add / Edit Medication Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingSingleDose, setEditingSingleDose] = useState(false);
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('10 mg');
  const [timings, setTimings] = useState<string[]>(['8:00 AM (Breakfast)']);
  const [frequency, setFrequency] = useState('Daily');
  const [instructions, setInstructions] = useState('Take 1 tablet with full glass of water');

  const getDoseCountForFrequency = (freq: string): number => {
    if (freq === 'Twice a day') return 2;
    if (freq === 'Every 8 hours') return 3;
    return 1;
  };

  const getDefaultTimingsForFrequency = (freq: string, currentFirst?: string): string[] => {
    const first = currentFirst?.trim() || '8:00 AM (Breakfast)';
    if (freq === 'Twice a day') {
      return [first, '7:00 PM (Dinner)'];
    }
    if (freq === 'Every 8 hours') {
      return [first, '4:00 PM (Afternoon)', '10:00 PM (Bedtime)'];
    }
    return [first];
  };

  const handleFrequencyChange = (nextFreq: string) => {
    soundFx.playClick();
    setFrequency(nextFreq);

    // When editing a single dose card that is already part of a multi-dose schedule, keep its single time input
    if (editingId && editingSingleDose) {
      return;
    }

    const requiredCount = getDoseCountForFrequency(nextFreq);
    setTimings(prev => {
      if (prev.length === requiredCount) return prev;
      const defaults = getDefaultTimingsForFrequency(nextFreq, prev[0]);
      if (prev.length < requiredCount) {
        return [...prev, ...defaults.slice(prev.length, requiredCount)];
      }
      return prev.slice(0, requiredCount);
    });
  };

  const updateTimingSlot = (index: number, value: string) => {
    setTimings(prev => prev.map((t, i) => (i === index ? value : t)));
  };

  const openAddModal = () => {
    soundFx.playClick();
    setEditingId(null);
    setEditingSingleDose(false);
    setName('');
    setDosage('10 mg');
    setFrequency('Daily');
    setTimings(['8:00 AM (Breakfast)']);
    setInstructions('Take 1 tablet with full glass of water');
    setIsModalOpen(true);
  };

  const openEditModal = (med: MedicationItem) => {
    soundFx.playClick();
    setEditingId(med.id);
    const isAlreadyDoseEntry = /\(Dose \d+\)$/i.test(med.name) || med.frequency === 'Twice a day' || med.frequency === 'Every 8 hours';
    setEditingSingleDose(isAlreadyDoseEntry);
    setName(med.name);
    setDosage(med.dosage);
    setFrequency(med.frequency || 'Daily');
    setTimings([med.timing || '8:00 AM (Breakfast)']);
    setInstructions(med.instructions);
    setIsModalOpen(true);
  };

  const handleSaveMedication = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const cleanDosage = dosage.trim() || 'Prescribed dose';
    const cleanFreq = frequency.trim() || 'Daily';
    const cleanInstructions = instructions.trim() || 'Take as prescribed';
    const cleanedTimings = timings
      .map(t => t.trim())
      .filter(Boolean);
    const finalTimings = cleanedTimings.length > 0 ? cleanedTimings : ['8:00 AM (Breakfast)'];

    if (editingId) {
      if (finalTimings.length > 1 && !editingSingleDose) {
        // User upgraded a single-dose medication to multi-dose: update first dose and create the additional dose(s)
        const baseName = cleanName.replace(/\s*\(Dose \d+\)$/i, '').trim();
        editMedication(editingId, {
          name: `${baseName} (Dose 1)`,
          dosage: cleanDosage,
          timing: finalTimings[0],
          frequency: cleanFreq,
          instructions: cleanInstructions,
        });
        for (let i = 1; i < finalTimings.length; i++) {
          addMedication({
            name: `${baseName} (Dose ${i + 1})`,
            dosage: cleanDosage,
            timing: finalTimings[i],
            frequency: cleanFreq,
            instructions: cleanInstructions,
            pillColor: 'blue',
            pillsRemaining: 30,
          });
        }
        soundFx.speak(
          `Updated ${baseName} to ${cleanFreq} with ${finalTimings.length} scheduled times.`
        );
      } else {
        editMedication(editingId, {
          name: cleanName,
          dosage: cleanDosage,
          timing: finalTimings[0],
          frequency: cleanFreq,
          instructions: cleanInstructions,
        });
      }
      soundFx.playSuccessChime();
    } else if (finalTimings.length > 1) {
      // Create an independent scheduled entry for each dose so every dose can be tracked & marked taken on time
      finalTimings.forEach((slotTime, idx) => {
        addMedication({
          name: `${cleanName} (Dose ${idx + 1})`,
          dosage: cleanDosage,
          timing: slotTime,
          frequency: cleanFreq,
          instructions: cleanInstructions,
          pillColor: 'blue',
          pillsRemaining: 30,
        });
      });
      soundFx.speak(
        `Added ${cleanName} ${cleanFreq} at ${finalTimings.join(' and ')}.`
      );
    } else {
      addMedication({
        name: cleanName,
        dosage: cleanDosage,
        timing: finalTimings[0],
        frequency: cleanFreq,
        instructions: cleanInstructions,
        pillColor: 'blue',
        pillsRemaining: 30,
      });
    }

    setName('');
    setIsModalOpen(false);
    setEditingId(null);
    setEditingSingleDose(false);
  };

  const isHighContrast = contrastMode === 'high-contrast';

  // Filter history records
  const filteredHistory = medicationHistory.filter(record => {
    if (historyFilter === 'today') return record.date === 'Today' || record.takenTimestamp.includes('Today');
    if (historyFilter === 'yesterday') return record.date === 'Yesterday' || record.takenTimestamp.includes('Yesterday');
    return true;
  });

  const handleSpeakSchedule = () => {
    soundFx.playClick();
    const untaken = medications.filter(m => !m.takenToday);
    if (untaken.length === 0) {
      soundFx.speak('All of your medications for today have been taken. Excellent job!');
    } else {
      soundFx.speak(`You have ${untaken.length} medications scheduled. Next is ${untaken[0].name} at ${untaken[0].timing}.`);
    }
  };

  return (
    <div className="pb-32 pt-3 px-3 sm:px-6 lg:px-8 max-w-xl md:max-w-4xl lg:max-w-5xl mx-auto">
      {/* Header with Undo button and "Medications" Title */}
      <div className="flex items-center justify-between gap-2 mb-4">
        {/* Prominent Undo Button instead of redundant Back arrow (Home is always in navbar) */}
        <button
          type="button"
          onClick={() => {
            if (lastDeletedMedication) {
              undoDeleteMedication();
            } else {
              soundFx.playClick();
            }
          }}
          disabled={!lastDeletedMedication}
          className={`h-10 sm:h-11 px-3 sm:px-3.5 rounded-2xl border flex items-center justify-center gap-1.5 transition-all shrink-0 active:scale-95 ${
            lastDeletedMedication
              ? isHighContrast
                ? 'bg-yellow-400 text-black border-2 border-yellow-300 font-black shadow-lg ring-2 ring-yellow-400/40 animate-pulse cursor-pointer'
                : 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 font-extrabold shadow-md shadow-amber-500/20 cursor-pointer'
              : isHighContrast
              ? 'bg-zinc-900/60 border-zinc-800 text-zinc-500 cursor-not-allowed opacity-40 font-bold'
              : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-60 font-semibold'
          }`}
          aria-label={lastDeletedMedication ? `Undo removal of ${lastDeletedMedication.item.name}` : 'Undo (no deleted medication)'}
          title={lastDeletedMedication ? `Undo removal of "${lastDeletedMedication.item.name}"` : 'Undo'}
        >
          <RotateCcw className="w-4 h-4 sm:w-4.5 sm:h-4.5" strokeWidth={2.6} />
          <span className="text-xs sm:text-sm font-extrabold">Undo</span>
        </button>

        <div className="min-w-0 text-center flex-1 px-1">
          <h1 className={`text-lg sm:text-2xl font-black tracking-tight truncate ${isHighContrast ? '!text-white' : 'text-slate-900'}`}>
            Medications
          </h1>
          <p className={`text-[10px] sm:text-xs font-bold truncate ${isHighContrast ? 'text-purple-300' : 'text-purple-700'}`}>
            {activeTab === 'schedule' ? 'Daily Pill Schedule' : 'Caregiver Adherence Log'}
          </p>
        </div>

        <button
          onClick={handleSpeakSchedule}
          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
            isHighContrast
              ? 'border-yellow-300 text-yellow-300 hover:bg-zinc-900'
              : 'border-purple-300 text-purple-900 hover:bg-purple-50 bg-white shadow-sm'
          }`}
          title="Read medication schedule"
          aria-label="Read medication schedule"
        >
          <Volume2 className="w-5 h-5" />
        </button>
      </div>

      {/* Segmented Selector: [Daily Schedule] vs [Medication History Log] - Dynamic & Wrap-Resistant */}
      <div className={`mb-5 p-1 rounded-2xl grid grid-cols-2 gap-1 border ${
        isHighContrast ? 'bg-zinc-900 border-zinc-700' : 'bg-slate-200 border-slate-300'
      }`}>
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            setActiveTab('schedule');
          }}
          className={`min-h-[44px] h-auto py-2 px-1.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-all text-center leading-tight cursor-pointer ${
            activeTab === 'schedule'
              ? isHighContrast
                ? 'bg-white text-black shadow-md font-black'
                : 'bg-purple-700 text-white shadow-md'
              : isHighContrast
              ? 'text-zinc-300 hover:text-white font-bold'
              : 'text-slate-800 hover:text-slate-950 font-extrabold'
          }`}
        >
          <Pill className="w-4 h-4 shrink-0" />
          <span className="truncate">Schedule</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0 ${
            activeTab === 'schedule' ? 'bg-black/20 text-white' : isHighContrast ? 'bg-zinc-800 text-zinc-300' : 'bg-slate-300 text-slate-800'
          }`}>
            {medications.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            setActiveTab('history');
          }}
          className={`min-h-[44px] h-auto py-2 px-1.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-all text-center leading-tight cursor-pointer ${
            activeTab === 'history'
              ? isHighContrast
                ? 'bg-white text-black shadow-md font-black'
                : 'bg-purple-700 text-white shadow-md'
              : isHighContrast
              ? 'text-zinc-300 hover:text-white font-bold'
              : 'text-slate-800 hover:text-slate-950 font-extrabold'
          }`}
        >
          <History className="w-4 h-4 shrink-0" />
          <span className="truncate">History Log</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0 ${
            activeTab === 'history' ? 'bg-black/20 text-white' : isHighContrast ? 'bg-zinc-800 text-zinc-300' : 'bg-slate-300 text-slate-800'
          }`}>
            {medicationHistory.length}
          </span>
        </button>
      </div>

      {/* TAB 1: ACTIVE SCHEDULE (Wireframe Page 7) */}
      {activeTab === 'schedule' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Live Phone Clock & Automatic Rollover Badge */}
          <div
            className={`p-3.5 sm:p-4 rounded-2xl border text-xs flex items-center justify-between gap-2 shadow-xs ${
              isHighContrast
                ? 'bg-zinc-950 border-zinc-800 text-zinc-300'
                : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            <span className="flex items-center gap-2 font-bold min-w-0 truncate">
              <Calendar className={`w-4 h-4 shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-purple-600'}`} />
              <span className="truncate">Synchronized with phone clock</span>
            </span>
            <span className={`text-[11px] font-semibold shrink-0 ${isHighContrast ? 'text-zinc-400' : 'text-slate-500'}`}>
              Medications reset to not taken every morning
            </span>
          </div>

          {/* Quick Undo Banner if a medication was recently removed */}
          {lastDeletedMedication && (
            <div
              role="alert"
              className={`p-3.5 sm:p-4 rounded-2xl border-2 flex items-center justify-between gap-3 shadow-lg animate-in slide-in-from-top-2 duration-200 ${
                isHighContrast
                  ? 'bg-zinc-950 border-yellow-300 text-white'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xl shrink-0">🗑️</span>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold truncate">
                    Removed <strong>"{lastDeletedMedication.item.name}"</strong>
                  </p>
                  <p className="text-[11px] opacity-80">Accidentally removed? Tap to restore immediately.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={undoDeleteMedication}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-1.5 shrink-0 transition-all active:scale-95 shadow-sm ${
                  isHighContrast
                    ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                    : 'bg-amber-600 hover:bg-amber-700 text-white'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Pill</span>
              </button>
            </div>
          )}

          {/* Chronological Medications List with Symmetrical, Even Details & Timings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 items-start">
            {medications.length === 0 ? (
              <div
                className={`md:col-span-2 p-8 text-center border-2 border-dashed rounded-3xl ${
                  isHighContrast
                    ? 'border-zinc-800 text-zinc-300'
                    : 'border-slate-300 text-slate-700 font-semibold'
                }`}
              >
                <Pill
                  className={`w-10 h-10 mx-auto mb-2 ${
                    isHighContrast ? 'text-yellow-300' : 'text-purple-600'
                  }`}
                />
                <p className="font-bold text-sm">No medications currently scheduled.</p>
                <button
                  type="button"
                  onClick={openAddModal}
                  className={`mt-2 text-xs font-bold hover:underline ${
                    isHighContrast ? 'text-yellow-300' : 'text-purple-700 font-extrabold'
                  }`}
                >
                  + Add your first medication
                </button>
              </div>
            ) : (
              medications.map((med, idx) => {
                const isOverdue = isMedicationOverdue(med, currentTime);
                return (
                <div
                  key={med.id}
                  className={`p-4 sm:p-5 rounded-3xl border transition-all ${
                    med.takenToday
                      ? isHighContrast
                        ? 'bg-zinc-950 border-2 border-emerald-400 text-white'
                        : 'bg-emerald-50/70 border-emerald-300 shadow-sm'
                      : isOverdue
                      ? isHighContrast
                        ? 'bg-red-950 border-2 border-red-400 text-white'
                        : 'bg-red-50/60 border-2 border-red-400 shadow-sm'
                      : isHighContrast
                      ? 'bg-black border-2 border-white text-white'
                      : 'bg-white border-slate-200 shadow-sm'
                  }`}
                >
                  {/* Card Header: Icon, Dose #, Name, and Edit/Remove Buttons */}
                  <div className={`flex items-center justify-between gap-3 mb-3 pb-3 border-b ${
                    isHighContrast ? 'border-zinc-800' : isOverdue ? 'border-red-200' : 'border-slate-200'
                  }`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                          med.takenToday
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : isOverdue
                            ? 'bg-red-600 text-white shadow-sm'
                            : isHighContrast
                            ? 'bg-yellow-400 text-black font-black'
                            : 'bg-purple-100 text-purple-900'
                        }`}
                      >
                        <Pill className="w-6 h-6 sm:w-7 sm:h-7" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <span className={`text-[11px] font-bold uppercase tracking-wider ${
                            isOverdue
                              ? isHighContrast ? 'text-red-300' : 'text-red-700'
                              : isHighContrast ? 'text-purple-300' : 'text-purple-700'
                          }`}>
                            Dose #{idx + 1}
                          </span>
                          {med.takenToday ? (
                            <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md flex items-center gap-0.5 ${
                              isHighContrast
                                ? 'bg-zinc-800 text-emerald-300 border border-emerald-400/40'
                                : 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                            }`}>
                              <Check className="w-3 h-3 stroke-[2.5]" /> Taken
                            </span>
                          ) : isOverdue ? (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-0.5 bg-red-600 text-white animate-pulse">
                              <Clock className="w-3 h-3 stroke-[2.5]" /> Overdue
                            </span>
                          ) : (
                            <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md flex items-center gap-0.5 ${
                              isHighContrast
                                ? 'bg-zinc-800 text-yellow-300 border border-yellow-400/40'
                                : 'bg-purple-100 text-purple-950 border border-purple-300'
                            }`}>
                              <Clock className="w-3 h-3 stroke-[2.5]" /> Due Today
                            </span>
                          )}
                        </div>
                        <h3
                          className={`text-base sm:text-lg font-black tracking-tight truncate leading-snug ${
                            isHighContrast ? '!text-white' : 'text-slate-900'
                          }`}
                        >
                          {med.name}
                        </h3>
                      </div>
                    </div>

                    {/* Action Buttons: Edit & Remove */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(med)}
                        className={`h-9 px-2.5 sm:px-3 rounded-xl flex items-center gap-1.5 font-bold text-xs border transition-all active:scale-95 cursor-pointer ${
                          isHighContrast
                            ? 'bg-zinc-900 border-yellow-300 text-yellow-300 hover:bg-zinc-800'
                            : 'bg-white hover:bg-purple-50 border-slate-300 hover:border-purple-300 text-slate-800 hover:text-purple-900 shadow-sm'
                        }`}
                        title={`Edit ${med.name} details & schedule`}
                        aria-label={`Edit ${med.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5 shrink-0" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMedication(med.id)}
                        className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all border shrink-0 active:scale-95 cursor-pointer ${
                          isHighContrast
                            ? 'border-zinc-700 text-zinc-300 hover:text-red-400 hover:bg-zinc-900'
                            : 'border-slate-300 text-slate-600 hover:text-red-600 hover:border-red-300 hover:bg-red-50 shadow-sm'
                        }`}
                        title={`Remove ${med.name}`}
                        aria-label={`Remove ${med.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Symmetrical, Even 2-Column Info Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5 mb-3">
                    {/* Scheduled Time Tile */}
                    <div
                      className={`p-3 rounded-2xl border flex items-center gap-3 ${
                        isOverdue
                          ? isHighContrast
                            ? 'bg-red-900/70 border-red-400 text-white'
                            : 'bg-red-100/80 border-red-300 text-red-950'
                          : isHighContrast
                          ? 'bg-zinc-900 border-zinc-700 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isOverdue
                          ? 'bg-red-600 text-white'
                          : isHighContrast ? 'bg-zinc-800 text-purple-300' : 'bg-purple-100 text-purple-900'
                      }`}>
                        <Clock className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className={`block text-[10px] font-bold uppercase tracking-wider ${
                          isOverdue
                            ? isHighContrast ? 'text-yellow-300' : 'text-red-700'
                            : isHighContrast ? 'text-zinc-300' : 'text-slate-700'
                        }`}>
                          {isOverdue ? 'Scheduled Time · Past Due' : 'Scheduled Time'}
                        </span>
                        <span className={`block text-xs sm:text-sm font-black truncate ${
                          isOverdue
                            ? isHighContrast ? 'text-white' : 'text-red-900'
                            : isHighContrast ? 'text-white' : 'text-slate-900'
                        }`}>
                          {med.timing}
                        </span>
                      </div>
                    </div>

                    {/* Dosage & Frequency Tile */}
                    <div
                      className={`p-3 rounded-2xl border flex items-center gap-3 ${
                        isHighContrast
                          ? 'bg-zinc-900 border-zinc-700 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isHighContrast ? 'bg-zinc-800 text-cyan-300' : 'bg-blue-100 text-blue-900'
                      }`}>
                        <Pill className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className={`block text-[10px] font-bold uppercase tracking-wider ${
                          isHighContrast ? 'text-zinc-300' : 'text-slate-700'
                        }`}>
                          Dosage · Frequency
                        </span>
                        <span className={`block text-xs sm:text-sm font-black truncate ${
                          isHighContrast ? 'text-white' : 'text-slate-900'
                        }`}>
                          {med.dosage} · {med.frequency || 'Daily'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Instructions Bar */}
                  {med.instructions && (
                    <div
                      className={`px-3 py-2 rounded-xl border text-xs mb-3 flex items-start gap-2 ${
                        isHighContrast
                          ? 'bg-zinc-900 border-zinc-800 text-zinc-200 font-medium'
                          : 'bg-purple-50 border-purple-200 text-purple-950 font-medium'
                      }`}
                    >
                      <span className={`font-black shrink-0 ${isHighContrast ? 'text-purple-300' : 'text-purple-900'}`}>Instructions:</span>
                      <span className={`leading-snug font-medium ${isHighContrast ? 'text-zinc-200' : 'text-slate-900'}`}>{med.instructions}</span>
                    </div>
                  )}

                  {/* Bottom Action Area: Either [Mark as Taken] OR [Taken Status + Unmark] */}
                  {med.takenToday ? (
                    <div className={`flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-2xl border gap-2 ${
                      isHighContrast
                        ? 'bg-zinc-900 border-2 border-emerald-400 text-white'
                        : 'bg-emerald-50 border border-emerald-300 text-emerald-950'
                    }`}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CheckCircle2 className={`w-5 h-5 shrink-0 ${isHighContrast ? 'text-emerald-400' : 'text-emerald-700'}`} />
                        <div className="min-w-0">
                          <span className="block text-xs sm:text-sm font-black truncate">
                            Taken today at {med.takenAt || 'scheduled time'}
                          </span>
                          <span className={`block text-[11px] font-semibold truncate ${
                            isHighContrast ? 'text-emerald-300' : 'text-emerald-900'
                          }`}>
                            Logged in caregiver history · Reverts to not taken tomorrow morning ☀️
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => unmarkMedicationTaken(med.id)}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 transition-all active:scale-95 shadow-xs ${
                          isHighContrast
                            ? 'bg-yellow-400 text-black hover:bg-yellow-300 border-2 border-yellow-300 cursor-pointer'
                            : 'bg-white hover:bg-red-50 text-slate-700 hover:text-red-600 border border-slate-200 hover:border-red-300 shadow-sm cursor-pointer'
                        }`}
                        title={`Unmark ${med.name} (marked as taken by mistake)`}
                        aria-label={`Unmark ${med.name} as taken`}
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>Unmark as Taken</span>
                      </button>
                    </div>
                  ) : (
                    <div>
                      <button
                        type="button"
                        onClick={() => markMedicationTaken(med.id)}
                        className="w-full min-h-[46px] py-3 px-6 rounded-2xl bg-purple-600 hover:bg-purple-700 active:scale-[0.99] text-white font-black text-sm sm:text-base shadow-md shadow-purple-600/30 flex items-center justify-center gap-2 transition-transform cursor-pointer"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                        <span>Mark as Taken Now</span>
                      </button>
                      <div className="flex items-center justify-center gap-1.5 mt-2 text-[11px] font-medium text-slate-700">
                        <Sun className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>Daily schedule · Reverts back to not taken every morning</span>
                      </div>
                    </div>
                  )}
                </div>
                );
              })
            )}
          </div>

          {/* Wireframe Page 7: "+ Add medication" Button */}
          <button
            type="button"
            onClick={openAddModal}
            className={`w-full py-4 px-6 rounded-2xl border-2 border-dashed flex items-center justify-center gap-3 font-bold text-base transition-all active:scale-98 cursor-pointer ${
              isHighContrast
                ? 'border-yellow-300 text-yellow-300 hover:bg-zinc-900'
                : 'border-purple-400 text-purple-700 hover:bg-purple-50/80 bg-white shadow-sm'
            }`}
          >
            <Plus className="w-6 h-6" />
            <span>+ Add Medication</span>
          </button>
        </div>
      )}

      {/* TAB 2: MEDICATION HISTORY LOG (User Requirement) */}
      {activeTab === 'history' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Adherence Summary Card */}
          <div
            className={`p-4 sm:p-5 rounded-3xl border transition-all ${
              isHighContrast
                ? 'bg-black border-2 border-white text-white'
                : 'bg-purple-50/70 border-purple-200 text-slate-900 shadow-sm'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  className={`text-xs font-bold uppercase tracking-wider block mb-1 ${
                    isHighContrast ? 'text-yellow-300' : 'text-purple-800 font-black'
                  }`}
                >
                  Senior Adherence Log
                </span>
                <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">
                  Historical Records for Caregivers
                </h3>
                <p
                  className={`text-xs mt-1 ${
                    isHighContrast ? 'text-zinc-200' : 'text-slate-700 font-semibold'
                  }`}
                >
                  Verified record of doses taken, exact timestamps, and caregiver confirmation alerts.
                </p>
              </div>
              <div className="text-right shrink-0">
                <span
                  className={`text-2xl sm:text-3xl font-black tabular-nums ${
                    isHighContrast ? 'text-yellow-300' : 'text-purple-800'
                  }`}
                >
                  100%
                </span>
                <span
                  className={`block text-[10px] font-bold uppercase tracking-wider ${
                    isHighContrast ? 'text-zinc-300' : 'text-slate-700'
                  }`}
                >
                  Adherence
                </span>
              </div>
            </div>

            {/* Filter buttons */}
            <div
              className={`flex items-center gap-1.5 mt-4 pt-3 border-t ${
                isHighContrast ? 'border-zinc-800' : 'border-purple-200/70'
              }`}
            >
              <span
                className={`text-xs font-bold flex items-center gap-1 mr-1 ${
                  isHighContrast ? 'text-zinc-300' : 'text-slate-700'
                }`}
              >
                <Filter className="w-3.5 h-3.5" /> Filter:
              </span>
              {(['all', 'today', 'yesterday'] as const).map(filterKey => (
                <button
                  key={filterKey}
                  onClick={() => {
                    soundFx.playClick();
                    setHistoryFilter(filterKey);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold capitalize transition-colors ${
                    historyFilter === filterKey
                      ? isHighContrast
                        ? 'bg-yellow-400 text-black border border-yellow-300 shadow-sm font-black'
                        : 'bg-purple-800 text-white shadow-sm font-bold'
                      : isHighContrast
                      ? 'bg-zinc-800 text-white border border-zinc-700 hover:bg-zinc-700'
                      : 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 font-bold'
                  }`}
                >
                  {filterKey}
                </button>
              ))}
            </div>
          </div>

          {/* History Event Cards */}
          <div className="space-y-3">
            {filteredHistory.length === 0 ? (
              <div
                className={`p-8 text-center rounded-3xl border ${
                  isHighContrast
                    ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
                    : 'bg-white border-slate-200 text-slate-700 font-semibold'
                }`}
              >
                <Clock
                  className={`w-10 h-10 mx-auto mb-2 ${
                    isHighContrast ? 'text-yellow-300' : 'text-slate-500'
                  }`}
                />
                <p className="text-sm font-bold">No medication history entries for this filter.</p>
              </div>
            ) : (
              filteredHistory.map(entry => (
                <div
                  key={entry.id}
                  className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                    isHighContrast
                      ? 'bg-zinc-900 border-zinc-700 text-white'
                      : 'bg-white border-slate-300 shadow-sm text-slate-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                          isHighContrast
                            ? 'bg-zinc-800 text-emerald-300 border-emerald-400/40'
                            : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        }`}
                      >
                        <Check className="w-5 h-5 stroke-[2.5]" />
                      </div>
                      <div>
                        <h4
                          className={`text-base font-extrabold tracking-tight ${
                            isHighContrast ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {entry.medicationName}
                        </h4>
                        <span
                          className={`text-xs font-semibold ${
                            isHighContrast ? 'text-zinc-300' : 'text-slate-700'
                          }`}
                        >
                          {entry.dosage} · Scheduled: {entry.scheduledTime}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border flex items-center gap-1 shrink-0 ${
                        isHighContrast
                          ? 'bg-zinc-800 text-emerald-300 border-emerald-400/40'
                          : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> On-Time
                    </span>
                  </div>

                  <div
                    className={`mt-3 pt-3 border-t space-y-1 text-xs ${
                      isHighContrast ? 'border-zinc-800' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-semibold ${
                          isHighContrast ? 'text-zinc-300' : 'text-slate-700'
                        }`}
                      >
                        Recorded Timestamp:
                      </span>
                      <span
                        className={`font-bold font-mono ${
                          isHighContrast ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        {entry.takenTimestamp}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span
                        className={`font-semibold ${
                          isHighContrast ? 'text-zinc-300' : 'text-slate-700'
                        }`}
                      >
                        Taken By:
                      </span>
                      <span
                        className={`font-bold ${
                          isHighContrast ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        {entry.takenBy}
                      </span>
                    </div>

                    {entry.caregiverNotified && (
                      <div
                        className={`flex items-center justify-between font-bold pt-1 ${
                          isHighContrast ? 'text-emerald-300' : 'text-emerald-800'
                        }`}
                      >
                        <span className="flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" /> Caregiver Notified
                        </span>
                        <span className="text-[11px] font-bold">SMS & Push Delivered ✓</span>
                      </div>
                    )}

                    {entry.notes && (
                      <p
                        className={`text-[11px] font-medium italic mt-1 p-2 rounded-lg border ${
                          isHighContrast
                            ? 'bg-zinc-800 text-yellow-300 border-zinc-700'
                            : 'bg-purple-50 text-purple-950 border-purple-200'
                        }`}
                      >
                        Note: {entry.notes}
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Medication Modal - 100% Dynamic, Accessible & High Contrast */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="med-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto"
        >
          <div
            className={`w-full max-w-lg max-h-[92vh] flex flex-col rounded-3xl shadow-2xl transition-all overflow-hidden my-auto border-2 ${
              isHighContrast
                ? 'bg-black text-white border-yellow-300 ring-2 ring-yellow-400/20'
                : 'bg-white text-slate-900 border-slate-200'
            }`}
          >
            {/* Modal Header */}
            <div
              className={`flex items-center justify-between px-5 py-4 border-b shrink-0 ${
                isHighContrast ? 'border-yellow-300/40 bg-zinc-950' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div>
                <h3 id="med-modal-title" className="text-lg sm:text-xl font-black tracking-tight">
                  {editingId ? 'Edit Medication' : 'Add New Medication'}
                </h3>
                <p className={`text-xs ${isHighContrast ? 'text-zinc-200 font-bold' : 'text-slate-700 font-semibold'}`}>
                  {editingId
                    ? 'Change scheduled time, dosage, frequency, or instructions'
                    : 'Enter medication details for senior reminders'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setIsModalOpen(false);
                }}
                className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition-all active:scale-90 ${
                  isHighContrast
                    ? 'bg-yellow-400 text-black font-black hover:bg-yellow-300'
                    : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                }`}
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" strokeWidth={2.5} />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <form onSubmit={handleSaveMedication} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              <div>
                <label className={`block text-xs sm:text-sm font-extrabold uppercase tracking-wider mb-1.5 ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                }`}>
                  Medicine Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Metformin, Lisinopril, Aspirin"
                  className={`w-full min-h-[48px] px-4 rounded-xl border-2 text-base font-bold focus:outline-none focus:ring-2 transition-all ${
                    isHighContrast
                      ? 'bg-zinc-900 text-white placeholder-zinc-400 border-yellow-300 focus:ring-yellow-300'
                      : 'bg-white text-slate-900 placeholder-slate-400 border-slate-300 focus:ring-purple-600 focus:border-purple-600'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs sm:text-sm font-extrabold uppercase tracking-wider mb-1.5 ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                }`}>
                  Dosage <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={dosage}
                  onChange={e => setDosage(e.target.value)}
                  placeholder="e.g. 500 mg, 1 tablet"
                  className={`w-full min-h-[48px] px-4 rounded-xl border-2 text-sm sm:text-base font-bold focus:outline-none focus:ring-2 transition-all ${
                    isHighContrast
                      ? 'bg-zinc-900 text-white placeholder-zinc-400 border-yellow-300 focus:ring-yellow-300'
                      : 'bg-white text-slate-900 placeholder-slate-400 border-slate-300 focus:ring-purple-600 focus:border-purple-600'
                  }`}
                />
                {/* Quick dosage presets */}
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {['10 mg', '20 mg', '500 mg', '1 tablet', '2 drops'].map(dPreset => (
                    <button
                      key={dPreset}
                      type="button"
                      onClick={() => setDosage(dPreset)}
                      className={`text-[10px] sm:text-[11px] font-medium px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                        dosage === dPreset
                          ? isHighContrast
                            ? 'bg-yellow-400 text-black border-yellow-400 font-black'
                            : 'bg-purple-700 text-white border-purple-800 font-bold'
                          : isHighContrast
                          ? 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-yellow-300'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-purple-50'
                      }`}
                    >
                      {dPreset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className={`block text-xs sm:text-sm font-extrabold uppercase tracking-wider mb-1.5 ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                }`}>
                  Frequency
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {['Daily', 'Twice a day', 'Every 8 hours', 'With meals', 'As needed'].map(freqOption => (
                    <button
                      key={freqOption}
                      type="button"
                      onClick={() => handleFrequencyChange(freqOption)}
                      className={`text-xs font-medium px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                        frequency === freqOption
                          ? isHighContrast
                            ? 'bg-yellow-400 text-black border-yellow-400 font-black'
                            : 'bg-purple-700 text-white border-purple-800 shadow-xs font-bold'
                          : isHighContrast
                          ? 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-yellow-300'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-purple-50'
                      }`}
                    >
                      {freqOption}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className={`block text-xs sm:text-sm font-extrabold uppercase tracking-wider ${
                    isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                  }`}>
                    {timings.length > 1
                      ? `Timing & Schedule (${timings.length} Doses / Day)`
                      : 'Timing & Schedule'}{' '}
                    <span className="text-red-500">*</span>
                  </label>
                </div>

                {timings.length > 1 && (
                  <p
                    className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
                      isHighContrast
                        ? 'bg-zinc-900 border-yellow-300/60 text-yellow-200'
                        : 'bg-purple-50 border-purple-200 text-purple-900'
                    }`}
                  >
                    Set each dose time below. Each dose will appear separately in the schedule so it can be marked taken on time.
                  </p>
                )}

                {timings.map((slotValue, idx) => {
                  const slotPresets =
                    idx === 0
                      ? ['8:00 AM (Breakfast)', '9:00 AM (Morning)', '10:00 AM', '1:00 PM (Lunch)']
                      : idx === 1 && timings.length === 2
                      ? ['6:00 PM (Evening)', '7:00 PM (Dinner)', '8:00 PM (Evening)', '9:30 PM (Bedtime)']
                      : idx === 1
                      ? ['1:00 PM (Lunch)', '2:00 PM (Afternoon)', '4:00 PM (Afternoon)', '5:00 PM']
                      : ['8:00 PM (Evening)', '9:30 PM (Bedtime)', '10:00 PM (Bedtime)', '11:00 PM'];

                  const slotLabel =
                    timings.length === 1
                      ? null
                      : timings.length === 2
                      ? idx === 0
                        ? '1st Dose Time (Morning)'
                        : '2nd Dose Time (Evening)'
                      : `Dose ${idx + 1} Time`;

                  return (
                    <div
                      key={idx}
                      className={
                        timings.length > 1
                          ? `p-3 rounded-2xl border ${
                              isHighContrast
                                ? 'bg-zinc-950 border-zinc-700'
                                : 'bg-slate-50 border-slate-200'
                            }`
                          : ''
                      }
                    >
                      {slotLabel && (
                        <label
                          className={`block text-[11px] font-extrabold uppercase tracking-wider mb-1.5 ${
                            isHighContrast ? 'text-yellow-300' : 'text-purple-800'
                          }`}
                        >
                          {slotLabel}
                        </label>
                      )}
                      <input
                        type="text"
                        required
                        value={slotValue}
                        onChange={e => updateTimingSlot(idx, e.target.value)}
                        placeholder={
                          idx === 0
                            ? 'e.g. 8:00 AM (Breakfast)'
                            : idx === 1 && timings.length === 2
                            ? 'e.g. 7:00 PM (Dinner)'
                            : 'e.g. 4:00 PM (Afternoon)'
                        }
                        className={`w-full min-h-[48px] px-4 rounded-xl border-2 text-sm sm:text-base font-bold focus:outline-none focus:ring-2 transition-all ${
                          isHighContrast
                            ? 'bg-zinc-900 text-white placeholder-zinc-400 border-yellow-300 focus:ring-yellow-300'
                            : 'bg-white text-slate-900 placeholder-slate-400 border-slate-300 focus:ring-purple-600 focus:border-purple-600'
                        }`}
                      />
                      {/* Quick time selection presets for this dose */}
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {slotPresets.map(preset => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => updateTimingSlot(idx, preset)}
                            className={`text-[10px] sm:text-[11px] font-medium px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                              slotValue === preset
                                ? isHighContrast
                                  ? 'bg-yellow-400 text-black border-yellow-400 font-black'
                                  : 'bg-purple-700 text-white border-purple-800 font-bold'
                                : isHighContrast
                                ? 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-yellow-300'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-purple-50'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <label className={`block text-xs sm:text-sm font-bold uppercase tracking-wider mb-1.5 ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-700'
                }`}>
                  Instructions for Senior
                </label>
                <input
                  type="text"
                  value={instructions}
                  onChange={e => setInstructions(e.target.value)}
                  placeholder="e.g. Take with a full glass of warm water"
                  className={`w-full min-h-[48px] px-4 rounded-xl border text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 transition-all ${
                    isHighContrast
                      ? 'bg-zinc-900 text-white placeholder-zinc-400 border-yellow-300 focus:ring-yellow-300'
                      : 'bg-white text-slate-900 placeholder-slate-400 border-slate-200 focus:ring-purple-600 focus:border-purple-600'
                  }`}
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-3 flex flex-col xs:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    setIsModalOpen(false);
                  }}
                  className={`min-h-[48px] flex-1 py-3 px-4 rounded-2xl border font-bold text-sm sm:text-base transition-all active:scale-95 ${
                    isHighContrast
                      ? 'border-white text-white hover:bg-zinc-900'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`min-h-[48px] flex-1 py-3 px-4 rounded-2xl font-black text-sm sm:text-base shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer ${
                    isHighContrast
                      ? 'bg-yellow-400 text-black hover:bg-yellow-300 border-2 border-yellow-300'
                      : 'bg-purple-600 hover:bg-purple-700 text-white shadow-purple-600/30'
                  }`}
                >
                  {editingId ? (
                    <>
                      <Check className="w-5 h-5" strokeWidth={2.5} />
                      <span>Save Changes</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-5 h-5" strokeWidth={2.5} />
                      <span>Save Medication</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
