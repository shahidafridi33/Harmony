import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { soundFx } from '../utils/audio';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
  isHighContrast?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  isHighContrast = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    soundFx.playClick();
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const guideModal = showGuide ? (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={() => setShowGuide(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-sm rounded-3xl p-6 shadow-2xl border ${
          isHighContrast
            ? 'bg-black text-white border-2 border-yellow-300'
            : 'bg-white text-slate-900 border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Smartphone className={`w-5 h-5 ${isHighContrast ? 'text-yellow-300' : 'text-blue-600'}`} />
            <h3 className="text-lg font-black tracking-tight">Install HARMONY</h3>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
              isHighContrast ? 'hover:bg-zinc-800 text-yellow-300' : 'hover:bg-slate-100 text-slate-600'
            }`}
            aria-label="Close install instructions"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isIOS ? (
          <ol className={`space-y-2 text-sm font-semibold ${isHighContrast ? 'text-zinc-200' : 'text-slate-700'}`}>
            <li>1. Tap the <strong>Share</strong> button in the Safari toolbar.</li>
            <li>2. Scroll down and tap <strong>Add to Home Screen</strong>.</li>
            <li>3. Tap <strong>Add</strong> to launch HARMONY full-screen.</li>
          </ol>
        ) : (
          <ol className={`space-y-2 text-sm font-semibold ${isHighContrast ? 'text-zinc-200' : 'text-slate-700'}`}>
            <li>1. Open the browser menu (<strong>⋮</strong> in Chrome or Edge).</li>
            <li>2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
            <li>3. Confirm to launch HARMONY as a standalone Android app.</li>
          </ol>
        )}

        <button
          type="button"
          onClick={() => setShowGuide(false)}
          className={`mt-5 w-full py-3 rounded-xl font-black text-sm cursor-pointer ${
            isHighContrast
              ? 'bg-yellow-400 text-black hover:bg-yellow-300'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          Got It
        </button>
      </div>
    </div>
  ) : null;

  if (variant === 'card') {
    return (
      <>
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
            isHighContrast
              ? 'bg-zinc-900 border-yellow-300/70 text-white'
              : 'bg-blue-50/70 border-blue-200 text-slate-900'
          }`}
        >
          <div className="min-w-0">
            <h3 className={`text-sm font-black ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>
              Install HARMONY App
            </h3>
            <p className={`text-xs font-semibold mt-0.5 ${isHighContrast ? 'text-zinc-300' : 'text-slate-700'}`}>
              Add to your Android or iPhone home screen for full-screen access.
            </p>
          </div>
          <button
            type="button"
            onClick={handleInstallClick}
            className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-black transition-all active:scale-95 cursor-pointer ${
              isHighContrast
                ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
            }`}
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{isInstallable ? 'Install' : isIOS ? 'iOS Guide' : 'Install'}</span>
          </button>
        </div>
        {guideModal}
      </>
    );
  }

  // Compact header button: show when natively installable or on iOS
  if (!isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        title="Install HARMONY app to your device"
        className={`flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold transition-all active:scale-95 shrink-0 min-h-[34px] cursor-pointer ${
          isHighContrast
            ? 'bg-yellow-400 text-black border border-white hover:bg-yellow-300 font-black'
            : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">Install</span>
      </button>
      {guideModal}
    </>
  );
};
