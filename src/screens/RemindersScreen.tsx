import React, { useState } from 'react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';
import {
  RotateCcw,
  CheckCircle2,
  Plus,
  Trash2,
  Pencil,
  Clock,
  Calendar,
  X,
  Volume2,
  Bell,
  Check,
  Repeat,
  AlertCircle,
  Sun,
} from 'lucide-react';
import { ReminderItem } from '../types';
import { useDeviceLocalClock } from '../hooks/useDeviceLocalClock';
import { isReminderOverdue } from '../utils/timeSort';

export const RemindersScreen: React.FC = () => {
  const {
    reminders,
    toggleReminder,
    addReminder,
    deleteReminder,
    editReminder,
    lastDeletedReminder,
    undoDeleteReminder,
    setActiveScreen,
    contrastMode,
  } = useSmartHome();

  const currentTime = useDeviceLocalClock(5000);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('10:00 AM');
  const [scheduleType, setScheduleType] = useState<'today' | 'daily'>('today');
  const [category, setCategory] = useState<ReminderItem['category']>('general');

  const openAddModal = () => {
    soundFx.playClick();
    setEditingId(null);
    setTitle('');
    setTime('10:00 AM');
    setScheduleType('today');
    setCategory('general');
    setIsModalOpen(true);
  };

  const openEditModal = (rem: ReminderItem) => {
    soundFx.playClick();
    setEditingId(rem.id);
    setTitle(rem.title);
    setTime(rem.time);
    setScheduleType(rem.scheduleType || (rem.dateLabel === 'Daily' ? 'daily' : 'today'));
    setCategory(rem.category);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const dateLabel = scheduleType === 'daily' ? 'Daily' : 'Today';

    if (editingId) {
      editReminder(editingId, { title, time, scheduleType, dateLabel, category });
      soundFx.playSuccessChime();
    } else {
      addReminder({
        title,
        time,
        scheduleType,
        dateLabel,
        category,
        priority: 'normal',
      });
    }
    setIsModalOpen(false);
  };

  const isHighContrast = contrastMode === 'high-contrast';

  return (
    <div className="pb-32 pt-3 px-3 sm:px-6 lg:px-8 max-w-xl md:max-w-4xl lg:max-w-5xl mx-auto">
      {/* Header with Undo button and "Reminders" Title */}
      <div className="flex items-center justify-between gap-2 mb-3">
        {/* Prominent Undo Button instead of redundant Back arrow */}
        <button
          type="button"
          onClick={() => {
            if (lastDeletedReminder) {
              undoDeleteReminder();
            } else {
              soundFx.playClick();
            }
          }}
          disabled={!lastDeletedReminder}
          className={`h-10 sm:h-11 px-3 sm:px-3.5 rounded-2xl border flex items-center justify-center gap-1.5 transition-all shrink-0 active:scale-95 ${
            lastDeletedReminder
              ? isHighContrast
                ? 'bg-yellow-400 text-black border-2 border-yellow-300 font-black shadow-lg ring-2 ring-yellow-400/40 animate-pulse cursor-pointer'
                : 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 font-extrabold shadow-md shadow-amber-500/20 cursor-pointer'
              : isHighContrast
              ? 'bg-zinc-900/60 border-zinc-800 text-zinc-600 cursor-not-allowed opacity-40'
              : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-50'
          }`}
          aria-label={lastDeletedReminder ? `Undo removal of ${lastDeletedReminder.item.title}` : 'Undo (no deleted reminder)'}
          title={lastDeletedReminder ? `Undo removal of "${lastDeletedReminder.item.title}"` : 'Undo'}
        >
          <RotateCcw className="w-4 h-4 sm:w-4.5 sm:h-4.5" strokeWidth={2.6} />
          <span className="text-xs sm:text-sm font-extrabold">Undo</span>
        </button>

        <div className="min-w-0 text-center flex-1 px-1">
          <h1 className={`text-lg sm:text-2xl font-black tracking-tight truncate ${isHighContrast ? '!text-white' : 'text-slate-900'}`}>
            Daily Reminders
          </h1>
          <p className={`text-[10px] sm:text-xs font-bold truncate ${isHighContrast ? 'text-zinc-300' : 'text-blue-600'}`}>
            {reminders.filter(r => !r.completed).length} Pending · Organized by Time
          </p>
        </div>

        <button
          onClick={() => {
            soundFx.playClick();
            const active = reminders.filter(r => !r.completed);
            if (active.length === 0) {
              soundFx.speak('You have no pending reminders. Enjoy your day!');
            } else {
              const list = active.map(r => `${r.title} at ${r.time}`).join('. Next, ');
              soundFx.speak(`You have ${active.length} reminders in order: ${list}`);
            }
          }}
          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
            isHighContrast
              ? 'border-yellow-300 text-yellow-300 hover:bg-zinc-900'
              : 'border-slate-200 text-blue-700 hover:bg-blue-50 bg-white shadow-sm'
          }`}
          title="Read reminders aloud in chronological order"
          aria-label="Read reminders aloud"
        >
          <Volume2 className="w-5 h-5" />
        </button>
      </div>

      {/* Quick Undo Banner if a reminder was recently removed */}
      {lastDeletedReminder && (
        <div
          role="alert"
          className={`mb-4 p-3.5 sm:p-4 rounded-2xl border-2 flex items-center justify-between gap-3 shadow-lg animate-in slide-in-from-top-2 duration-200 ${
            isHighContrast
              ? 'bg-zinc-950 border-yellow-300 text-white'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xl shrink-0">🗑️</span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold truncate">
                Removed <strong>"{lastDeletedReminder.item.title}"</strong>
              </p>
              <p className="text-[11px] opacity-80">Accidentally deleted? Tap to restore immediately.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={undoDeleteReminder}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-1.5 shrink-0 transition-all active:scale-95 shadow-sm ${
              isHighContrast
                ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore</span>
          </button>
        </div>
      )}

      {/* Live Phone Clock & Automatic Rollover Badge */}
      <div
        className={`mb-4 px-3.5 py-2.5 rounded-2xl border text-xs flex items-center justify-between gap-2 shadow-xs ${
          isHighContrast
            ? 'bg-zinc-950 border-zinc-800 text-zinc-300'
            : 'bg-white border-slate-200 text-slate-700'
        }`}
      >
        <span className="flex items-center gap-2 font-bold min-w-0 truncate">
          <Calendar className={`w-4 h-4 shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-blue-600'}`} />
          <span className="truncate">Synchronized with phone clock</span>
        </span>
        <span className={`text-[11px] font-semibold shrink-0 ${isHighContrast ? 'text-zinc-400' : 'text-slate-500'}`}>
          Automatic daily reset in background
        </span>
      </div>

          {/* Chronological Reminders List with Symmetrical, Even Details & Timings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 items-start">
            {reminders.length === 0 ? (
              <div
                className={`md:col-span-2 p-8 text-center border-2 border-dashed rounded-3xl ${
                  isHighContrast
                    ? 'border-zinc-800 text-zinc-300'
                    : 'border-slate-300 text-slate-700 font-semibold'
                }`}
              >
                <Bell
                  className={`w-10 h-10 mx-auto mb-2 ${
                    isHighContrast ? 'text-yellow-300' : 'text-blue-600'
                  }`}
                />
                <p className="font-bold text-sm">No reminders currently scheduled.</p>
                <button
                  type="button"
                  onClick={openAddModal}
                  className={`mt-2 text-xs font-bold hover:underline cursor-pointer ${
                    isHighContrast ? 'text-yellow-300' : 'text-blue-700 font-extrabold'
                  }`}
                >
                  + Add your first reminder
                </button>
              </div>
            ) : (
              reminders.map((rem, idx) => {
                const isOverdue = isReminderOverdue(rem, currentTime);
                return (
                <div
                  key={rem.id}
                  className={`p-4 sm:p-5 rounded-3xl border transition-all ${
                    rem.completed
                      ? isHighContrast
                        ? 'bg-zinc-950 border-2 border-emerald-400 text-white opacity-85'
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
                  {/* Card Header: Icon, Task #, Schedule Badge, Title, and Edit/Remove Buttons */}
                  <div className={`flex items-center justify-between gap-3 mb-3 pb-3 border-b ${
                    isHighContrast ? 'border-zinc-800' : isOverdue ? 'border-red-200' : 'border-slate-200'
                  }`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                          rem.completed
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : isOverdue
                            ? 'bg-red-600 text-white shadow-sm'
                            : isHighContrast
                            ? 'bg-yellow-400 text-black font-black'
                            : 'bg-blue-100 text-blue-900'
                        }`}
                      >
                        <Bell className="w-6 h-6 sm:w-7 sm:h-7" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap mb-1">
                          <span className={`text-[11px] font-black uppercase tracking-wider ${
                            isOverdue
                              ? isHighContrast ? 'text-red-300' : 'text-red-700'
                              : isHighContrast ? 'text-yellow-300' : 'text-blue-700'
                          }`}>
                            Task #{idx + 1}
                          </span>

                          {isOverdue && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0 bg-red-600 text-white animate-pulse">
                              <AlertCircle className="w-2.5 h-2.5" /> Overdue
                            </span>
                          )}

                          {/* Schedule Type Badges */}
                          {rem.scheduleType === 'daily' ? (
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0 ${
                              isHighContrast
                                ? 'bg-zinc-800 text-cyan-300 border border-cyan-400/40'
                                : 'bg-cyan-50 text-cyan-950 border border-cyan-300'
                            }`}>
                              <Repeat className="w-2.5 h-2.5" /> Repeats Daily
                            </span>
                          ) : rem.carriedOver ? (
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0 ${
                              isHighContrast
                                ? 'bg-zinc-800 text-amber-300 border border-amber-400/40'
                                : 'bg-amber-100 text-amber-950 border border-amber-300'
                            }`}>
                              <AlertCircle className="w-2.5 h-2.5 text-amber-700" /> Pending from yesterday
                            </span>
                          ) : (
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0 ${
                              isHighContrast
                                ? 'bg-zinc-800 text-zinc-300 border border-zinc-700'
                                : 'bg-slate-100 text-slate-800 border border-slate-300'
                            }`}>
                              <Calendar className="w-2.5 h-2.5" /> Just for Today
                            </span>
                          )}

                          {rem.completed && (
                            <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md flex items-center gap-0.5 ${
                              isHighContrast
                                ? 'bg-zinc-800 text-emerald-300 border border-emerald-400/40'
                                : 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                            }`}>
                              <Check className="w-3 h-3" /> Done
                            </span>
                          )}
                        </div>
                        <h3
                          className={`text-base sm:text-lg font-black tracking-tight truncate leading-snug ${
                            rem.completed
                              ? isHighContrast ? 'line-through text-zinc-400' : 'line-through text-slate-600'
                              : isHighContrast
                              ? '!text-white'
                              : 'text-slate-900'
                          }`}
                        >
                          {rem.title}
                        </h3>
                      </div>
                    </div>

                    {/* Action Buttons: Edit & Remove */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(rem)}
                        className={`h-9 px-2.5 sm:px-3 rounded-xl flex items-center gap-1.5 font-bold text-xs border transition-all active:scale-95 cursor-pointer ${
                          isHighContrast
                            ? 'bg-zinc-900 border-yellow-300 text-yellow-300 hover:bg-zinc-800'
                            : 'bg-slate-50 hover:bg-blue-50 border-slate-300 hover:border-blue-300 text-slate-800 hover:text-blue-800'
                        }`}
                        title={`Edit ${rem.title}`}
                        aria-label={`Edit ${rem.title}`}
                      >
                        <Pencil className="w-3.5 h-3.5 shrink-0" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteReminder(rem.id)}
                        className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all border shrink-0 active:scale-95 cursor-pointer ${
                          isHighContrast
                            ? 'border-zinc-700 text-zinc-300 hover:text-red-400 hover:bg-zinc-900'
                            : 'border-slate-300 text-slate-600 hover:text-red-600 hover:bg-red-50'
                        }`}
                        title={`Delete ${rem.title}`}
                        aria-label={`Delete ${rem.title}`}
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
                          : isHighContrast ? 'bg-zinc-800 text-yellow-300' : 'bg-blue-100 text-blue-800'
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
                          {rem.time}
                        </span>
                      </div>
                    </div>

                    {/* Schedule & Category Tile */}
                    <div
                      className={`p-3 rounded-2xl border flex items-center gap-3 ${
                        isHighContrast
                          ? 'bg-zinc-900 border-zinc-700 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isHighContrast ? 'bg-zinc-800 text-indigo-300' : 'bg-indigo-100 text-indigo-800'
                      }`}>
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className={`block text-[10px] font-bold uppercase tracking-wider ${
                          isHighContrast ? 'text-zinc-300' : 'text-slate-700'
                        }`}>
                          Schedule · Category
                        </span>
                        <span className={`block text-xs sm:text-sm font-black truncate capitalize ${
                          isHighContrast ? 'text-white' : 'text-slate-900'
                        }`}>
                          {rem.scheduleType === 'daily'
                            ? 'Repeats Daily'
                            : rem.carriedOver
                            ? 'Pending from yesterday'
                            : 'Just for Today'}{' '}
                          · {rem.category || 'General'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Action Area: Either [Mark as Completed] OR [Completed Status + Reopen / Unmark] */}
                  {rem.completed ? (
                    <div className={`flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-2xl border gap-2 ${
                      isHighContrast
                        ? 'bg-zinc-900 border-2 border-emerald-400 text-white'
                        : 'bg-emerald-50 border border-emerald-300 text-emerald-950'
                    }`}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CheckCircle2 className={`w-5 h-5 shrink-0 ${isHighContrast ? 'text-emerald-400' : 'text-emerald-700'}`} />
                        <div className="min-w-0">
                          <span className="block text-xs sm:text-sm font-black truncate">
                            Completed for today ✓
                          </span>
                          <span className={`block text-[11px] font-semibold truncate ${
                            isHighContrast ? 'text-emerald-300' : 'text-emerald-800'
                          }`}>
                            {rem.scheduleType === 'daily'
                              ? 'Repeats daily · Resets tomorrow morning ☀️'
                              : 'Single-day task · Discarded tomorrow morning ☀️'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleReminder(rem.id)}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 shrink-0 transition-all active:scale-95 shadow-xs ${
                          isHighContrast
                            ? 'bg-yellow-400 text-black hover:bg-yellow-300 border-2 border-yellow-300 cursor-pointer'
                            : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 cursor-pointer'
                        }`}
                        title={`Reopen ${rem.title}`}
                        aria-label={`Reopen ${rem.title}`}
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>Reopen Task</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleReminder(rem.id)}
                      className="w-full min-h-[46px] py-3 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-black text-sm sm:text-base shadow-md shadow-blue-600/30 flex items-center justify-center gap-2 transition-transform cursor-pointer"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Mark as Completed Now</span>
                    </button>
                  )}
                </div>
                );
              })
            )}
          </div>

          {/* Wireframe Bottom "+ Add Reminder" Button */}
          <button
            type="button"
            onClick={openAddModal}
            className={`w-full py-4 px-6 rounded-2xl border-2 border-dashed flex items-center justify-center gap-3 font-bold text-base transition-all active:scale-98 cursor-pointer ${
              isHighContrast
                ? 'border-yellow-300 text-yellow-300 hover:bg-zinc-900'
                : 'border-blue-400 text-blue-700 hover:bg-blue-50/80 bg-white shadow-sm'
            }`}
          >
            <Plus className="w-6 h-6" />
            <span>+ Add Reminder</span>
          </button>

      {/* Add / Edit Reminder Modal - Dynamic & High Contrast */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reminder-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto"
        >
          <div
            className={`w-full max-w-md max-h-[92vh] flex flex-col rounded-3xl shadow-2xl transition-all overflow-hidden my-auto border-2 ${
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
              <h3 id="reminder-modal-title" className="text-lg sm:text-xl font-black tracking-tight">
                {editingId ? 'Edit Reminder' : 'New Reminder'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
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

            {/* Modal Form */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              <div>
                <label className={`block text-xs sm:text-sm font-extrabold uppercase tracking-wider mb-1.5 ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                }`}>
                  Reminder Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. Call Dr. Hayes, Water the ferns"
                  className={`w-full min-h-[48px] px-4 rounded-xl border-2 text-base font-bold focus:outline-none focus:ring-2 transition-all ${
                    isHighContrast
                      ? 'bg-zinc-900 text-white placeholder-zinc-400 border-yellow-300 focus:ring-yellow-300'
                      : 'bg-white text-slate-900 placeholder-slate-400 border-slate-300 focus:ring-blue-600 focus:border-blue-600'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={`block text-xs sm:text-sm font-extrabold uppercase tracking-wider mb-1.5 ${
                    isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                  }`}>
                    Time <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={time}
                    onChange={e => setTime(e.target.value)}
                    placeholder="e.g. 10:00 AM, 02:00 PM"
                    className={`w-full min-h-[48px] px-4 rounded-xl border-2 text-sm sm:text-base font-bold focus:outline-none focus:ring-2 transition-all ${
                      isHighContrast
                        ? 'bg-zinc-900 text-white placeholder-zinc-400 border-yellow-300 focus:ring-yellow-300'
                        : 'bg-white text-slate-900 placeholder-slate-400 border-slate-300 focus:ring-blue-600 focus:border-blue-600'
                    }`}
                  />
                  {/* Quick time selection presets */}
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {['10:00 AM', '02:00 PM', '04:00 PM', '05:30 PM', '08:00 PM'].map(preset => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTime(preset)}
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md border transition-all ${
                          time === preset
                            ? isHighContrast
                              ? 'bg-yellow-400 text-black border-yellow-400 font-black'
                              : 'bg-blue-600 text-white border-blue-600'
                            : isHighContrast
                            ? 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-yellow-300'
                            : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className={`block text-xs sm:text-sm font-extrabold uppercase tracking-wider mb-1.5 ${
                    isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                  }`}>
                    Schedule Type <span className="text-red-500">*</span>
                  </label>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => setScheduleType('today')}
                      className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        scheduleType === 'today'
                          ? isHighContrast
                            ? 'bg-yellow-400 text-black border-yellow-400 font-black shadow-sm'
                            : 'bg-blue-50 border-blue-600 text-blue-950 font-bold shadow-sm'
                          : isHighContrast
                          ? 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-yellow-300'
                          : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between font-extrabold text-xs sm:text-sm mb-0.5">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-amber-500" />
                          <span>Just for Today</span>
                        </span>
                        {scheduleType === 'today' && <Check className="w-4 h-4" />}
                      </div>
                      <p className={`text-[10px] sm:text-[11px] leading-tight font-medium ${
                        scheduleType === 'today'
                          ? isHighContrast ? 'text-black' : 'text-blue-900 font-semibold'
                          : isHighContrast ? 'text-zinc-400' : 'text-slate-600'
                      }`}>
                        Non-recurring. Cleared tomorrow if completed, or kept pending if missed.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setScheduleType('daily')}
                      className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        scheduleType === 'daily'
                          ? isHighContrast
                            ? 'bg-yellow-400 text-black border-yellow-400 font-black shadow-sm'
                            : 'bg-blue-50 border-blue-600 text-blue-950 font-bold shadow-sm'
                          : isHighContrast
                          ? 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-yellow-300'
                          : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between font-extrabold text-xs sm:text-sm mb-0.5">
                        <span className="flex items-center gap-1.5">
                          <Repeat className="w-4 h-4 text-cyan-600" />
                          <span>Recurring Every Day</span>
                        </span>
                        {scheduleType === 'daily' && <Check className="w-4 h-4" />}
                      </div>
                      <p className={`text-[10px] sm:text-[11px] leading-tight font-medium ${
                        scheduleType === 'daily'
                          ? isHighContrast ? 'text-black' : 'text-blue-900 font-semibold'
                          : isHighContrast ? 'text-zinc-400' : 'text-slate-600'
                      }`}>
                        Repeats daily. Automatically resets to pending every morning.
                      </p>
                    </button>
                  </div>
                </div>
              </div>

              {/* Category Picker */}
              <div>
                <label className={`block text-xs sm:text-sm font-extrabold uppercase tracking-wider mb-1.5 ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                }`}>
                  Category
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {[
                    { key: 'general', label: 'General', icon: '📋' },
                    { key: 'doctor', label: 'Doctor', icon: '🩺' },
                    { key: 'hydration', label: 'Water', icon: '💧' },
                    { key: 'exercise', label: 'Exercise', icon: '🚶' },
                    { key: 'family', label: 'Call', icon: '📞' },
                  ].map(cat => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setCategory(cat.key as ReminderItem['category'])}
                      className={`py-2 px-1 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all active:scale-95 cursor-pointer ${
                        category === cat.key
                          ? isHighContrast
                            ? 'bg-yellow-400 text-black border-yellow-400 font-black'
                            : 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : isHighContrast
                          ? 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-yellow-300'
                          : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      <span className="text-base">{cat.icon}</span>
                      <span className="text-[11px] leading-tight">{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 flex flex-col xs:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className={`min-h-[48px] flex-1 py-3 px-4 rounded-2xl border-2 font-extrabold text-sm sm:text-base transition-all active:scale-95 ${
                    isHighContrast
                      ? 'border-white text-white hover:bg-zinc-900'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`min-h-[48px] flex-1 py-3 px-4 rounded-2xl font-black text-sm sm:text-base shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 ${
                    isHighContrast
                      ? 'bg-yellow-400 text-black hover:bg-yellow-300 border-2 border-yellow-300'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  <span>{editingId ? 'Save Changes' : 'Save Reminder'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
