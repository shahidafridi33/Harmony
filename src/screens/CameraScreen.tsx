import React, { useState } from 'react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';
import { useDeviceLocalClock } from '../hooks/useDeviceLocalClock';
import {
  Video,
  Mic,
  RefreshCw,
  Eye,
  EyeOff,
  Radio,
  CheckCircle2,
} from 'lucide-react';

export const CameraScreen: React.FC = () => {
  const { cameras, setActiveScreen, contrastMode } = useSmartHome();
  const [selectedCamId, setSelectedCamId] = useState(cameras[0].id);
  const [isIntercomActive, setIsIntercomActive] = useState(false);
  const [privacyMode, setPrivacyMode] = useState(false);
  const currentTime = useDeviceLocalClock(1000);

  const activeCam = cameras.find(c => c.id === selectedCamId) || cameras[0];
  const isHighContrast = contrastMode === 'high-contrast';

  const toggleIntercom = () => {
    soundFx.playClick();
    setIsIntercomActive(!isIntercomActive);
    if (!isIntercomActive) {
      soundFx.speak(`Two way intercom connected to ${activeCam.name}. You can speak now.`);
    }
  };

  return (
    <div className="pb-28 pt-4 px-4 sm:px-6 lg:px-8 max-w-xl md:max-w-4xl lg:max-w-5xl mx-auto">
      {/* Header (Home button is persistent in navbar) */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Security Cameras
          </h1>
          <p className={`text-xs ${isHighContrast ? 'text-zinc-200 font-bold' : 'text-slate-700 font-bold'}`}>
            Live Feeds & Safety Monitoring
          </p>
        </div>

        <button
          onClick={() => {
            soundFx.playClick();
            setPrivacyMode(!privacyMode);
          }}
          className={`w-12 h-12 rounded-full border flex items-center justify-center transition-colors ${
            privacyMode
              ? 'bg-amber-100 text-amber-900 border-amber-400'
              : 'border-slate-300 text-slate-800 hover:bg-slate-100 font-bold'
          }`}
          title={privacyMode ? 'Turn cameras back on' : 'Enable privacy mode'}
        >
          {privacyMode ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
        </button>
      </div>

      {/* Main Selected Live Feed */}
      <div
        className={`mb-6 rounded-3xl border overflow-hidden transition-all ${
          isHighContrast ? 'border-2 border-white' : 'border-slate-200 shadow-lg'
        }`}
      >
        <div className="relative aspect-video bg-black flex items-center justify-center">
          {privacyMode ? (
            <div className="text-center p-6 text-slate-200">
              <EyeOff className="w-12 h-12 mx-auto mb-2 text-amber-400" />
              <h4 className="text-lg font-bold text-white">Privacy Mode Active</h4>
              <p className="text-xs font-medium text-slate-300">Camera lenses are closed for resident privacy.</p>
            </div>
          ) : (
            <>
              {/* Fallback image / video simulation */}
              <div
                className="w-full h-full bg-cover bg-center flex items-center justify-center relative"
                style={{
                  backgroundImage: `url(${activeCam.snapshotUrl})`,
                }}
              >
                <div className="absolute inset-0 bg-black/30" />
              </div>

              {/* Status Header Overlay */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-xs font-bold text-white drop-shadow">
                <span className="flex items-center gap-1.5 bg-black/60 px-2.5 py-1 rounded-full backdrop-blur-sm">
                  <Radio className="w-3.5 h-3.5 text-red-500 animate-ping" />
                  LIVE · {activeCam.name}
                </span>
                <span className="bg-black/60 px-2.5 py-1 rounded-full backdrop-blur-sm tabular-nums">
                  {currentTime.toLocaleTimeString()}
                </span>
              </div>

              {/* Motion badge */}
              {activeCam.motionDetected && (
                <div className="absolute bottom-3 left-3 bg-amber-500/90 text-black px-3 py-1 rounded-full text-xs font-black backdrop-blur-sm shadow flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  Activity in Living Room
                </div>
              )}
            </>
          )}
        </div>

        {/* Camera Control Footer */}
        <div className={`p-4 flex items-center justify-between gap-3 ${
          isHighContrast ? 'bg-zinc-950 text-white' : 'bg-white text-slate-900'
        }`}>
          <div>
            <h3 className={`text-base font-black ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>
              {activeCam.location}
            </h3>
            <p className={`text-xs font-semibold ${isHighContrast ? 'text-zinc-300' : 'text-slate-700'}`}>
              {activeCam.lastMotionTime}
            </p>
          </div>

          <button
            onClick={toggleIntercom}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all active:scale-95 shadow-sm cursor-pointer ${
              isIntercomActive
                ? 'bg-red-600 text-white animate-pulse'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            <Mic className="w-4 h-4" />
            <span>{isIntercomActive ? 'Intercom On' : 'Speak to Room'}</span>
          </button>
        </div>
      </div>

      {/* Camera Selection Switcher */}
      <div>
        <span className={`text-xs font-black uppercase tracking-wider block mb-3 ${
          isHighContrast ? 'text-yellow-300' : 'text-slate-800'
        }`}>
          Select Camera Feed:
        </span>
        <div className="grid grid-cols-1 xs:grid-cols-3 gap-2.5 sm:gap-3">
          {cameras.map(cam => (
            <button
              key={cam.id}
              onClick={() => {
                soundFx.playClick();
                setSelectedCamId(cam.id);
              }}
              className={`p-3 rounded-2xl border text-left transition-all active:scale-95 overflow-hidden break-words min-h-[72px] h-auto cursor-pointer ${
                selectedCamId === cam.id
                  ? isHighContrast
                    ? 'bg-zinc-800 border-2 border-yellow-300 text-yellow-300 font-bold shadow-sm'
                    : 'bg-blue-50 border-2 border-blue-500 text-blue-900 font-bold shadow-sm'
                  : isHighContrast
                  ? 'bg-zinc-900 border-zinc-700 text-white hover:bg-zinc-800'
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center mb-1 ${
                isHighContrast ? 'bg-zinc-800 text-zinc-300' : 'bg-slate-100 text-slate-700'
              }`}>
                <Video className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold block truncate">{cam.location}</span>
              <span className={`text-[10px] block mt-0.5 font-bold ${
                isHighContrast ? 'text-zinc-200' : 'text-slate-700'
              }`}>Online</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
