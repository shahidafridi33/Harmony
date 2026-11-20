import React from 'react';
import { Settings, Home, Mic } from 'lucide-react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';

export const Navigation: React.FC = () => {
  const { activeScreen, setActiveScreen, setIsVoiceModalOpen, contrastMode } = useSmartHome();

  const handleNav = (screen: 'settings' | 'dashboard') => {
    soundFx.playClick();
    setActiveScreen(screen);
  };

  const handleOpenVoice = () => {
    soundFx.playClick();
    setIsVoiceModalOpen(true);
  };

  const isHighContrast = contrastMode === 'high-contrast';

  return (
    <nav
      aria-label="Main Navigation"
      className={`sticky bottom-0 left-0 right-0 z-40 border-t shrink-0 ${
        isHighContrast
          ? 'bg-black border-white text-white'
          : 'bg-white/95 backdrop-blur-md border-slate-200 text-slate-800 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]'
      }`}
    >
      <div className="max-w-md mx-auto grid grid-cols-3 items-center min-h-[70px] sm:min-h-[76px] h-auto py-1 px-1.5 gap-1">
        {/* Settings Button */}
        <button
          onClick={() => handleNav('settings')}
          className={`flex flex-col items-center justify-center min-h-[52px] py-1 px-1 rounded-xl transition-all active:scale-95 text-center overflow-hidden break-words cursor-pointer ${
            activeScreen === 'settings'
              ? isHighContrast
                ? 'bg-white text-black font-black'
                : 'bg-blue-100 text-blue-900 font-black shadow-xs'
              : isHighContrast
              ? 'text-white hover:bg-zinc-900'
              : 'hover:bg-slate-100 text-slate-800 font-bold'
          }`}
          title="Go to Settings"
        >
          <Settings className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" strokeWidth={2.4} />
          <span className="text-[10px] sm:text-xs font-black mt-0.5 tracking-tight text-center leading-tight break-words max-w-full">
            Settings
          </span>
        </button>

        {/* Home Button (Center) */}
        <button
          onClick={() => handleNav('dashboard')}
          className={`flex flex-col items-center justify-center min-h-[52px] py-1 px-1 rounded-xl transition-all active:scale-95 text-center overflow-hidden break-words cursor-pointer ${
            activeScreen === 'dashboard'
              ? isHighContrast
                ? 'bg-white text-black font-black'
                : 'bg-blue-600 text-white font-black shadow-md shadow-blue-500/30'
              : isHighContrast
              ? 'text-white hover:bg-zinc-900'
              : 'hover:bg-slate-100 text-slate-800 font-bold'
          }`}
          title="Return to Home Dashboard"
        >
          <Home className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" strokeWidth={2.6} />
          <span className="text-[10px] sm:text-xs font-black mt-0.5 tracking-tight text-center leading-tight break-words max-w-full">
            Home
          </span>
        </button>

        {/* Voice Assistant / VA Button (Wireframe Page 2-9) */}
        <button
          onClick={handleOpenVoice}
          className={`flex flex-col items-center justify-center min-h-[52px] py-1 px-1 rounded-xl transition-all active:scale-95 text-center overflow-hidden break-words cursor-pointer ${
            isHighContrast
              ? 'hover:bg-zinc-900 text-yellow-300 font-black border border-yellow-300'
              : 'hover:bg-amber-100 text-amber-900 font-black'
          }`}
          title="Voice Assistant - Speak to control home"
        >
          <div className="relative shrink-0">
            <Mic className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2.4} />
            <span className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          </div>
          <span className="text-[10px] sm:text-xs font-black mt-0.5 tracking-tight text-center leading-tight break-words max-w-full line-clamp-2">
            Voice Assistant
          </span>
        </button>
      </div>
    </nav>
  );
};
