import React, { useState } from 'react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';
import {
  User,
  Eye,
  Type,
  Palette,
  Volume2,
  LogOut,
  Save,
  Check,
  X,
  Edit3,
  Activity,
  Copy,
} from 'lucide-react';
import { ContrastMode, TextSize } from '../types';
import { PWAInstallButton } from '../components/PWAInstallButton';

export const SettingsScreen: React.FC = () => {
  const {
    currentUser,
    monitoredSenior,
    role,
    updateProfile,
    contrastMode,
    setContrastMode,
    fontSize,
    setFontSize,
    voiceSpeed,
    setVoiceSpeed,
    logout,
    fallSensor,
    triggerSimulatedFall,
    updateFallSensor,
  } = useSmartHome();

  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [name, setName] = useState(currentUser.name);
  const [phone, setPhone] = useState(currentUser.phone);
  const [address, setAddress] = useState(currentUser.address);
  const [showSavedFeedback, setShowSavedFeedback] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const handleCopySeniorId = () => {
    soundFx.playClick();
    navigator.clipboard?.writeText(currentUser.seniorId).catch(() => {});
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ name, phone, address });
    soundFx.playSuccessChime();
    setIsEditProfileOpen(false);
  };

  const handleQuickSave = () => {
    soundFx.playSuccessChime();
    soundFx.speak('Settings saved successfully.');
    setShowSavedFeedback(true);
    setTimeout(() => setShowSavedFeedback(false), 2000);
  };

  const isHighContrast = contrastMode === 'high-contrast';

  return (
    <div className="pb-10 pt-4 px-4 sm:px-6 lg:px-8 max-w-xl md:max-w-4xl lg:max-w-5xl mx-auto">
      {/* Header (Home button is persistent in navbar) */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className={`text-xl sm:text-2xl font-black tracking-tight ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>
            Senior Preferences
          </h1>
          <p className={`text-xs ${isHighContrast ? 'text-zinc-200' : 'text-slate-700 font-semibold'}`}>
            Contrast, Font Size & Audio Voice Settings
          </p>
        </div>

        <button
          onClick={handleQuickSave}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm cursor-pointer"
          title="Save all changes"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save</span>
        </button>
      </div>

      {showSavedFeedback && (
        <div className="mb-4 p-3 rounded-2xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4" />
          <span>Settings saved successfully!</span>
        </div>
      )}

      {/* Wireframe Page 9: Profile Card (Avatar, Name, ID number, Edit profile button) */}
      <div
        className={`mb-6 p-6 rounded-3xl border transition-all ${
          isHighContrast
            ? 'bg-black border-2 border-white text-white'
            : 'bg-white border-slate-200 shadow-sm text-slate-900'
        }`}
      >
        <div className="flex items-center gap-4 mb-4">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center text-4xl border-2 border-blue-400 shadow-sm shrink-0 ${
            isHighContrast ? 'bg-zinc-800' : 'bg-blue-100'
          }`}>
            {currentUser.avatar}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className={`text-2xl font-black tracking-tight truncate ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>{currentUser.name}</h2>
            <div className="flex items-center gap-2 flex-wrap mt-1">
              <p className={`text-xs font-black uppercase tracking-wider font-mono ${isHighContrast ? 'text-yellow-300' : 'text-blue-700'}`}>
                {role === 'caregiver' ? 'Assigned Senior ID:' : 'Senior ID:'} {currentUser.seniorId}
              </p>
              <button
                type="button"
                onClick={handleCopySeniorId}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                  copiedId
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : isHighContrast
                    ? 'bg-zinc-900 text-yellow-300 border-yellow-300/60 hover:bg-zinc-800'
                    : 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                }`}
                title="Copy Senior ID to link a caregiver"
              >
                {copiedId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
              </button>
            </div>
            {role === 'caregiver' && monitoredSenior && (
              <p className={`text-xs font-bold mt-0.5 ${isHighContrast ? 'text-emerald-300' : 'text-emerald-700'}`}>
                Monitoring: {monitoredSenior.name}
              </p>
            )}
            <p className={`text-xs font-semibold mt-1 ${isHighContrast ? 'text-zinc-300' : 'text-slate-700'}`}>
              {currentUser.address}
            </p>
          </div>
        </div>

        {/* Wireframe Page 9: "Edit profile" Button */}
        <button
          onClick={() => {
            soundFx.playClick();
            setName(currentUser.name);
            setPhone(currentUser.phone);
            setAddress(currentUser.address);
            setIsEditProfileOpen(true);
          }}
          className={`w-full py-3 px-4 rounded-xl font-bold text-sm border flex items-center justify-center gap-2 transition-colors active:scale-95 cursor-pointer ${
            isHighContrast
              ? 'border-yellow-300 text-yellow-300 hover:bg-zinc-900'
              : 'border-slate-300 text-slate-800 hover:bg-slate-50 bg-white shadow-sm'
          }`}
        >
          <Edit3 className="w-4 h-4" />
          <span>Edit Profile</span>
        </button>
      </div>

      {/* Wireframe Page 9: Settings Options (Contrast, Text, Voice, Logout, Pendant at bottom) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* 1. Contrast Setting */}
        <div
          className={`p-5 rounded-2xl border ${
            isHighContrast
              ? 'bg-zinc-900 border-zinc-800 text-white'
              : 'bg-white border-slate-200 text-slate-900 shadow-sm'
          }`}
        >
          <div className="flex items-center gap-2 mb-3">
            <Eye className="w-5 h-5 text-blue-600" />
            <h3 className={`text-base font-black ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>Contrast & Vision Mode</h3>
          </div>
          <p className={`text-xs font-semibold mb-3 ${isHighContrast ? 'text-zinc-300' : 'text-slate-700'}`}>
            Enhances visibility for cataracts, macular degeneration, and outdoor daylight.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              { id: 'standard' as ContrastMode, label: 'Standard Mode', desc: 'Balanced cool colors' },
              { id: 'high-contrast' as ContrastMode, label: 'High Contrast', desc: 'Stark black & white' },
              { id: 'soft-warm' as ContrastMode, label: 'Soft Warm', desc: 'Warm soft cream' },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => {
                  soundFx.playClick();
                  setContrastMode(item.id);
                }}
                className={`py-3 px-3 rounded-xl text-xs font-bold transition-all active:scale-95 min-h-[52px] h-auto flex flex-col items-center justify-center text-center leading-tight overflow-hidden break-words cursor-pointer ${
                  contrastMode === item.id
                    ? isHighContrast
                      ? 'bg-yellow-400 text-black border-2 border-white shadow-md font-black'
                      : contrastMode === 'soft-warm'
                      ? 'bg-amber-600 text-white border border-amber-700/30 shadow-md font-black'
                      : 'bg-blue-600 text-white shadow-md font-bold'
                    : isHighContrast
                    ? 'bg-zinc-800 text-white border border-zinc-700 hover:bg-zinc-700'
                    : 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 font-bold'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`text-[10px] mt-0.5 ${
                    contrastMode === item.id
                      ? isHighContrast
                        ? 'text-black/80 font-bold'
                        : contrastMode === 'soft-warm'
                        ? 'text-amber-100 font-semibold'
                        : 'text-blue-100'
                      : isHighContrast
                      ? 'text-zinc-300'
                      : 'text-slate-700 font-bold'
                  }`}
                >
                  {item.desc}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* 2. Text Size Setting - Proportional & Wrap-Safe for All Senior Vision Levels */}
        <div
          className={`p-5 rounded-2xl border ${
            isHighContrast
              ? 'bg-zinc-900 border-zinc-800 text-white'
              : 'bg-white border-slate-200 text-slate-900 shadow-sm'
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <Type className="w-5 h-5 text-indigo-600" />
            <h3 className={`text-base font-black ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>Text Size (Senior Readability)</h3>
          </div>
          <p className={`text-xs font-semibold mb-3 ${isHighContrast ? 'text-zinc-300' : 'text-slate-700'}`}>
            Scales all screen text and buttons smoothly without distortion or text clipping.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              { id: 'normal' as TextSize, label: 'Regular (A)', px: 'Standard 15px' },
              { id: 'large' as TextSize, label: 'Large (A+)', px: 'Senior 18px (+20%)' },
              { id: 'extra-large' as TextSize, label: 'Giant (A++)', px: 'Max Vision 21px (+40%)' },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => {
                  soundFx.playClick();
                  setFontSize(item.id);
                  soundFx.speak(`Text size set to ${item.id === 'normal' ? 'regular 15px' : item.id === 'large' ? 'large 18px' : 'giant 21px'}.`);
                }}
                className={`py-3 px-3 rounded-xl text-xs font-bold transition-all active:scale-95 min-h-[58px] h-auto flex flex-col items-center justify-center text-center leading-tight overflow-hidden break-words cursor-pointer ${
                  fontSize === item.id
                    ? isHighContrast
                      ? 'bg-yellow-400 text-black border-2 border-white shadow-md font-black'
                      : 'bg-indigo-600 text-white shadow-md font-bold'
                    : isHighContrast
                    ? 'bg-zinc-800 text-white border border-zinc-700 hover:bg-zinc-700'
                    : 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 font-bold'
                }`}
              >
                <span className="font-bold">{item.label}</span>
                <span className={`text-[10px] mt-0.5 ${fontSize === item.id ? 'text-indigo-100' : isHighContrast ? 'text-zinc-300' : 'text-slate-700 font-bold'}`}>
                  {item.px}
                </span>
              </button>
            ))}
          </div>

          {/* Live Text Preview Box */}
          <div className={`mt-3.5 p-3.5 rounded-xl border ${
            isHighContrast ? 'bg-zinc-800 border-zinc-700' : 'bg-slate-50 border-slate-300'
          }`}>
            <span className={`text-[10px] font-bold uppercase tracking-wider block mb-1 ${
              isHighContrast ? 'text-zinc-300' : 'text-slate-700 font-black'
            }`}>
              Active Scale: {fontSize === 'normal' ? 'Regular 15px' : fontSize === 'large' ? 'Large 18px (+20%)' : 'Giant 21px (+40%)'}
            </span>
            <p className={`font-bold leading-snug ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>
              &quot;Good morning, {currentUser.name.split(' ')[0] || 'there'}. Your 8:00 AM morning schedule is ready.&quot;
            </p>
          </div>
        </div>

        {/* 3. Voice Assistant Speed & Volume */}
        <div
          className={`p-5 rounded-2xl border ${
            isHighContrast
              ? 'bg-zinc-900 border-zinc-800 text-white'
              : 'bg-white border-slate-200 text-slate-900 shadow-sm'
          }`}
        >
          <div className="flex items-center gap-2 mb-3">
            <Volume2 className="w-5 h-5 text-amber-600" />
            <h3 className={`text-base font-black ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>Voice Assistant Speech Speed</h3>
          </div>
          <p className={`text-xs font-semibold mb-3 ${isHighContrast ? 'text-zinc-300' : 'text-slate-700'}`}>
            Slow and clear pronunciation helps seniors absorb spoken medication alerts.
          </p>
          <div className="grid grid-cols-1 xs:grid-cols-2 gap-2">
            <button
              onClick={() => {
                soundFx.playClick();
                setVoiceSpeed(0.8);
                soundFx.speak('Voice speed set to slow and clear.', 0.8);
              }}
              className={`py-3 px-3 rounded-xl text-xs font-bold transition-all active:scale-95 min-h-[48px] h-auto overflow-hidden break-words text-center cursor-pointer ${
                voiceSpeed < 0.9
                  ? 'bg-amber-600 text-white shadow-md font-bold'
                  : 'bg-white border border-slate-200 text-slate-700 font-bold hover:bg-slate-50'
              }`}
            >
              🐢 Slow & Clear (Recommended)
            </button>
            <button
              onClick={() => {
                soundFx.playClick();
                setVoiceSpeed(1.0);
                soundFx.speak('Voice speed set to normal.', 1.0);
              }}
              className={`py-3 px-3 rounded-xl text-xs font-bold transition-all active:scale-95 min-h-[48px] h-auto overflow-hidden break-words text-center cursor-pointer ${
                voiceSpeed >= 0.9
                  ? 'bg-amber-600 text-white shadow-md font-bold'
                  : 'bg-white border border-slate-200 text-slate-700 font-bold hover:bg-slate-50'
              }`}
            >
              ⚡ Normal Pace
            </button>
          </div>
        </div>

        {/* Install HARMONY App Card (auto-hides once installed) */}
        <PWAInstallButton variant="card" isHighContrast={isHighContrast} />

        {/* 4. Safe Pendant Pro Wearable Fall Detection Sensor (Compact, above Logout) */}
        <div
          className={`p-3.5 rounded-2xl border transition-all ${
            isHighContrast
              ? 'bg-zinc-900 border border-yellow-300/70 text-white'
              : 'bg-slate-50/80 border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className={`text-sm font-black ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>
                    {fallSensor.name}
                  </h3>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                    Connected · {fallSensor.batteryLevel}%
                  </span>
                </div>
                <p className={`text-[11px] font-medium ${isHighContrast ? 'text-zinc-300' : 'text-slate-600'}`}>
                  Status: <span className="capitalize font-semibold">{fallSensor.wearerMotionState.replace('_', ' ')}</span> · 15s Auto-SOS
                </p>
              </div>
            </div>

            {/* Compact Fall Sensitivity Toggle */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  updateFallSensor({ sensitivity: 'high' });
                  soundFx.speak('Pendant sensitivity set to high.');
                }}
                className={`py-1 px-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  fallSensor.sensitivity === 'high'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : isHighContrast
                    ? 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                High
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  updateFallSensor({ sensitivity: 'standard' });
                  soundFx.speak('Pendant sensitivity set to standard.');
                }}
                className={`py-1 px-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  fallSensor.sensitivity === 'standard'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : isHighContrast
                    ? 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Standard
              </button>
            </div>
          </div>

          <button
            onClick={() => {
              soundFx.playClick();
              triggerSimulatedFall();
            }}
            className={`w-full py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
              isHighContrast
                ? 'bg-yellow-400 text-black border border-white hover:bg-yellow-300 font-black'
                : 'bg-white hover:bg-red-50 text-red-700 border border-red-300'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-red-600" />
            <span>Test Fall Alert Simulation</span>
          </button>
        </div>

        {/* Wireframe Page 9: "Logout" Button */}
        <div className="pt-1 lg:col-span-2">
          <button
            onClick={() => {
              soundFx.playClick();
              logout();
            }}
            className="w-full py-4 px-6 rounded-2xl bg-white border-2 border-slate-400 hover:bg-red-50 hover:text-red-700 text-slate-900 font-black text-base flex items-center justify-center gap-2 transition-colors active:scale-95 shadow-sm cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
            <span>Logout Account</span>
          </button>
        </div>
      </div>

      {/* Edit Profile Modal */}
      {isEditProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className={`w-full max-w-md rounded-3xl p-6 shadow-2xl transition-all border ${
              isHighContrast
                ? 'bg-black text-white border-2 border-yellow-300'
                : 'bg-white text-slate-900 border-slate-200'
            }`}
          >
            <div
              className={`flex items-center justify-between pb-4 border-b mb-4 ${
                isHighContrast ? 'border-zinc-800' : 'border-slate-200'
              }`}
            >
              <h3 className="text-xl font-extrabold tracking-tight">Edit Senior Profile</h3>
              <button
                type="button"
                onClick={() => setIsEditProfileOpen(false)}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                  isHighContrast
                    ? 'hover:bg-zinc-800 text-yellow-300'
                    : 'hover:bg-slate-100 text-slate-700'
                }`}
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label
                  className={`block text-xs font-bold uppercase tracking-wider mb-1 ${
                    isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                  }`}
                >
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className={`w-full h-12 px-4 rounded-xl border text-base font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                    isHighContrast
                      ? 'bg-zinc-900 border-yellow-300 text-white placeholder-zinc-400'
                      : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                />
              </div>

              <div>
                <label
                  className={`block text-xs font-bold uppercase tracking-wider mb-1 ${
                    isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                  }`}
                >
                  Primary Phone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className={`w-full h-12 px-4 rounded-xl border text-sm font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                    isHighContrast
                      ? 'bg-zinc-900 border-yellow-300 text-white placeholder-zinc-400'
                      : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                />
              </div>

              <div>
                <label
                  className={`block text-xs font-bold uppercase tracking-wider mb-1 ${
                    isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                  }`}
                >
                  Home Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  className={`w-full h-12 px-4 rounded-xl border text-sm font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                    isHighContrast
                      ? 'bg-zinc-900 border-yellow-300 text-white placeholder-zinc-400'
                      : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsEditProfileOpen(false)}
                  className={`flex-1 py-3.5 rounded-xl border font-bold text-sm transition-colors ${
                    isHighContrast
                      ? 'border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`flex-1 py-3.5 rounded-xl font-black text-sm shadow-md transition-colors ${
                    isHighContrast
                      ? 'bg-yellow-400 hover:bg-yellow-300 text-black'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
