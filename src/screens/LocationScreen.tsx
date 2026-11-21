import React, { useState } from 'react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';
import {
  MapPin,
  ShieldCheck,
  Navigation as NavIcon,
  Share2,
  Compass,
  BatteryCharging,
  Radio,
  CheckCircle2,
} from 'lucide-react';

export const LocationScreen: React.FC = () => {
  const {
    currentUser,
    monitoredSenior,
    primaryCaregiverName,
    role,
    liveAddress,
    fallSensor,
    contrastMode,
  } = useSmartHome();

  const [shareFeedback, setShareFeedback] = useState(false);

  const seniorFirstName = (monitoredSenior?.name || currentUser.name).split(' ')[0] || 'Resident';

  const handleShareLocation = () => {
    soundFx.playSuccessChime();
    setShareFeedback(true);
    soundFx.speak(`Your location has been shared with ${primaryCaregiverName}.`);
    setTimeout(() => setShareFeedback(false), 3000);
  };

  const isHighContrast = contrastMode === 'high-contrast';

  return (
    <div className="pb-28 pt-4 px-4 sm:px-6 lg:px-8 max-w-xl md:max-w-4xl lg:max-w-5xl mx-auto">
      {/* Header (Home button is persistent in navbar) */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Safe Location & Geofence
          </h1>
          <p className={`text-xs ${isHighContrast ? 'text-zinc-300' : 'text-slate-700 font-semibold'}`}>
            Wearable GPS & Safe Boundary Status
          </p>
        </div>

        <button
          onClick={handleShareLocation}
          className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-colors cursor-pointer ${
            isHighContrast
              ? 'border-yellow-300 text-yellow-300 hover:bg-zinc-900'
              : 'border-blue-300 text-blue-700 bg-blue-50 hover:bg-blue-100 shadow-xs'
          }`}
          title="Share live location with caregiver"
        >
          <Share2 className="w-5 h-5" />
        </button>
      </div>

      {shareFeedback && (
        <div className="mb-4 p-3 rounded-2xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4" />
          <span>Location dispatched to {primaryCaregiverName}!</span>
        </div>
      )}

      {/* Safe Geofence Status Card */}
      <div
        className={`mb-6 p-5 rounded-3xl border transition-all ${
          isHighContrast
            ? 'bg-black border-2 border-white text-white'
            : 'bg-white border-slate-200 shadow-sm text-slate-900'
        }`}
      >
        <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isHighContrast ? 'bg-zinc-900 text-emerald-300' : 'bg-emerald-100 text-emerald-800'
            }`}>
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <span className={`text-xs font-extrabold uppercase tracking-wider block ${
                isHighContrast ? 'text-emerald-300' : 'text-emerald-800'
              }`}>
                Safe Home Geofence Active
              </span>
              <h2 className="text-xl font-black tracking-tight">Inside Safe Zone</h2>
            </div>
          </div>
          <span className={`text-xs font-extrabold px-3 py-1 rounded-full shrink-0 ${
            isHighContrast ? 'bg-zinc-800 text-emerald-300 border border-emerald-400/40' : 'bg-emerald-100 text-emerald-900'
          }`}>
            Protected
          </span>
        </div>

        <div className={`p-3 rounded-2xl border space-y-1.5 text-xs ${
          isHighContrast ? 'bg-zinc-900 border-zinc-700 text-zinc-200' : 'bg-slate-50 border-slate-200 text-slate-800'
        }`}>
          <div className="flex items-center gap-2 font-bold text-sm break-words">
            <MapPin className="w-4 h-4 text-red-500 shrink-0" />
            <span className="break-words">{liveAddress}</span>
          </div>
          <div className={`pl-6 font-medium break-words ${isHighContrast ? 'text-zinc-300' : 'text-slate-700'}`}>
            Room: <strong className={isHighContrast ? 'text-white' : 'text-slate-900'}>{currentUser.roomLocation}</strong> · GPS Coordinates: 37.7749° N, 122.4194° W
          </div>
        </div>
      </div>

      {/* Visual Interactive Map Representation */}
      <div
        className={`mb-6 rounded-3xl border overflow-hidden transition-all ${
          isHighContrast ? 'border-2 border-white' : 'border-slate-200 shadow-md'
        }`}
      >
        <div className={`relative h-64 flex items-center justify-center overflow-hidden ${
          isHighContrast ? 'bg-zinc-950' : 'bg-slate-100'
        }`}>
          {/* Stylized Map Grid / Floorplan */}
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#2563eb_1px,transparent_1px)] [background-size:16px_16px]" />

          {/* Safe Perimeter Circle */}
          <div className="w-48 h-48 rounded-full border-2 border-dashed border-emerald-500/70 bg-emerald-500/10 flex items-center justify-center relative">
            <div className="w-32 h-32 rounded-full border border-emerald-400/40 bg-emerald-400/10 animate-pulse" />

            {/* Resident Pin */}
            <div className="absolute flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center text-xl shadow-lg ring-4 ring-white">
                {monitoredSenior?.avatar || '👴'}
              </div>
              <span className="mt-1 px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold shadow">
                {seniorFirstName}{role === 'elderly' ? ' (You)' : ''}
              </span>
            </div>
          </div>

          {/* Map Overlay Badges */}
          <div className={`absolute top-3 left-3 px-3 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 backdrop-blur-sm ${
            isHighContrast
              ? 'bg-black/90 border-yellow-300 text-yellow-300'
              : 'bg-white/95 border-slate-300 text-slate-900 shadow-sm'
          }`}>
            <Compass className="w-3.5 h-3.5 text-blue-600" />
            <span>Home Safe Zone</span>
          </div>

          <div className={`absolute bottom-3 right-3 px-3 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 backdrop-blur-sm ${
            isHighContrast
              ? 'bg-black/90 border-emerald-400 text-emerald-300'
              : 'bg-white/95 border-slate-300 text-emerald-800 shadow-sm'
          }`}>
            <Radio className="w-3.5 h-3.5 animate-ping text-emerald-500" />
            <span>GPS Locked (±2m)</span>
          </div>
        </div>
      </div>

      {/* Wearable Sensor Telemetry */}
      <div
        className={`p-5 rounded-3xl border mb-6 transition-all ${
          isHighContrast
            ? 'bg-zinc-900 border-zinc-800 text-white'
            : 'bg-white border-slate-200 text-slate-800 shadow-sm'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <BatteryCharging className="w-5 h-5 text-emerald-600 shrink-0" />
            <h3 className={`text-base font-black break-words ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>
              Wearable Sensor Hardware
            </h3>
          </div>
          <span className={`text-xs font-extrabold shrink-0 ${isHighContrast ? 'text-emerald-300' : 'text-emerald-800'}`}>
            {fallSensor.batteryLevel}% Battery
          </span>
        </div>

        <div className="grid grid-cols-1 xs:grid-cols-2 gap-2.5 text-xs">
          <div className={`p-3 rounded-xl overflow-hidden break-words border ${
            isHighContrast ? 'bg-zinc-800 border-zinc-700' : 'bg-slate-50 border-slate-200'
          }`}>
            <span className={`block mb-0.5 font-bold uppercase text-[10px] ${
              isHighContrast ? 'text-zinc-200' : 'text-slate-700 font-extrabold'
            }`}>Model</span>
            <span className={`font-black ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>{fallSensor.name}</span>
          </div>
          <div className={`p-3 rounded-xl overflow-hidden break-words border ${
            isHighContrast ? 'bg-zinc-800 border-zinc-700' : 'bg-slate-50 border-slate-200'
          }`}>
            <span className={`block mb-0.5 font-bold uppercase text-[10px] ${
              isHighContrast ? 'text-zinc-200' : 'text-slate-700 font-extrabold'
            }`}>Status</span>
            <span className={`font-black ${isHighContrast ? 'text-emerald-300' : 'text-emerald-700'}`}>Connected (BLE 5.2)</span>
          </div>
        </div>
      </div>

      {/* Navigate Home Action */}
      <button
        onClick={() => {
          soundFx.playClick();
          soundFx.speak(`You are already safely inside your home at ${liveAddress}.`);
        }}
        className="w-full py-4 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-extrabold text-base shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 transition-transform overflow-hidden break-words min-h-[52px] h-auto"
      >
        <NavIcon className="w-5 h-5 shrink-0" />
        <span className="break-words">Navigate Me Home (One Tap)</span>
      </button>
    </div>
  );
};
