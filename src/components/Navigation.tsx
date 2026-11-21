import React from 'react';
import { Settings, Home, Mic } from 'lucide-react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';

export const Navigation: React.FC = () => {
  const { activeScreen, setActiveScreen, setIsVoiceModalOpen, contrastMode, fontSize } = useSmartHome();

  const handleNav = (screen: 'settings' | 'dashboard') => {
    soundFx.playClick();
    setActiveScreen(screen);
  };

  const handleOpenVoice = () => {
    soundFx.playClick();
    setIsVoiceModalOpen(true);
  };

  const isHighContrast = contrastMode === 'high-contrast';
  const isSoftWarm = contrastMode === 'soft-warm';
  const labelSizeClass =
    fontSize === 'extra-large'
      ? 'text-[15px] sm:text-[16px]'
      : fontSize === 'large'
      ? 'text-[13px] sm:text-[14px]'
      : 'text-[11px] sm:text-[12px]';

  return (
    <nav
      aria-label="Main Navigation"
      className={`sticky bottom-0 left-0 right-0 z-40 border-t shrink-0 ${
        isHighContrast
          ? 'bg-black border-white text-white'
          : isSoftWarm
          ? 'bg-[#FDF7EC]/95 backdrop-blur-md border-[#E5D6BE] text-[#443527] shadow-[0_-4px_20px_rgba(94,75,57,0.08)]'
          : 'bg-white/95 backdrop-blur-md border-slate-200 text-slate-800 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]'
      }`}
    >
      <div className="max-w-md sm:max-w-xl lg:max-w-2xl mx-auto grid grid-cols-3 items-center min-h-[64px] sm:min-h-[70px] [@media(max-height:540px)]:min-h-[48px] h-auto py-[5px] [@media(max-height:540px)]:py-[4px] px-[8px] gap-[6px] sm:gap-[12px]">
        {/* Settings Button */}
        <button
          onClick={() => handleNav('settings')}
          className={`flex flex-col [@media(max-height:540px)]:flex-row [@media(max-height:540px)]:gap-1.5 items-center justify-center min-h-[52px] [@media(max-height:540px)]:min-h-[40px] py-[4px] px-[4px] rounded-xl transition-all active:scale-95 text-center overflow-hidden cursor-pointer ${
            activeScreen === 'settings'
              ? isHighContrast
                ? 'bg-white text-black font-black'
                : isSoftWarm
                ? 'bg-amber-100 text-amber-900 border border-amber-300 font-black shadow-xs'
                : 'bg-blue-100 text-blue-900 font-black shadow-xs'
              : isHighContrast
              ? 'text-white hover:bg-zinc-900'
              : 'hover:bg-slate-100 text-slate-800 font-bold'
          }`}
          title="Go to Settings"
        >
          <Settings className="w-[22px] h-[22px] sm:w-[24px] sm:h-[24px] [@media(max-height:540px)]:w-[18px] [@media(max-height:540px)]:h-[18px] shrink-0" strokeWidth={2.4} />
          <span className={`${labelSizeClass} font-black mt-[2px] [@media(max-height:540px)]:mt-0 tracking-tight text-center leading-tight whitespace-nowrap`}>
            Settings
          </span>
        </button>

        {/* Home Button (Center) */}
        <button
          onClick={() => handleNav('dashboard')}
          className={`flex flex-col [@media(max-height:540px)]:flex-row [@media(max-height:540px)]:gap-1.5 items-center justify-center min-h-[52px] [@media(max-height:540px)]:min-h-[40px] py-[4px] px-[4px] rounded-xl transition-all active:scale-95 text-center overflow-hidden cursor-pointer ${
            activeScreen === 'dashboard'
              ? isHighContrast
                ? 'bg-white text-black font-black'
                : isSoftWarm
                ? 'bg-amber-600 text-white font-black shadow-md shadow-amber-700/20'
                : 'bg-blue-600 text-white font-black shadow-md shadow-blue-500/30'
              : isHighContrast
              ? 'text-white hover:bg-zinc-900'
              : 'hover:bg-slate-100 text-slate-800 font-bold'
          }`}
          title="Return to Home Dashboard"
        >
          <Home className="w-[22px] h-[22px] sm:w-[24px] sm:h-[24px] [@media(max-height:540px)]:w-[18px] [@media(max-height:540px)]:h-[18px] shrink-0" strokeWidth={2.6} />
          <span className={`${labelSizeClass} font-black mt-[2px] [@media(max-height:540px)]:mt-0 tracking-tight text-center leading-tight whitespace-nowrap`}>
            Home
          </span>
        </button>

        {/* Voice Assistant / VA Button */}
        <button
          onClick={handleOpenVoice}
          className={`flex flex-col [@media(max-height:540px)]:flex-row [@media(max-height:540px)]:gap-1.5 items-center justify-center min-h-[52px] [@media(max-height:540px)]:min-h-[40px] py-[4px] px-[4px] rounded-xl transition-all active:scale-95 text-center overflow-hidden cursor-pointer ${
            isHighContrast
              ? 'hover:bg-zinc-900 text-yellow-300 font-black border border-yellow-300'
              : isSoftWarm
              ? 'hover:bg-amber-100 text-amber-900 font-black'
              : 'hover:bg-amber-100 text-amber-900 font-black'
          }`}
          title="Voice Assistant - Speak to control home"
        >
          <div className="relative shrink-0">
            <Mic className="w-[22px] h-[22px] sm:w-[24px] sm:h-[24px] [@media(max-height:540px)]:w-[18px] [@media(max-height:540px)]:h-[18px]" strokeWidth={2.4} />
            <span className="absolute -top-1 -right-1 w-[8px] h-[8px] bg-green-500 rounded-full animate-pulse" />
          </div>
          <span className={`${labelSizeClass} font-black mt-[2px] [@media(max-height:540px)]:mt-0 tracking-tight text-center leading-tight max-w-full truncate`}>
            Voice Assistant
          </span>
        </button>
      </div>
    </nav>
  );
};
