import React, { useState } from 'react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';
import { AC_MAX_TEMP, AC_MIN_TEMP } from '../types';
import { useDeviceLocalClock } from '../hooks/useDeviceLocalClock';
import {
  isMedicationOverdue,
  isReminderOverdue,
} from '../utils/timeSort';
import {
  ShieldAlert,
  Activity,
  Pill,
  Lightbulb,
  MessageSquare,
  MapPin,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Send,
  Video,
  Sun,
  Bell,
  Thermometer,
  Power,
  Minus,
  Plus,
  ChevronRight,
  X,
} from 'lucide-react';

type CaregiverTab = 'meds' | 'tasks' | 'home' | 'safety';

export const CaregiverDashboard: React.FC = () => {
  const {
    currentUser,
    monitoredSenior,
    fallSensor,
    triggerSimulatedFall,
    medications,
    markMedicationTaken,
    unmarkMedicationTaken,
    reminders,
    toggleReminder,
    lights,
    toggleLight,
    setAllLights,
    ac,
    updateAC,
    adjustACTemp,
    notificationsLog,
    dismissNotification,
    liveAddress,
    setActiveScreen,
    contrastMode,
    transitionToNextDay,
  } = useSmartHome();

  const currentTime = useDeviceLocalClock(5000);
  const [activeTab, setActiveTab] = useState<CaregiverTab>('meds');
  const [messageToSenior, setMessageToSenior] = useState('');
  const [sentMessageFeedback, setSentMessageFeedback] = useState(false);
  const [rolloverNotice, setRolloverNotice] = useState<string | null>(null);

  const isHighContrast = contrastMode === 'high-contrast';

  // Strictly use the assigned senior's real data (never hardcoded Robert Chen)
  const seniorName = monitoredSenior?.name || `Senior #${currentUser.seniorId}`;
  const seniorFirstName = seniorName.split(' ')[0] || 'Resident';
  const caregiverFirstName = currentUser.name.split(' ')[0] || 'Caregiver';

  const takenMedsCount = medications.filter(m => m.takenToday).length;
  const untakenMedsCount = medications.length - takenMedsCount;
  const overdueMedsCount = medications.filter(m => isMedicationOverdue(m, currentTime)).length;
  const pendingReminders = reminders.filter(r => !r.completed);
  const overdueRemindersCount = pendingReminders.filter(r => isReminderOverdue(r, currentTime)).length;
  const activeLightsCount = lights.filter(l => l.isOn).length;

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageToSenior.trim()) return;

    soundFx.playSuccessChime();
    soundFx.speak(`Voice message from ${caregiverFirstName}: "${messageToSenior.trim()}"`);
    setSentMessageFeedback(true);
    setMessageToSenior('');
    setTimeout(() => setSentMessageFeedback(false), 3000);
  };

  return (
    <div className="pb-10 pt-3 px-3 sm:px-6 lg:px-8 max-w-2xl md:max-w-4xl lg:max-w-5xl mx-auto space-y-4">
      {/* Compact Linked Senior Header */}
      <div
        className={`p-4 sm:p-5 rounded-3xl shadow-md transition-colors ${
          isHighContrast
            ? 'bg-black border-2 border-yellow-300 text-white'
            : 'bg-gradient-to-br from-emerald-700 to-teal-800 text-white'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-200">
                HARMONY · Caregiver Portal
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight leading-tight truncate">
              Monitoring: {seniorName}
            </h2>
            <p className="text-xs text-emerald-100/90 mt-0.5 truncate">
              Senior ID: <span className="font-mono font-bold text-white">{currentUser.seniorId}</span> · {liveAddress}
            </p>
          </div>

          <div className="px-2.5 py-1 rounded-xl bg-emerald-950/50 border border-emerald-400/30 text-emerald-100 font-bold text-[11px] flex items-center gap-1.5 shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{caregiverFirstName}</span>
          </div>
        </div>

        {/* At-a-Glance 4-Metric KPI Bar */}
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2 mt-3.5 pt-3 border-t border-white/15">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              setActiveTab('meds');
            }}
            className={`p-2 rounded-xl text-left transition-all cursor-pointer ${
              overdueMedsCount > 0
                ? activeTab === 'meds'
                  ? 'bg-red-600 ring-2 ring-white shadow-xs'
                  : 'bg-red-600/85 hover:bg-red-600 ring-1 ring-red-300'
                : activeTab === 'meds'
                ? 'bg-white/25 ring-2 ring-white/80 shadow-xs'
                : 'bg-white/10 hover:bg-white/15'
            }`}
          >
            <span className={`text-[10px] uppercase tracking-wider font-bold block ${overdueMedsCount > 0 ? 'text-red-100' : 'text-emerald-200'}`}>
              Meds
            </span>
            <span className="text-xs sm:text-sm font-black block mt-0.5 tabular-nums">
              {overdueMedsCount > 0
                ? `${overdueMedsCount} Late`
                : medications.length === 0
                ? 'None'
                : `${takenMedsCount}/${medications.length}`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              setActiveTab('tasks');
            }}
            className={`p-2 rounded-xl text-left transition-all cursor-pointer ${
              overdueRemindersCount > 0
                ? activeTab === 'tasks'
                  ? 'bg-red-600 ring-2 ring-white shadow-xs'
                  : 'bg-red-600/85 hover:bg-red-600 ring-1 ring-red-300'
                : activeTab === 'tasks'
                ? 'bg-white/25 ring-2 ring-white/80 shadow-xs'
                : 'bg-white/10 hover:bg-white/15'
            }`}
          >
            <span className={`text-[10px] uppercase tracking-wider font-bold block ${overdueRemindersCount > 0 ? 'text-red-100' : 'text-emerald-200'}`}>
              Tasks
            </span>
            <span className="text-xs sm:text-sm font-black block mt-0.5 tabular-nums">
              {overdueRemindersCount > 0 ? `${overdueRemindersCount} Late` : `${pendingReminders.length} Due`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              setActiveTab('home');
            }}
            className={`p-2 rounded-xl text-left transition-all cursor-pointer ${
              activeTab === 'home'
                ? 'bg-white/25 ring-2 ring-white/80 shadow-xs'
                : 'bg-white/10 hover:bg-white/15'
            }`}
          >
            <span className="text-[10px] uppercase tracking-wider text-emerald-200 font-bold block">Home</span>
            <span className="text-xs sm:text-sm font-black block mt-0.5 tabular-nums">
              {ac.targetTemp}°F · {activeLightsCount}L
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              setActiveTab('safety');
            }}
            className={`p-2 rounded-xl text-left transition-all cursor-pointer ${
              activeTab === 'safety'
                ? 'bg-white/25 ring-2 ring-white/80 shadow-xs'
                : 'bg-white/10 hover:bg-white/15'
            }`}
          >
            <span className="text-[10px] uppercase tracking-wider text-emerald-200 font-bold block">Sensor</span>
            <span className="text-xs sm:text-sm font-black block mt-0.5 tabular-nums">
              {fallSensor.batteryLevel}%
            </span>
          </button>
        </div>
      </div>

      {/* Segmented Workspace Tabs */}
      <div
        className={`p-1 rounded-2xl border grid grid-cols-4 gap-1 ${
          isHighContrast
            ? 'bg-zinc-900 border-white'
            : 'bg-white border-slate-200 shadow-2xs'
        }`}
      >
        {[
          {
            id: 'meds' as CaregiverTab,
            label: 'Meds',
            badge: untakenMedsCount,
          },
          {
            id: 'tasks' as CaregiverTab,
            label: 'Tasks',
            badge: pendingReminders.length,
          },
          {
            id: 'home' as CaregiverTab,
            label: 'Home',
            badge: activeLightsCount,
          },
          {
            id: 'safety' as CaregiverTab,
            label: 'Safety',
            badge: notificationsLog.length,
          },
        ].map(tab => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundFx.playClick();
                setActiveTab(tab.id);
              }}
              className={`py-2 px-1.5 sm:px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                active
                  ? isHighContrast
                    ? 'bg-yellow-400 text-black'
                    : 'bg-emerald-600 text-white shadow-xs'
                  : isHighContrast
                  ? 'text-zinc-300 hover:bg-zinc-800'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="truncate">{tab.label}</span>
              {tab.badge > 0 && (
                <span
                  className={`text-[10px] font-black px-1.5 py-0.2 rounded-full tabular-nums ${
                    active
                      ? isHighContrast
                        ? 'bg-black text-yellow-300'
                        : 'bg-white/25 text-white'
                      : isHighContrast
                      ? 'bg-zinc-800 text-yellow-300'
                      : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {sentMessageFeedback && (
        <div className="p-3 rounded-2xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Voice message broadcast to {seniorFirstName}&apos;s speaker!</span>
        </div>
      )}

      {/* TAB 1: MEDS (Only Medicines) */}
      {activeTab === 'meds' && (
        <div className="space-y-3.5">
          {/* Medication Adherence */}
          <div
            className={`p-4 rounded-2xl border ${
              isHighContrast
                ? 'bg-black border-2 border-white text-white'
                : 'bg-white border-slate-200 shadow-2xs text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Pill className="w-4.5 h-4.5 text-purple-600 shrink-0" />
                <h3 className="text-sm sm:text-base font-black">Medications Today</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setActiveScreen('medications');
                }}
                className={`text-xs font-extrabold flex items-center gap-0.5 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  isHighContrast
                    ? 'bg-zinc-900 text-yellow-300 border border-yellow-300'
                    : 'bg-purple-50 hover:bg-purple-100 text-purple-800'
                }`}
              >
                <span>Manage &amp; History</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {medications.length === 0 ? (
              <div
                className={`p-4 rounded-xl border border-dashed text-center text-xs ${
                  isHighContrast ? 'border-zinc-700 text-zinc-300' : 'border-slate-300 text-slate-600 bg-slate-50/70'
                }`}
              >
                No medications scheduled yet for {seniorFirstName}. Tap <strong>Manage &amp; History</strong> to add prescriptions.
              </div>
            ) : (
              <div className="space-y-2">
                {medications.map(med => {
                  const isOverdue = isMedicationOverdue(med, currentTime);
                  return (
                  <div
                    key={med.id}
                    className={`p-2.5 sm:p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                      isOverdue
                        ? isHighContrast
                          ? 'bg-red-950 border-red-400 text-white'
                          : 'bg-red-50 border-red-300 text-slate-900'
                        : isHighContrast
                        ? 'bg-zinc-900 border-zinc-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-bold block truncate">
                        {med.name} <span className="font-semibold opacity-75">({med.dosage})</span>
                      </span>
                      <span
                        className={`text-[11px] block truncate ${
                          isOverdue
                            ? isHighContrast
                              ? 'text-yellow-300 font-black'
                              : 'text-red-700 font-extrabold'
                            : isHighContrast
                            ? 'text-zinc-300'
                            : 'text-slate-600'
                        }`}
                      >
                        {med.timing}
                        {isOverdue ? ' · Overdue' : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => (med.takenToday ? unmarkMedicationTaken(med.id) : markMedicationTaken(med.id))}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1 shrink-0 transition-all active:scale-95 cursor-pointer ${
                        med.takenToday
                          ? isHighContrast
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-400'
                            : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : isOverdue
                          ? 'bg-red-600 text-white hover:bg-red-700 shadow-xs'
                          : isHighContrast
                          ? 'bg-yellow-400 text-black'
                          : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                      }`}
                    >
                      {med.takenToday ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{med.takenAt || 'Taken'}</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          <span>{isOverdue ? 'Overdue · Mark' : 'Mark Taken'}</span>
                        </>
                      )}
                    </button>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: TASKS (Only Reminders) */}
      {activeTab === 'tasks' && (
        <div className="space-y-3.5">
          {/* Today's Reminders */}
          <div
            className={`p-4 rounded-2xl border ${
              isHighContrast
                ? 'bg-black border-2 border-white text-white'
                : 'bg-white border-slate-200 shadow-2xs text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4.5 h-4.5 text-indigo-600 shrink-0" />
                <h3 className="text-sm sm:text-base font-black">Reminders Schedule</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setActiveScreen('reminders');
                }}
                className={`text-xs font-extrabold flex items-center gap-0.5 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  isHighContrast
                    ? 'bg-zinc-900 text-yellow-300 border border-yellow-300'
                    : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800'
                }`}
              >
                <span>Manage All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {reminders.length === 0 ? (
              <div
                className={`p-4 rounded-xl border border-dashed text-center text-xs ${
                  isHighContrast ? 'border-zinc-700 text-zinc-300' : 'border-slate-300 text-slate-600 bg-slate-50/70'
                }`}
              >
                No reminders set for {seniorFirstName} yet. Tap <strong>Manage All</strong> to schedule tasks.
              </div>
            ) : (
              <div className="space-y-2">
                {reminders.map(rem => {
                  const isOverdue = isReminderOverdue(rem, currentTime);
                  return (
                  <button
                    key={rem.id}
                    type="button"
                    onClick={() => toggleReminder(rem.id)}
                    className={`w-full p-2.5 sm:p-3 rounded-xl border flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                      rem.completed
                        ? isHighContrast
                          ? 'bg-zinc-950 border-zinc-800 text-zinc-400 line-through'
                          : 'bg-slate-50 border-slate-200 text-slate-500 line-through'
                        : isOverdue
                        ? isHighContrast
                          ? 'bg-red-950 border-red-400 text-white'
                          : 'bg-red-50 border-red-300 hover:border-red-400 text-slate-900'
                        : isHighContrast
                        ? 'bg-zinc-900 border-zinc-700 text-white'
                        : 'bg-white border-slate-200 hover:border-indigo-300 text-slate-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-bold block truncate">{rem.title}</span>
                      <span
                        className={`text-[11px] ${
                          isOverdue
                            ? isHighContrast
                              ? 'text-yellow-300 font-black'
                              : 'text-red-700 font-extrabold'
                            : 'opacity-75'
                        }`}
                      >
                        {rem.time} · {rem.scheduleType === 'daily' ? 'Daily' : rem.dateLabel}
                        {isOverdue ? ' · Past due' : ''}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                        rem.completed
                          ? 'bg-emerald-100 text-emerald-800'
                          : isOverdue
                          ? 'bg-red-600 text-white animate-pulse'
                          : 'bg-indigo-100 text-indigo-800'
                      }`}
                    >
                      {rem.completed ? 'Done' : isOverdue ? 'Overdue' : 'Pending'}
                    </span>
                  </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: HOME & VOICE (Voice Broadcast, AC Climate, Lights, Cameras & GPS Shortcuts) */}
      {activeTab === 'home' && (
        <div className="space-y-3.5">
          {/* Quick Remote Voice Announcement */}
          <div
            className={`p-4 rounded-2xl border ${
              isHighContrast
                ? 'bg-black border-2 border-white text-white'
                : 'bg-white border-slate-200 shadow-2xs text-slate-900'
            }`}
          >
            <h3 className="text-sm font-black mb-1">
              Quick Voice Broadcast to {seniorFirstName}
            </h3>
            <form onSubmit={handleSendMessage} className="flex gap-2 mt-2">
              <input
                type="text"
                value={messageToSenior}
                onChange={e => setMessageToSenior(e.target.value)}
                placeholder={`e.g. Hi ${seniorFirstName}, checking in on you!`}
                className={`flex-1 h-11 px-3.5 rounded-xl border text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none ${
                  isHighContrast
                    ? 'bg-zinc-900 border-zinc-700 text-white placeholder-zinc-400'
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-500'
                }`}
              />
              <button
                type="submit"
                disabled={!messageToSenior.trim()}
                className="px-4 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Speak</span>
              </button>
            </form>
          </div>

          {/* AC Climate Control */}
          <div
            className={`p-4 rounded-2xl border ${
              isHighContrast
                ? 'bg-black border-2 border-white text-white'
                : 'bg-white border-slate-200 shadow-2xs text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Thermometer className="w-4.5 h-4.5 text-sky-600 shrink-0" />
                <div>
                  <h3 className="text-sm sm:text-base font-black leading-tight">Climate Control (AC)</h3>
                  <p className={`text-[11px] font-semibold ${isHighContrast ? 'text-zinc-300' : 'text-slate-600'}`}>
                    {ac.room} · Current {ac.currentTemp}°F · Mode: <span className="uppercase">{ac.mode}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateAC({ power: !ac.power })}
                className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                  ac.power
                    ? 'bg-sky-600 text-white shadow-xs'
                    : isHighContrast
                    ? 'bg-zinc-800 text-zinc-300 border border-zinc-700'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{ac.power ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => adjustACTemp(-1)}
                  disabled={ac.targetTemp <= AC_MIN_TEMP}
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                    isHighContrast ? 'bg-zinc-900 border-white text-white' : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-900'
                  }`}
                  aria-label="Decrease AC temperature"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <div className="px-3 text-center">
                  <span className="text-2xl font-black tabular-nums block leading-none">{ac.targetTemp}°F</span>
                  <span className={`text-[10px] font-bold ${isHighContrast ? 'text-zinc-300' : 'text-slate-500'}`}>
                    {AC_MIN_TEMP}°–{AC_MAX_TEMP}°F
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => adjustACTemp(1)}
                  disabled={ac.targetTemp >= AC_MAX_TEMP}
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                    isHighContrast ? 'bg-zinc-900 border-white text-white' : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-900'
                  }`}
                  aria-label="Increase AC temperature"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="flex gap-1.5">
                {(['cool', 'heat', 'eco'] as const).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateAC({ mode, power: true })}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase transition-colors cursor-pointer ${
                      ac.mode === mode && ac.power
                        ? 'bg-sky-600 text-white'
                        : isHighContrast
                        ? 'bg-zinc-900 text-zinc-300 border border-zinc-700'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Room Lights Control */}
          <div
            className={`p-4 rounded-2xl border ${
              isHighContrast
                ? 'bg-black border-2 border-white text-white'
                : 'bg-white border-slate-200 shadow-2xs text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4.5 h-4.5 text-amber-500 shrink-0" />
                <h3 className="text-sm sm:text-base font-black">Room Lights</h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAllLights(true)}
                  className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-extrabold cursor-pointer"
                >
                  All On
                </button>
                <button
                  type="button"
                  onClick={() => setAllLights(false)}
                  className="px-2.5 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-[11px] font-extrabold cursor-pointer"
                >
                  All Off
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              {lights.map(light => (
                <button
                  key={light.id}
                  type="button"
                  onClick={() => toggleLight(light.id)}
                  className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-colors cursor-pointer ${
                    light.isOn
                      ? isHighContrast
                        ? 'bg-yellow-400 text-black border-yellow-300 font-bold'
                        : 'bg-amber-50 border-amber-300 text-amber-950 font-bold'
                      : isHighContrast
                      ? 'bg-zinc-900 border-zinc-700 text-zinc-300'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="font-bold block truncate">{light.name}</span>
                    <span className="text-[10px] opacity-75">{light.isOn ? `${light.brightness}%` : 'Off'}</span>
                  </div>
                  <span
                    className={`font-black text-[11px] px-1.5 py-0.5 rounded ${
                      light.isOn
                        ? isHighContrast
                          ? 'bg-black text-yellow-300'
                          : 'bg-amber-200 text-amber-950'
                        : isHighContrast
                        ? 'bg-zinc-800 text-zinc-300'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {light.isOn ? 'ON' : 'OFF'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Live Monitoring Shortcuts */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setActiveScreen('camera');
              }}
              className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all active:scale-95 cursor-pointer ${
                isHighContrast
                  ? 'bg-black border-2 border-white text-white'
                  : 'bg-white border-slate-200 hover:border-cyan-400 text-slate-900 shadow-2xs'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-cyan-100 text-cyan-800 flex items-center justify-center shrink-0">
                  <Video className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-black block truncate">Cameras</span>
                  <span className="text-[10px] opacity-75 block truncate">3 Live Feeds</span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 opacity-60 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setActiveScreen('location');
              }}
              className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all active:scale-95 cursor-pointer ${
                isHighContrast
                  ? 'bg-black border-2 border-white text-white'
                  : 'bg-white border-slate-200 hover:border-emerald-400 text-slate-900 shadow-2xs'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                  <MapPin className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-black block truncate">GPS Zone</span>
                  <span className="text-[10px] opacity-75 block truncate">Inside Home</span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 opacity-60 shrink-0" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: SAFETY & LOG (Push/SMS Log + Wearable Sensor + Rollover) */}
      {activeTab === 'safety' && (
        <div className="space-y-3.5">
          {/* Push & SMS Dispatch Log */}
          <div
            className={`p-4 rounded-2xl border ${
              isHighContrast
                ? 'bg-black border-2 border-white text-white'
                : 'bg-white border-slate-200 shadow-2xs text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4.5 h-4.5 text-blue-600" />
                <h3 className="text-sm sm:text-base font-black">Push &amp; SMS Dispatch Log</h3>
              </div>
              <span className="text-[11px] font-bold opacity-75">
                {notificationsLog.length} Events
              </span>
            </div>

            {notificationsLog.length === 0 ? (
              <div
                className={`p-4 rounded-xl border border-dashed text-center text-xs ${
                  isHighContrast ? 'border-zinc-700 text-zinc-300' : 'border-slate-300 text-slate-600 bg-slate-50'
                }`}
              >
                No alerts logged for {seniorName} yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {notificationsLog.map(notif => (
                  <div
                    key={notif.id}
                    className={`p-3 rounded-xl border text-xs relative ${
                      notif.type === 'fall'
                        ? isHighContrast
                          ? 'bg-zinc-900 border-red-500 text-red-300'
                          : 'bg-red-50 border-red-300 text-red-950'
                        : notif.type === 'sms'
                        ? isHighContrast
                          ? 'bg-zinc-900 border-emerald-400 text-emerald-300'
                          : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : isHighContrast
                        ? 'bg-zinc-900 border-zinc-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-bold mb-1">
                      <span className="flex items-center gap-1.5 min-w-0 truncate">
                        {notif.type === 'fall' && <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />}
                        {notif.type === 'sms' && <MessageSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                        <span className="truncate">{notif.title}</span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] opacity-75">{notif.timestamp}</span>
                        <button
                          type="button"
                          onClick={() => dismissNotification(notif.id)}
                          aria-label="Dismiss alert"
                          className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="font-mono text-[11px] leading-relaxed">{notif.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Wearable Fall Sensor Card */}
          <div
            className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
              isHighContrast
                ? 'bg-black border-2 border-white text-white'
                : 'bg-white border-slate-200 shadow-2xs text-slate-900'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Activity className="w-4.5 h-4.5 animate-pulse" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-black truncate">{fallSensor.name}</h3>
                <p className="text-[11px] opacity-75">
                  {fallSensor.batteryLevel}% Battery · BLE 5.2 · {fallSensor.wearerMotionState.replace('_', ' ')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                triggerSimulatedFall();
              }}
              className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Simulate Fall</span>
            </button>
          </div>

          {/* Compact Morning Rollover Sync */}
          <div
            className={`p-4 rounded-2xl border ${
              isHighContrast
                ? 'bg-black border-2 border-amber-400 text-white'
                : 'bg-amber-50/60 border-amber-200 text-slate-900'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sun className="w-4.5 h-4.5 text-amber-600 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-black">Midnight Schedule Rollover</h3>
                  <p className="text-[11px] opacity-75">
                    {medications.length} meds reset · {reminders.filter(r => r.scheduleType === 'daily').length} daily tasks repeat
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const res = transitionToNextDay({ isSimulated: true });
                  setRolloverNotice(
                    `Morning reset complete: ${res.resetMedicationsCount} med(s) reset, ${res.discardedRemindersCount} completed today-only task(s) cleared, ${res.carriedOverRemindersCount} carried over.`
                  );
                  setTimeout(() => setRolloverNotice(null), 6000);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  isHighContrast
                    ? 'bg-zinc-900 border border-yellow-300 text-yellow-300'
                    : 'bg-white hover:bg-slate-100 border border-slate-300 text-slate-800'
                }`}
              >
                <Sun className="w-3.5 h-3.5 text-amber-500" />
                <span>Test Rollover</span>
              </button>
            </div>

            {rolloverNotice && (
              <div className="mt-2.5 p-2.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-bold">
                ☀️ {rolloverNotice}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
