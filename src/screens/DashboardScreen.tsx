import React from 'react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';
import {
  Bell,
  MapPin,
  Zap,
  Video,
  Pill,
  AlertOctagon,
  AlertTriangle,
  Sun,
  Moon,
  CloudMoon,
  Sunrise,
  Sunset,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import { getAdaptiveWeather } from '../utils/weather';
import { useDeviceLocalClock } from '../hooks/useDeviceLocalClock';
import {
  isMedicationOverdue,
  isReminderOverdue,
} from '../utils/timeSort';

export const DashboardScreen: React.FC = () => {
  const {
    currentUser,
    setActiveScreen,
    reminders,
    medications,
    lights,
    ac,
    contrastMode,
    fontSize,
  } = useSmartHome();

  const handleCardClick = (screen: any) => {
    soundFx.playClick();
    setActiveScreen(screen);
  };

  // Live local device clock (phone or computer) for greeting, weather, and overdue alerts
  const currentTime = useDeviceLocalClock(5000);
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
  const isGiant = fontSize === 'extra-large';
  const isLarge = fontSize === 'large';

  // Senior's first name only (no last name)
  const firstName = currentUser.name.split(' ')[0] || currentUser.name;

  // Counts, overdue status (against device local clock), and stats for cards
  const pendingRemindersList = reminders.filter(r => !r.completed);
  const overdueRemindersList = pendingRemindersList.filter(r => isReminderOverdue(r, currentTime));
  const pendingReminders = pendingRemindersList.length;
  const hasOverdueReminders = overdueRemindersList.length > 0;
  const featuredReminder = overdueRemindersList[0] || pendingRemindersList[0];

  const untakenMedsList = medications.filter(m => !m.takenToday);
  const overdueMedsList = untakenMedsList.filter(m => isMedicationOverdue(m, currentTime));
  const untakenMeds = untakenMedsList.length;
  const hasOverdueMeds = overdueMedsList.length > 0;
  const featuredMed = overdueMedsList[0] || untakenMedsList[0];

  const totalOverdueCount = overdueRemindersList.length + overdueMedsList.length;
  const activeLightsCount = lights.filter(l => l.isOn).length;

  // Balanced, non-clipping scaling across phone portrait (2x3), phone landscape (scrollable 3x2),
  // iPad landscape (3x2), and laptop fullscreen (3x2) across Regular (A), Large (A+), and Giant (A++) text sizes.
  const cardBaseClass = `${
    isGiant
      ? 'px-[10px] py-[10px] sm:px-[16px] sm:py-[14px] lg:px-[22px] lg:py-[18px]'
      : 'px-[12px] py-[11px] sm:px-[18px] sm:py-[16px] lg:px-[24px] lg:py-[20px]'
  } w-full min-w-0 [@media(min-height:541px)]:h-full min-h-[124px] [@media(max-height:540px)]:min-h-[152px] [@media(max-height:540px)]:p-[14px] [@media(orientation:landscape)_and_(min-width:540px)_and_(min-height:541px)]:min-h-[152px] [@media(min-width:1024px)_and_(min-height:541px)]:min-h-[176px] rounded-2xl sm:rounded-3xl text-left border flex flex-col justify-between gap-[8px] sm:gap-[10px] overflow-hidden transition-all hover:scale-[1.01] active:scale-[0.98] shadow-xs group cursor-pointer`;

  const iconBoxBase = `${
    isGiant
      ? 'w-[34px] h-[34px] sm:w-[40px] sm:h-[40px] lg:w-[48px] lg:h-[48px]'
      : isLarge
      ? 'w-[36px] h-[36px] sm:w-[42px] sm:h-[42px] lg:w-[50px] lg:h-[50px]'
      : 'w-[38px] h-[38px] sm:w-[44px] sm:h-[44px] lg:w-[52px] lg:h-[52px]'
  } rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0`;

  const iconSvgBase = `${
    isGiant
      ? 'w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] lg:w-[24px] lg:h-[24px]'
      : isLarge
      ? 'w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] lg:w-[25px] lg:h-[25px]'
      : 'w-[20px] h-[20px] sm:w-[22px] sm:h-[22px] lg:w-[26px] lg:h-[26px]'
  } shrink-0`;

  const badgeBase = `${
    isGiant
      ? 'text-[11.5px] sm:text-[12.5px] lg:text-[14.5px] px-[7px] py-[2px] sm:px-[10px] sm:py-[3px]'
      : isLarge
      ? 'text-[11px] sm:text-[12px] lg:text-[13.5px] px-[7px] py-[2px] sm:px-[10px] sm:py-[3px]'
      : 'text-[10px] sm:text-[11px] lg:text-[12.5px] px-[7px] py-[2px] sm:px-[9px] sm:py-[3px]'
  } font-black rounded-full whitespace-nowrap shrink-0 max-w-[68%] truncate`;

  const titleBase = `${
    isGiant
      ? 'text-[19px] sm:text-[21px] lg:text-[28px]'
      : isLarge
      ? 'text-[17px] sm:text-[19px] lg:text-[24px]'
      : 'text-[15px] sm:text-[17px] lg:text-[20px]'
  } font-black tracking-tight leading-tight truncate`;

  const subtitleBase = `${
    isGiant
      ? 'text-[13.5px] sm:text-[14.5px] lg:text-[17.5px]'
      : isLarge
      ? 'text-[12.5px] sm:text-[13.5px] lg:text-[16px]'
      : 'text-[11.5px] sm:text-[12.5px] lg:text-[14px]'
  } font-semibold leading-snug mt-1 line-clamp-2`;

  const footerBase = `${
    isGiant
      ? 'text-[12.5px] sm:text-[13.5px] lg:text-[15.5px]'
      : isLarge
      ? 'text-[11.5px] sm:text-[12.5px] lg:text-[14.5px]'
      : 'text-[10.5px] sm:text-[11.5px] lg:text-[13px]'
  } flex items-center font-extrabold gap-0.5 shrink-0`;

  const chevronBase = `${
    isGiant
      ? 'w-[15px] h-[15px] sm:w-[17px] sm:h-[17px]'
      : isLarge
      ? 'w-[14px] h-[14px] sm:w-[16px] sm:h-[16px]'
      : 'w-[13px] h-[13px] sm:w-[15px] sm:h-[15px]'
  } group-hover:translate-x-0.5 transition-transform shrink-0`;

  return (
    <div className="flex-1 [@media(min-height:541px)]:h-full min-h-0 w-full max-w-2xl md:max-w-4xl lg:max-w-6xl mx-auto px-[10px] sm:px-5 lg:px-8 py-[8px] sm:py-3.5 lg:py-5 [@media(max-height:540px)]:py-3 flex flex-col gap-[8px] sm:gap-3.5 lg:gap-4 [@media(max-height:540px)]:gap-3 [@media(min-height:541px)]:overflow-hidden">
      {/* Short & Compact Welcome Note (first name only) + Weather indicator */}
      <div
        className={`px-[12px] py-[8px] sm:px-5 sm:py-3 rounded-2xl border flex items-center justify-between gap-3 transition-colors shrink-0 ${
          isHighContrast
            ? 'bg-black border-2 border-white text-white'
            : 'bg-white border-slate-200 text-slate-900 shadow-xs'
        }`}
      >
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div
            className={`w-[34px] h-[34px] sm:w-[40px] sm:h-[40px] rounded-xl flex items-center justify-center font-black text-[16px] sm:text-[19px] shrink-0 ${
              isHighContrast ? 'bg-zinc-800 text-white border border-white' : 'bg-blue-100 text-blue-700'
            }`}
          >
            👋
          </div>
          <div className="min-w-0">
            <h2
              className={`${
                isGiant
                  ? 'text-[18px] sm:text-[21px] lg:text-[26px]'
                  : isLarge
                  ? 'text-[16px] sm:text-[18px] lg:text-[22px]'
                  : 'text-[14px] sm:text-[16px] lg:text-[18px]'
              } font-black tracking-tight leading-tight truncate ${
                isHighContrast ? 'text-white' : 'text-slate-900'
              }`}
            >
              {greeting},{' '}
              <span className={isHighContrast ? 'text-yellow-300' : 'text-blue-600 font-extrabold'}>
                {firstName}
              </span>
            </h2>
            <div
              className={`flex items-center gap-1.5 ${
                isGiant
                  ? 'text-[13px] sm:text-[14.5px]'
                  : isLarge
                  ? 'text-[12px] sm:text-[13px]'
                  : 'text-[11px] sm:text-[12px]'
              } font-bold leading-tight ${
                totalOverdueCount > 0
                  ? isHighContrast
                    ? 'text-red-300'
                    : 'text-red-700'
                  : isHighContrast
                  ? 'text-emerald-300'
                  : 'text-emerald-600'
              }`}
            >
              <span
                className={`w-[7px] h-[7px] rounded-full animate-pulse shrink-0 ${
                  totalOverdueCount > 0 ? 'bg-red-600' : 'bg-emerald-500'
                }`}
              />
              <span className="truncate">
                {totalOverdueCount > 0
                  ? `${totalOverdueCount} overdue ${totalOverdueCount === 1 ? 'item' : 'items'} past due`
                  : 'Home safe & sound'}
              </span>
            </div>
          </div>
        </div>

        {/* Compact Weather Badge */}
        <div
          className={`flex items-center gap-1.5 px-[9px] sm:px-[12px] py-[6px] sm:py-[8px] rounded-xl border shrink-0 ${
            isGiant
              ? 'text-[13.5px] sm:text-[15px]'
              : isLarge
              ? 'text-[12.5px] sm:text-[13.5px]'
              : 'text-[11.5px] sm:text-[13px]'
          } font-bold transition-colors ${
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
            <Moon className={`w-[15px] h-[15px] sm:w-[18px] sm:h-[18px] shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-indigo-600'}`} />
          )}
          {weather.iconType === 'cloud-moon' && (
            <CloudMoon className={`w-[15px] h-[15px] sm:w-[18px] sm:h-[18px] shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-indigo-600'}`} />
          )}
          {weather.iconType === 'sunrise' && (
            <Sunrise className={`w-[15px] h-[15px] sm:w-[18px] sm:h-[18px] shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-amber-500'}`} />
          )}
          {weather.iconType === 'sunset' && (
            <Sunset className={`w-[15px] h-[15px] sm:w-[18px] sm:h-[18px] shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-purple-600'}`} />
          )}
          {weather.iconType === 'sun' && (
            <Sun className={`w-[15px] h-[15px] sm:w-[18px] sm:h-[18px] animate-spin-slow shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-amber-500'}`} />
          )}
          <span className="font-black tabular-nums">{weather.temperature}°F</span>
          <span
            className={`hidden md:inline text-[13px] font-semibold whitespace-nowrap ${
              isHighContrast ? 'text-yellow-200' : 'text-slate-600'
            }`}
          >
            · {weather.condition}
          </span>
        </div>
      </div>

      {/* 6 Dashboard Widgets Grid: 2x3 on phone/iPad portrait, scrollable 3x2 on phone landscape, fit 3x2 on iPad landscape & laptop */}
      <div className="[@media(min-height:541px)]:flex-1 [@media(min-height:541px)]:min-h-0 [@media(min-height:541px)]:overflow-y-auto grid grid-cols-2 [@media(min-height:541px)]:grid-rows-3 [@media(orientation:landscape)_and_(min-width:540px)]:grid-cols-3 [@media(orientation:landscape)_and_(min-width:540px)_and_(min-height:541px)]:grid-rows-2 lg:grid-cols-3 [@media(min-width:1024px)_and_(min-height:541px)]:grid-rows-2 [@media(max-height:540px)]:auto-rows-fr gap-[8px] sm:gap-3.5 lg:gap-5 [@media(max-height:540px)]:gap-3 pb-1 [@media(max-height:540px)]:pb-4">
        {/* 1. Reminders */}
        <button
          onClick={() => handleCardClick('reminders')}
          className={`${cardBaseClass} ${
            hasOverdueReminders
              ? isHighContrast
                ? 'bg-red-950 border-2 border-red-400 ring-2 ring-red-400/40 text-white'
                : 'bg-red-50 border-2 border-red-500 ring-2 ring-red-500/20 hover:border-red-600 shadow-sm text-slate-900'
              : isHighContrast
              ? 'bg-black border-2 border-white hover:border-yellow-300 text-white'
              : 'bg-white border-slate-200 hover:border-indigo-400 hover:shadow-sm text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5 w-full shrink-0">
            <div
              className={`${iconBoxBase} ${
                hasOverdueReminders
                  ? 'bg-red-600 text-white shadow-xs'
                  : isHighContrast
                  ? 'bg-zinc-900 text-yellow-300 border border-yellow-300/40'
                  : 'bg-indigo-100 text-indigo-800'
              }`}
            >
              {hasOverdueReminders ? (
                <AlertTriangle className={iconSvgBase} />
              ) : (
                <Bell className={iconSvgBase} />
              )}
            </div>
            {hasOverdueReminders ? (
              <span
                className={`${badgeBase} bg-red-600 text-white shadow-xs animate-pulse flex items-center gap-1`}
              >
                <span>{overdueRemindersList.length} Overdue</span>
              </span>
            ) : (
              <span
                className={`${badgeBase} ${
                  isHighContrast ? 'bg-zinc-800 text-yellow-300 border border-yellow-300/40' : 'bg-indigo-100 text-indigo-900'
                }`}
              >
                {pendingReminders} Due
              </span>
            )}
          </div>
          <div className="min-w-0 w-full my-auto py-1">
            <h3
              className={`${titleBase} ${
                hasOverdueReminders
                  ? isHighContrast
                    ? 'text-white'
                    : 'text-red-950'
                  : isHighContrast
                  ? 'text-white'
                  : 'text-slate-900'
              }`}
            >
              Reminders
            </h3>
            <p
              className={`${subtitleBase} ${
                hasOverdueReminders
                  ? isHighContrast
                    ? 'text-red-200'
                    : 'text-red-900'
                  : isHighContrast
                  ? 'text-zinc-300'
                  : 'text-slate-600'
              }`}
            >
              {featuredReminder ? (
                <>
                  {featuredReminder.title} ·{' '}
                  <span
                    className={
                      hasOverdueReminders
                        ? isHighContrast
                          ? 'text-yellow-300 font-black underline'
                          : 'text-red-700 font-black'
                        : ''
                    }
                  >
                    {featuredReminder.time}
                    {hasOverdueReminders ? ' (Past due)' : ''}
                  </span>
                </>
              ) : (
                'All caught up!'
              )}
            </p>
          </div>
          <div
            className={`${footerBase} ${
              hasOverdueReminders
                ? isHighContrast
                  ? 'text-yellow-300'
                  : 'text-red-700'
                : isHighContrast
                ? 'text-yellow-300'
                : 'text-indigo-700'
            }`}
          >
            <span>{hasOverdueReminders ? 'Review overdue' : 'View all'}</span>
            <ChevronRight className={chevronBase} />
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
          <div className="flex items-center justify-between gap-1.5 w-full shrink-0">
            <div
              className={`${iconBoxBase} ${
                isHighContrast ? 'bg-zinc-900 text-emerald-300 border border-emerald-400/40' : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              <MapPin className={iconSvgBase} />
            </div>
            <span
              className={`${badgeBase} flex items-center gap-1 ${
                isHighContrast ? 'bg-zinc-800 text-emerald-300 border border-emerald-400/40' : 'bg-emerald-100 text-emerald-900'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
              <span className="truncate">Safe Zone</span>
            </span>
          </div>
          <div className="min-w-0 w-full my-auto py-1">
            <h3 className={`${titleBase} ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>
              Location
            </h3>
            <p className={`${subtitleBase} ${isHighContrast ? 'text-zinc-300' : 'text-slate-600'}`}>
              Inside Home · Living Room
            </p>
          </div>
          <div className={`${footerBase} ${isHighContrast ? 'text-yellow-300' : 'text-emerald-700'}`}>
            <span>Open map</span>
            <ChevronRight className={chevronBase} />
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
          <div className="flex items-center justify-between gap-1.5 w-full shrink-0">
            <div
              className={`${iconBoxBase} ${
                isHighContrast ? 'bg-zinc-900 text-yellow-300 border border-yellow-300/40' : 'bg-amber-100 text-amber-800'
              }`}
            >
              <Zap className={iconSvgBase} />
            </div>
            <span
              className={`${badgeBase} ${
                isHighContrast ? 'bg-zinc-800 text-yellow-300 border border-yellow-300/40' : 'bg-amber-100 text-amber-900'
              }`}
            >
              AC {ac.targetTemp}°F
            </span>
          </div>
          <div className="min-w-0 w-full my-auto py-1">
            <h3 className={`${titleBase} ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>
              Appliances
            </h3>
            <p className={`${subtitleBase} ${isHighContrast ? 'text-zinc-300' : 'text-slate-600'}`}>
              {activeLightsCount} lights on · AC {ac.fan}
            </p>
          </div>
          <div className={`${footerBase} ${isHighContrast ? 'text-yellow-300' : 'text-amber-700'}`}>
            <span>Lights & AC</span>
            <ChevronRight className={chevronBase} />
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
          <div className="flex items-center justify-between gap-1.5 w-full shrink-0">
            <div
              className={`${iconBoxBase} ${
                isHighContrast ? 'bg-zinc-900 text-cyan-300 border border-cyan-400/40' : 'bg-cyan-100 text-cyan-800'
              }`}
            >
              <Video className={iconSvgBase} />
            </div>
            <span
              className={`${badgeBase} ${
                isHighContrast ? 'bg-zinc-800 text-cyan-300 border border-cyan-400/40' : 'bg-cyan-100 text-cyan-900'
              }`}
            >
              3 Online
            </span>
          </div>
          <div className="min-w-0 w-full my-auto py-1">
            <h3 className={`${titleBase} ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>
              Camera
            </h3>
            <p className={`${subtitleBase} ${isHighContrast ? 'text-zinc-300' : 'text-slate-600'}`}>
              Front door & indoor view
            </p>
          </div>
          <div className={`${footerBase} ${isHighContrast ? 'text-yellow-300' : 'text-cyan-700'}`}>
            <span>View feed</span>
            <ChevronRight className={chevronBase} />
          </div>
        </button>

        {/* 5. Medications */}
        <button
          onClick={() => handleCardClick('medications')}
          className={`${cardBaseClass} ${
            hasOverdueMeds
              ? isHighContrast
                ? 'bg-red-950 border-2 border-red-400 ring-2 ring-red-400/40 text-white'
                : 'bg-red-50 border-2 border-red-500 ring-2 ring-red-500/20 hover:border-red-600 shadow-sm text-slate-900'
              : isHighContrast
              ? 'bg-black border-2 border-white hover:border-yellow-300 text-white'
              : 'bg-white border-slate-200 hover:border-purple-400 hover:shadow-sm text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5 w-full shrink-0">
            <div
              className={`${iconBoxBase} ${
                hasOverdueMeds
                  ? 'bg-red-600 text-white shadow-xs'
                  : isHighContrast
                  ? 'bg-zinc-900 text-purple-300 border border-purple-400/40'
                  : 'bg-purple-100 text-purple-800'
              }`}
            >
              {hasOverdueMeds ? (
                <AlertTriangle className={iconSvgBase} />
              ) : (
                <Pill className={iconSvgBase} />
              )}
            </div>
            {hasOverdueMeds ? (
              <span
                className={`${badgeBase} bg-red-600 text-white shadow-xs animate-pulse`}
              >
                {overdueMedsList.length} Overdue
              </span>
            ) : untakenMeds > 0 ? (
              <span
                className={`${badgeBase} ${
                  isHighContrast ? 'bg-zinc-800 text-purple-300 border border-purple-400/40' : 'bg-purple-100 text-purple-900'
                }`}
              >
                {untakenMeds} Due
              </span>
            ) : (
              <span
                className={`${badgeBase} flex items-center gap-1 ${
                  isHighContrast ? 'bg-zinc-800 text-emerald-300 border border-emerald-400/40' : 'bg-emerald-100 text-emerald-900'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-emerald-600" />{' '}
                <span className="truncate">Done</span>
              </span>
            )}
          </div>
          <div className="min-w-0 w-full my-auto py-1">
            <h3
              className={`${titleBase} ${
                hasOverdueMeds
                  ? isHighContrast
                    ? 'text-white'
                    : 'text-red-950'
                  : isHighContrast
                  ? 'text-white'
                  : 'text-slate-900'
              }`}
            >
              Medications
            </h3>
            <p
              className={`${subtitleBase} ${
                hasOverdueMeds
                  ? isHighContrast
                    ? 'text-red-200'
                    : 'text-red-900'
                  : isHighContrast
                  ? 'text-zinc-300'
                  : 'text-slate-600'
              }`}
            >
              {featuredMed ? (
                <>
                  {featuredMed.name} ·{' '}
                  <span
                    className={
                      hasOverdueMeds
                        ? isHighContrast
                          ? 'text-yellow-300 font-black underline'
                          : 'text-red-700 font-black'
                        : ''
                    }
                  >
                    {featuredMed.timing}
                    {hasOverdueMeds ? ' (Past due)' : ''}
                  </span>
                </>
              ) : (
                'All pills taken today'
              )}
            </p>
          </div>
          <div
            className={`${footerBase} ${
              hasOverdueMeds
                ? isHighContrast
                  ? 'text-yellow-300'
                  : 'text-red-700'
                : isHighContrast
                ? 'text-yellow-300'
                : 'text-purple-700'
            }`}
          >
            <span>{hasOverdueMeds ? 'Take overdue' : 'Check pills'}</span>
            <ChevronRight className={chevronBase} />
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
          <div className="flex items-center justify-between gap-1.5 w-full shrink-0">
            <div className={`${iconBoxBase} bg-red-600 text-white shadow-xs`}>
              <AlertOctagon className={iconSvgBase} />
            </div>
            <span className={`${badgeBase} bg-red-100 text-red-800 border border-red-200`}>
              SOS
            </span>
          </div>
          <div className="min-w-0 w-full my-auto py-1">
            <h3 className={`${titleBase} ${isHighContrast ? 'text-white' : 'text-red-900'}`}>
              Emergency
            </h3>
            <p className={`${subtitleBase} font-bold ${isHighContrast ? 'text-zinc-200' : 'text-red-800'}`}>
              Instant SOS &amp; family
            </p>
          </div>
          <div className={`${footerBase} ${isHighContrast ? 'text-yellow-300' : 'text-red-800'}`}>
            <span>Open SOS</span>
            <ChevronRight className={chevronBase} />
          </div>
        </button>
      </div>
    </div>
  );
};
