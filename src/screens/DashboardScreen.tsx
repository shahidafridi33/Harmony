import React, { useState, useEffect } from 'react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';
import {
  Bell,
  MapPin,
  Zap,
  Video,
  Pill,
  AlertOctagon,
  Sun,
  Moon,
  CloudMoon,
  Sunrise,
  Sunset,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import { getAdaptiveWeather } from '../utils/weather';

export const DashboardScreen: React.FC = () => {
  const {
    currentUser,
    setActiveScreen,
    reminders,
    medications,
    lights,
    ac,
    contrastMode,
  } = useSmartHome();

  const handleCardClick = (screen: any) => {
    soundFx.playClick();
    setActiveScreen(screen);
  };

  // Dynamic greeting automatically based on local time
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const localHour = currentTime.getHours();

  const greeting =
    localHour >= 5 && localHour < 12
      ? 'Good morning'
      : localHour >= 12 && localHour < 17
      ? 'Good afternoon'
      : localHour >= 17 && localHour < 21
      ? 'Good evening'
      : 'Good night';

  const weather = getAdaptiveWeather(currentTime);
  const isHighContrast = contrastMode === 'high-contrast';

  // Senior's first name only (no last name)
  const firstName = currentUser.name.split(' ')[0] || currentUser.name;

  // Counts & stats for cards
  const pendingReminders = reminders.filter(r => !r.completed).length;
  const nextReminder = reminders.find(r => !r.completed);
  const untakenMeds = medications.filter(m => !m.takenToday).length;
  const nextMed = medications.find(m => !m.takenToday);
  const activeLightsCount = lights.filter(l => l.isOn).length;

  const cardBaseClass =
    'h-full min-h-0 p-2.5 sm:p-4 md:p-5 [@media(max-height:580px)]:p-2 rounded-2xl sm:rounded-3xl text-left border flex flex-col justify-between overflow-hidden break-words transition-all hover:scale-[1.01] active:scale-95 shadow-xs group cursor-pointer';

  return (
    <div className="flex-1 h-full min-h-0 w-full max-w-2xl lg:max-w-3xl mx-auto px-3 sm:px-5 py-2 sm:py-3 [@media(max-height:580px)]:py-1.5 flex flex-col gap-2 sm:gap-3 [@media(max-height:580px)]:gap-1.5 overflow-hidden">
      {/* Short & Compact Welcome Note (first name only) + Weather indicator */}
      <div
        className={`px-3 py-2 sm:px-4 sm:py-2.5 [@media(max-height:580px)]:py-1.5 rounded-2xl border flex items-center justify-between gap-2.5 transition-colors shrink-0 ${
          isHighContrast
            ? 'bg-black border-2 border-white text-white'
            : 'bg-white border-slate-200 text-slate-900 shadow-xs'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 sm:w-9 sm:h-9 [@media(max-height:580px)]:w-7 [@media(max-height:580px)]:h-7 rounded-xl flex items-center justify-center font-black text-sm sm:text-base shrink-0 ${
              isHighContrast ? 'bg-zinc-800 text-white border border-white' : 'bg-blue-100 text-blue-700'
            }`}
          >
            👋
          </div>
          <div className="min-w-0">
            <h2
              className={`text-sm sm:text-base md:text-lg font-black tracking-tight leading-tight truncate ${
                isHighContrast ? 'text-white' : 'text-slate-900'
              }`}
            >
              {greeting},{' '}
              <span className={isHighContrast ? 'text-yellow-300' : 'text-blue-600 font-extrabold'}>
                {firstName}
              </span>
            </h2>
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400 leading-tight [@media(max-height:500px)]:hidden">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="truncate">Home safe & sound</span>
            </div>
          </div>
        </div>

        {/* Compact Weather Badge */}
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1.5 [@media(max-height:580px)]:py-1 rounded-xl border shrink-0 text-xs sm:text-sm font-bold transition-colors ${
            isHighContrast
              ? 'bg-zinc-900 border-yellow-300 text-yellow-300'
              : weather.period === 'night'
              ? 'bg-indigo-50 border-indigo-100 text-indigo-900'
              : weather.period === 'evening'
              ? 'bg-purple-50 border-purple-100 text-purple-900'
              : 'bg-amber-50 border-amber-200 text-slate-800 shadow-2xs'
          }`}
          title={`${weather.condition}: ${weather.description}`}
        >
          {weather.iconType === 'moon' && (
            <Moon className={`w-4 h-4 shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-indigo-600'}`} />
          )}
          {weather.iconType === 'cloud-moon' && (
            <CloudMoon className={`w-4 h-4 shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-indigo-600'}`} />
          )}
          {weather.iconType === 'sunrise' && (
            <Sunrise className={`w-4 h-4 shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-amber-500'}`} />
          )}
          {weather.iconType === 'sunset' && (
            <Sunset className={`w-4 h-4 shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-purple-600'}`} />
          )}
          {weather.iconType === 'sun' && (
            <Sun className={`w-4 h-4 animate-spin-slow shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-amber-500'}`} />
          )}
          <span className="font-black tabular-nums">{weather.temperature}°F</span>
          <span
            className={`hidden xs:inline text-[11px] sm:text-xs font-semibold truncate max-w-[85px] ${
              isHighContrast ? 'text-yellow-200' : 'text-slate-600'
            }`}
          >
            · {weather.condition}
          </span>
        </div>
      </div>

      {/* 6 Dashboard Widgets Grid - Stretches to fit exact available viewport height across all phone/tablet/iPad aspect ratios */}
      <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-3 [@media(max-height:560px)_and_(min-width:520px)]:grid-cols-3 [@media(max-height:560px)_and_(min-width:520px)]:grid-rows-2 gap-2 sm:gap-3 [@media(max-height:580px)]:gap-1.5">
        {/* 1. Reminders */}
        <button
          onClick={() => handleCardClick('reminders')}
          className={`${cardBaseClass} ${
            isHighContrast
              ? 'bg-black border-2 border-white hover:border-yellow-300 text-white'
              : 'bg-white border-slate-200 hover:border-indigo-400 hover:shadow-sm text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between gap-1 w-full shrink-0">
            <div
              className={`w-7 h-7 sm:w-9 sm:h-9 md:w-11 md:h-11 [@media(max-height:580px)]:w-6 [@media(max-height:580px)]:h-6 rounded-xl flex items-center justify-center shrink-0 ${
                isHighContrast ? 'bg-zinc-900 text-yellow-300 border border-yellow-300/40' : 'bg-indigo-100 text-indigo-800'
              }`}
            >
              <Bell className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 [@media(max-height:580px)]:w-3.5 [@media(max-height:580px)]:h-3.5" />
            </div>
            <span
              className={`text-[10px] sm:text-xs font-black px-2 py-0.5 rounded-full truncate ${
                isHighContrast ? 'bg-zinc-800 text-yellow-300 border border-yellow-300/40' : 'bg-indigo-100 text-indigo-900'
              }`}
            >
              {pendingReminders} Due
            </span>
          </div>
          <div className="min-w-0 w-full my-auto py-0.5">
            <h3
              className={`text-sm sm:text-base md:text-xl font-black tracking-tight leading-snug truncate ${
                isHighContrast ? 'text-white' : 'text-slate-900'
              }`}
            >
              Reminders
            </h3>
            <p
              className={`text-[11px] sm:text-xs md:text-sm font-semibold truncate leading-tight mt-0.5 ${
                isHighContrast ? 'text-zinc-300' : 'text-slate-600'
              }`}
            >
              {nextReminder ? `${nextReminder.title} · ${nextReminder.time}` : 'All caught up!'}
            </p>
          </div>
          <div
            className={`flex items-center text-[10px] sm:text-xs md:text-sm font-extrabold gap-0.5 shrink-0 [@media(max-height:500px)]:hidden ${
              isHighContrast ? 'text-yellow-300' : 'text-indigo-700'
            }`}
          >
            <span>View all</span>
            <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>

        {/* 2. Location */}
        <button
          onClick={() => handleCardClick('location')}
          className={`${cardBaseClass} ${
            isHighContrast
              ? 'bg-black border-2 border-white hover:border-yellow-300 text-white'
              : 'bg-white border-slate-200 hover:border-emerald-400 hover:shadow-sm text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between gap-1 w-full shrink-0">
            <div
              className={`w-7 h-7 sm:w-9 sm:h-9 md:w-11 md:h-11 [@media(max-height:580px)]:w-6 [@media(max-height:580px)]:h-6 rounded-xl flex items-center justify-center shrink-0 ${
                isHighContrast ? 'bg-zinc-900 text-emerald-300 border border-emerald-400/40' : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              <MapPin className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 [@media(max-height:580px)]:w-3.5 [@media(max-height:580px)]:h-3.5" />
            </div>
            <span
              className={`text-[10px] sm:text-xs font-black px-2 py-0.5 rounded-full flex items-center gap-1 ${
                isHighContrast ? 'bg-zinc-800 text-emerald-300 border border-emerald-400/40' : 'bg-emerald-100 text-emerald-900'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
              <span className="truncate">Safe Zone</span>
            </span>
          </div>
          <div className="min-w-0 w-full my-auto py-0.5">
            <h3
              className={`text-sm sm:text-base md:text-xl font-black tracking-tight leading-snug truncate ${
                isHighContrast ? 'text-white' : 'text-slate-900'
              }`}
            >
              Location
            </h3>
            <p
              className={`text-[11px] sm:text-xs md:text-sm font-semibold truncate leading-tight mt-0.5 ${
                isHighContrast ? 'text-zinc-300' : 'text-slate-600'
              }`}
            >
              Inside Home · Living Room
            </p>
          </div>
          <div
            className={`flex items-center text-[10px] sm:text-xs md:text-sm font-extrabold gap-0.5 shrink-0 [@media(max-height:500px)]:hidden ${
              isHighContrast ? 'text-yellow-300' : 'text-emerald-700'
            }`}
          >
            <span>Open map</span>
            <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>

        {/* 3. Appliances */}
        <button
          onClick={() => handleCardClick('appliances')}
          className={`${cardBaseClass} ${
            isHighContrast
              ? 'bg-black border-2 border-white hover:border-yellow-300 text-white'
              : 'bg-white border-slate-200 hover:border-amber-400 hover:shadow-sm text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between gap-1 w-full shrink-0">
            <div
              className={`w-7 h-7 sm:w-9 sm:h-9 md:w-11 md:h-11 [@media(max-height:580px)]:w-6 [@media(max-height:580px)]:h-6 rounded-xl flex items-center justify-center shrink-0 ${
                isHighContrast ? 'bg-zinc-900 text-yellow-300 border border-yellow-300/40' : 'bg-amber-100 text-amber-800'
              }`}
            >
              <Zap className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 [@media(max-height:580px)]:w-3.5 [@media(max-height:580px)]:h-3.5" />
            </div>
            <span
              className={`text-[10px] sm:text-xs font-black px-2 py-0.5 rounded-full truncate ${
                isHighContrast ? 'bg-zinc-800 text-yellow-300 border border-yellow-300/40' : 'bg-amber-100 text-amber-900'
              }`}
            >
              AC {ac.targetTemp}°F
            </span>
          </div>
          <div className="min-w-0 w-full my-auto py-0.5">
            <h3
              className={`text-sm sm:text-base md:text-xl font-black tracking-tight leading-snug truncate ${
                isHighContrast ? 'text-white' : 'text-slate-900'
              }`}
            >
              Appliances
            </h3>
            <p
              className={`text-[11px] sm:text-xs md:text-sm font-semibold truncate leading-tight mt-0.5 ${
                isHighContrast ? 'text-zinc-300' : 'text-slate-600'
              }`}
            >
              {activeLightsCount} lights on · AC {ac.fan}
            </p>
          </div>
          <div
            className={`flex items-center text-[10px] sm:text-xs md:text-sm font-extrabold gap-0.5 shrink-0 [@media(max-height:500px)]:hidden ${
              isHighContrast ? 'text-yellow-300' : 'text-amber-700'
            }`}
          >
            <span>Lights & AC</span>
            <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>

        {/* 4. Camera */}
        <button
          onClick={() => handleCardClick('camera')}
          className={`${cardBaseClass} ${
            isHighContrast
              ? 'bg-black border-2 border-white hover:border-yellow-300 text-white'
              : 'bg-white border-slate-200 hover:border-cyan-400 hover:shadow-sm text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between gap-1 w-full shrink-0">
            <div
              className={`w-7 h-7 sm:w-9 sm:h-9 md:w-11 md:h-11 [@media(max-height:580px)]:w-6 [@media(max-height:580px)]:h-6 rounded-xl flex items-center justify-center shrink-0 ${
                isHighContrast ? 'bg-zinc-900 text-cyan-300 border border-cyan-400/40' : 'bg-cyan-100 text-cyan-800'
              }`}
            >
              <Video className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 [@media(max-height:580px)]:w-3.5 [@media(max-height:580px)]:h-3.5" />
            </div>
            <span
              className={`text-[10px] sm:text-xs font-black px-2 py-0.5 rounded-full truncate ${
                isHighContrast ? 'bg-zinc-800 text-cyan-300 border border-cyan-400/40' : 'bg-cyan-100 text-cyan-900'
              }`}
            >
              3 Online
            </span>
          </div>
          <div className="min-w-0 w-full my-auto py-0.5">
            <h3
              className={`text-sm sm:text-base md:text-xl font-black tracking-tight leading-snug truncate ${
                isHighContrast ? 'text-white' : 'text-slate-900'
              }`}
            >
              Camera
            </h3>
            <p
              className={`text-[11px] sm:text-xs md:text-sm font-semibold truncate leading-tight mt-0.5 ${
                isHighContrast ? 'text-zinc-300' : 'text-slate-600'
              }`}
            >
              Front door & indoor view
            </p>
          </div>
          <div
            className={`flex items-center text-[10px] sm:text-xs md:text-sm font-extrabold gap-0.5 shrink-0 [@media(max-height:500px)]:hidden ${
              isHighContrast ? 'text-yellow-300' : 'text-cyan-700'
            }`}
          >
            <span>View feed</span>
            <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>

        {/* 5. Medications */}
        <button
          onClick={() => handleCardClick('medications')}
          className={`${cardBaseClass} ${
            isHighContrast
              ? 'bg-black border-2 border-white hover:border-yellow-300 text-white'
              : 'bg-white border-slate-200 hover:border-purple-400 hover:shadow-sm text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between gap-1 w-full shrink-0">
            <div
              className={`w-7 h-7 sm:w-9 sm:h-9 md:w-11 md:h-11 [@media(max-height:580px)]:w-6 [@media(max-height:580px)]:h-6 rounded-xl flex items-center justify-center shrink-0 ${
                isHighContrast ? 'bg-zinc-900 text-purple-300 border border-purple-400/40' : 'bg-purple-100 text-purple-800'
              }`}
            >
              <Pill className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 [@media(max-height:580px)]:w-3.5 [@media(max-height:580px)]:h-3.5" />
            </div>
            {untakenMeds > 0 ? (
              <span
                className={`text-[10px] sm:text-xs font-black px-2 py-0.5 rounded-full truncate ${
                  isHighContrast ? 'bg-zinc-800 text-purple-300 border border-purple-400/40' : 'bg-purple-100 text-purple-900'
                }`}
              >
                {untakenMeds} Due
              </span>
            ) : (
              <span
                className={`text-[10px] sm:text-xs font-black px-2 py-0.5 rounded-full flex items-center gap-1 ${
                  isHighContrast ? 'bg-zinc-800 text-emerald-300 border border-emerald-400/40' : 'bg-emerald-100 text-emerald-900'
                }`}
              >
                <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600" /> <span className="truncate">Done</span>
              </span>
            )}
          </div>
          <div className="min-w-0 w-full my-auto py-0.5">
            <h3
              className={`text-sm sm:text-base md:text-xl font-black tracking-tight leading-snug truncate ${
                isHighContrast ? 'text-white' : 'text-slate-900'
              }`}
            >
              Medications
            </h3>
            <p
              className={`text-[11px] sm:text-xs md:text-sm font-semibold truncate leading-tight mt-0.5 ${
                isHighContrast ? 'text-zinc-300' : 'text-slate-600'
              }`}
            >
              {nextMed ? `${nextMed.name} · ${nextMed.timing}` : 'All pills taken today'}
            </p>
          </div>
          <div
            className={`flex items-center text-[10px] sm:text-xs md:text-sm font-extrabold gap-0.5 shrink-0 [@media(max-height:500px)]:hidden ${
              isHighContrast ? 'text-yellow-300' : 'text-purple-700'
            }`}
          >
            <span>Check pills</span>
            <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>

        {/* 6. Emergency (SOS) */}
        <button
          onClick={() => handleCardClick('emergency')}
          className={`${cardBaseClass} ${
            isHighContrast
              ? 'bg-red-950 border-2 border-red-500 text-white'
              : 'bg-red-50 border-red-300 hover:border-red-500 hover:shadow-sm text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between gap-1 w-full shrink-0">
            <div className="w-7 h-7 sm:w-9 sm:h-9 md:w-11 md:h-11 [@media(max-height:580px)]:w-6 [@media(max-height:580px)]:h-6 rounded-xl bg-red-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <AlertOctagon className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 [@media(max-height:580px)]:w-3.5 [@media(max-height:580px)]:h-3.5" />
            </div>
            <span className="text-[10px] sm:text-xs font-black px-2 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200 truncate">
              SOS
            </span>
          </div>
          <div className="min-w-0 w-full my-auto py-0.5">
            <h3
              className={`text-sm sm:text-base md:text-xl font-black tracking-tight leading-snug truncate ${
                isHighContrast ? 'text-white' : 'text-red-900'
              }`}
            >
              Emergency
            </h3>
            <p
              className={`text-[11px] sm:text-xs md:text-sm font-bold truncate leading-tight mt-0.5 ${
                isHighContrast ? 'text-zinc-200' : 'text-red-800'
              }`}
            >
              Instant SOS &amp; family
            </p>
          </div>
          <div
            className={`flex items-center text-[10px] sm:text-xs md:text-sm font-extrabold gap-0.5 shrink-0 [@media(max-height:500px)]:hidden ${
              isHighContrast ? 'text-yellow-300' : 'text-red-800'
            }`}
          >
            <span>Open SOS</span>
            <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>
      </div>
    </div>
  );
};
