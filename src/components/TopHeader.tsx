import React from 'react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';
import { Activity, BatteryCharging, LogOut } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

export const TopHeader: React.FC = () => {
  const {
    role,
    currentUser,
    monitoredSenior,
    fallSensor,
    triggerSimulatedFall,
    contrastMode,
    logout,
  } = useSmartHome();

  const handleLogout = () => {
    soundFx.playClick();
    logout();
  };

  const isHighContrast = contrastMode === 'high-contrast';
  const firstName = currentUser.name.split(' ')[0] || currentUser.name;
  const seniorFirstName = monitoredSenior?.name.split(' ')[0];

  return (
    <header
      className={`sticky top-0 z-30 border-b transition-colors w-full shrink-0 ${
        isHighContrast
          ? 'bg-black border-white text-white'
          : 'bg-white/95 backdrop-blur-md border-slate-200 text-slate-900 shadow-sm'
      }`}
    >
      <div className="max-w-6xl mx-auto px-2.5 sm:px-5 lg:px-8 py-[7px] sm:py-[9px] flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand Zone */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          <div className="w-[30px] h-[30px] sm:w-[34px] sm:h-[34px] rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center font-black text-[14px] sm:text-[16px] shadow-sm shrink-0">
            🏠
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1
                className={`text-xs sm:text-sm font-black tracking-widest uppercase leading-tight truncate ${
                  isHighContrast ? 'text-white' : 'text-slate-900'
                }`}
              >
                HARMONY
              </h1>
              <span
                className={`hidden md:inline text-[10px] font-semibold truncate ${
                  isHighContrast ? 'text-zinc-300' : 'text-slate-500'
                }`}
              >
                · Technology in Harmony with Life.
              </span>
            </div>
            <div
              className={`flex items-center gap-1 text-[10px] sm:text-xs leading-none truncate mt-0.5 ${
                isHighContrast ? 'text-zinc-300' : 'text-slate-700'
              }`}
            >
              <span className="font-bold truncate max-w-[95px] xs:max-w-[140px] sm:max-w-none">
                {role === 'elderly' ? `👴 ${firstName}` : `👩‍⚕️ ${firstName}`}
              </span>
              <span>·</span>
              {role === 'elderly' ? (
                <span
                  className={`font-mono font-bold ${
                    isHighContrast ? 'text-yellow-300' : 'text-blue-700'
                  }`}
                  title="Share this Senior ID with your caregiver"
                >
                  {currentUser.seniorId}
                </span>
              ) : (
                <span
                  className={`font-bold truncate ${
                    isHighContrast ? 'text-yellow-300' : 'text-emerald-700'
                  }`}
                >
                  Caregiver{seniorFirstName ? ` · ${seniorFirstName}` : ''}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* In-App PWA Install Button (auto-hides once installed) */}
          <PWAInstallButton variant="compact" isHighContrast={isHighContrast} />

          {/* Battery Status Indicator */}
          <div
            title={`SafePendant Pro Sensor: ${fallSensor.batteryLevel}% Battery`}
            className={`flex items-center gap-0.5 sm:gap-1 text-[10px] sm:text-xs font-bold px-1.5 sm:px-2 py-1 rounded-lg shrink-0 min-h-[34px] ${
              isHighContrast
                ? 'bg-zinc-900 border border-emerald-400 text-emerald-300'
                : 'text-emerald-700 bg-emerald-50 border border-emerald-200'
            }`}
          >
            <BatteryCharging className="w-3.5 h-3.5 text-emerald-500 animate-pulse shrink-0" />
            <span className="tabular-nums">{fallSensor.batteryLevel}%</span>
          </div>

          {/* Test Fall Sensor Button */}
          <button
            onClick={() => {
              soundFx.playClick();
              triggerSimulatedFall();
            }}
            title="Simulate wearable fall detection impact"
            className={`flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold transition-all active:scale-95 shrink-0 min-h-[34px] overflow-hidden cursor-pointer ${
              isHighContrast
                ? 'bg-red-950 text-red-200 border border-red-500 hover:bg-red-900'
                : 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-red-500 shrink-0" />
            <span className="hidden xs:inline">Test Fall</span>
            <span className="xs:hidden">Fall</span>
          </button>

          {/* Secure Logout Button */}
          <button
            onClick={handleLogout}
            className={`flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg text-[10px] sm:text-xs font-bold transition-colors active:scale-95 shrink-0 min-h-[34px] overflow-hidden cursor-pointer ${
              isHighContrast
                ? 'bg-zinc-900 text-white border border-white hover:bg-zinc-800'
                : 'bg-slate-100 hover:bg-red-50 hover:text-red-700 text-slate-700 border border-slate-200'
            }`}
            title="Log out of this account"
            aria-label="Logout"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xs:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
};
