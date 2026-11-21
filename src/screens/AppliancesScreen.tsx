import React, { useState } from 'react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';
import { AC_MAX_TEMP, AC_MIN_TEMP } from '../types';
import {
  Lightbulb,
  Wind,
  Power,
  Plus,
  Minus,
  Sun,
  Flame,
  Leaf,
} from 'lucide-react';

export const AppliancesScreen: React.FC = () => {
  const {
    lights,
    toggleLight,
    setLightBrightness,
    setAllLights,
    ac,
    updateAC,
    adjustACTemp,
    setActiveScreen,
    contrastMode,
  } = useSmartHome();

  // Wireframe Page 4-6: Tab selection between 'lights' and 'ac'
  const [selectedTab, setSelectedTab] = useState<'lights' | 'ac'>('lights');

  const isHighContrast = contrastMode === 'high-contrast';
  const isSoftWarm = contrastMode === 'soft-warm';

  return (
    <div className="pb-28 pt-4 px-3 sm:px-6 lg:px-8 max-w-xl md:max-w-4xl lg:max-w-5xl mx-auto">
      {/* Header - Clean & focused (Home navigation is persistent in navbar) */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 mb-5">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight break-words">
            Appliances
          </h1>
          <p className={`text-xs font-bold ${isHighContrast ? 'text-zinc-200' : 'text-slate-700'}`}>
            Smart Lighting & Temperature Control
          </p>
        </div>

        <div className={`text-xs font-extrabold px-3 py-1.5 rounded-full border max-w-full break-words text-center ${
          isHighContrast
            ? 'border-yellow-300 text-yellow-300 bg-zinc-900'
            : 'border-slate-300 text-slate-800 bg-white shadow-sm'
        }`}>
          {selectedTab === 'lights'
            ? `${lights.filter(l => l.isOn).length} / ${lights.length} Lights On`
            : `AC ${ac.power ? `On (${ac.targetTemp}°F)` : 'Off'}`}
        </div>
      </div>

      {/* Wireframe Page 4-6: Two Big Toggle Buttons (Lights & AC) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-6">
        {/* Lights Tab Button */}
        <button
          onClick={() => {
            soundFx.playClick();
            setSelectedTab('lights');
          }}
          className={`p-3.5 sm:p-5 rounded-3xl border text-center flex flex-col items-center justify-center min-h-[130px] sm:min-h-[140px] transition-all active:scale-95 overflow-hidden break-words ${
            selectedTab === 'lights'
              ? isHighContrast
                ? 'bg-yellow-400 text-black border-4 border-white shadow-xl font-black'
                : 'bg-amber-600 text-white border-amber-600 shadow-lg shadow-amber-600/30 font-bold'
              : isHighContrast
              ? 'bg-black border-2 border-white text-white hover:bg-zinc-900'
              : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50 shadow-sm'
          }`}
        >
          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center mb-2 ${
              selectedTab === 'lights'
                ? isHighContrast ? 'bg-black text-yellow-400' : 'bg-white/20 text-white'
                : isHighContrast ? 'bg-zinc-900 text-yellow-300' : 'bg-amber-100 text-amber-900'
            }`}
          >
            <Lightbulb className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={2.4} />
          </div>
          <span className="text-lg sm:text-xl font-bold tracking-tight">Lights</span>
          <span
            className={`text-xs mt-0.5 ${
              selectedTab === 'lights'
                ? isHighContrast ? 'text-black font-black' : 'text-amber-100 font-medium'
                : isHighContrast ? 'text-yellow-300 font-bold' : 'text-slate-700 font-semibold'
            }`}
          >
            {lights.filter(l => l.isOn).length} of {lights.length} On
          </span>
        </button>

        {/* AC Tab Button */}
        <button
          onClick={() => {
            soundFx.playClick();
            setSelectedTab('ac');
          }}
          className={`p-3.5 sm:p-5 rounded-3xl border text-center flex flex-col items-center justify-center min-h-[130px] sm:min-h-[140px] transition-all active:scale-95 overflow-hidden break-words ${
            selectedTab === 'ac'
              ? isHighContrast
                ? 'bg-cyan-300 text-black border-4 border-white shadow-xl font-black'
                : 'bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-600/30 font-bold'
              : isHighContrast
              ? 'bg-black border-2 border-white text-white hover:bg-zinc-900'
              : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50 shadow-sm'
          }`}
        >
          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center mb-2 ${
              selectedTab === 'ac'
                ? isHighContrast ? 'bg-black text-cyan-300' : 'bg-white/20 text-white'
                : isHighContrast ? 'bg-zinc-900 text-cyan-300' : 'bg-blue-100 text-blue-900'
            }`}
          >
            <Wind className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={2.4} />
          </div>
          <span className="text-lg sm:text-xl font-bold tracking-tight">AC Control</span>
          <span
            className={`text-xs mt-0.5 ${
              selectedTab === 'ac'
                ? isHighContrast ? 'text-black font-black' : 'text-blue-100 font-medium'
                : isHighContrast ? 'text-cyan-300 font-bold' : 'text-slate-700 font-semibold'
            }`}
          >
            {ac.power ? `Running · ${ac.targetTemp}°F` : 'Turned Off'}
          </span>
        </button>
      </div>

      {/* Wireframe Page 5: LIGHTS TAB CONTENT */}
      {selectedTab === 'lights' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Quick Master Switches */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl border ${
              isHighContrast
                ? 'bg-zinc-900 border-2 border-white text-white'
                : 'bg-slate-100 border-slate-300 text-slate-900'
            }`}
          >
            <span
              className={`text-xs font-black uppercase tracking-wider ${
                isHighContrast ? 'text-yellow-300' : 'text-slate-800'
              }`}
            >
              Quick House Controls
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setAllLights(false)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-colors ${
                  isHighContrast
                    ? 'bg-zinc-800 hover:bg-zinc-700 text-white border border-zinc-600'
                    : 'bg-white hover:bg-slate-200 text-slate-800 border border-slate-300 shadow-xs'
                }`}
              >
                All Lights Off
              </button>
              <button
                onClick={() => setAllLights(true)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-colors ${
                  isHighContrast
                    ? 'bg-yellow-400 hover:bg-yellow-300 text-black'
                    : 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
                }`}
              >
                All Lights On
              </button>
            </div>
          </div>

          {/* Room Switches List (Bedroom, Bathroom, Corridor, Kitchen, Living - from Wireframe Page 5) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {lights.map(light => {
              // Fully dynamic text color for light name depending on contrast mode
              const dynamicNameColor = isHighContrast
                ? '#ffffff'
                : isSoftWarm
                ? '#1c1917'
                : '#0f172a';

              return (
                <div
                  key={light.id}
                  className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                    light.isOn
                      ? isHighContrast
                        ? 'bg-black border-2 border-yellow-300 text-white shadow-lg'
                        : 'bg-white border-amber-300 shadow-sm'
                      : isHighContrast
                      ? 'bg-zinc-900 border-2 border-zinc-600 text-white'
                      : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 sm:gap-4">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                          light.isOn
                            ? isHighContrast
                              ? 'bg-yellow-400 text-black'
                              : 'bg-amber-100 text-amber-900'
                            : isHighContrast
                            ? 'bg-zinc-800 text-zinc-300'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        <Lightbulb
                          className={`w-6 h-6 sm:w-7 sm:h-7 ${
                            light.isOn
                              ? isHighContrast ? 'fill-black text-black' : 'fill-amber-400 text-amber-600'
                              : ''
                          }`}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3
                            className={`text-base sm:text-lg font-black tracking-tight leading-snug break-words ${
                              isHighContrast
                                ? '!text-white'
                                : isSoftWarm
                                ? 'text-stone-900'
                                : 'text-slate-900'
                            }`}
                            style={{ color: dynamicNameColor }}
                          >
                            {light.name}
                          </h3>
                          {isHighContrast && (
                            <span
                              className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded border ${
                                light.isOn
                                  ? 'bg-yellow-400 text-black border-yellow-300'
                                  : 'bg-zinc-800 text-zinc-300 border-zinc-600'
                              }`}
                            >
                              {light.isOn ? 'Active' : 'Off'}
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-xs font-bold block mt-0.5 leading-snug ${
                            isHighContrast
                              ? light.isOn ? '!text-yellow-300 font-extrabold' : '!text-zinc-200'
                              : light.isOn
                              ? 'text-amber-900 font-bold'
                              : 'text-slate-700 font-bold'
                          }`}
                        >
                          {light.isOn ? `Brightness: ${light.brightness}%` : 'Turned Off'}
                        </span>
                      </div>
                    </div>

                    {/* Wireframe Page 5: ON / OFF Tactile Switch with Dynamic Sizing */}
                    <button
                      onClick={() => toggleLight(light.id)}
                      className={`min-w-[76px] sm:min-w-[84px] min-h-[44px] h-auto py-2 px-3.5 rounded-full font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center transition-all active:scale-95 shadow-sm shrink-0 leading-none cursor-pointer ${
                        light.isOn
                          ? isHighContrast
                            ? 'bg-yellow-400 text-black border-2 border-white font-black'
                            : 'bg-emerald-600 text-white shadow-emerald-600/30'
                          : isHighContrast
                          ? 'bg-zinc-800 text-white border border-zinc-600'
                          : 'bg-slate-200 text-slate-800 hover:bg-slate-300 border border-slate-300'
                      }`}
                      aria-label={`Toggle ${light.name}`}
                    >
                      {light.isOn ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  {/* Brightness Slider if ON */}
                  {light.isOn && (
                    <div className={`mt-3.5 pt-3 border-t flex items-center gap-3 ${
                      isHighContrast ? 'border-zinc-800' : 'border-slate-200'
                    }`}>
                      <Sun className={`w-4 h-4 shrink-0 ${isHighContrast ? 'text-yellow-300' : 'text-amber-600'}`} />
                      <input
                        type="range"
                        min="10"
                        max="100"
                        value={light.brightness}
                        onChange={e =>
                          setLightBrightness(light.id, parseInt(e.target.value, 10))
                        }
                        className={`flex-1 h-3 rounded-lg cursor-pointer ${
                          isHighContrast ? 'accent-yellow-400 bg-zinc-700' : 'accent-amber-500 bg-slate-200'
                        }`}
                        aria-label={`Brightness slider for ${light.name}`}
                      />
                      <span
                        className={`text-xs font-black tabular-nums w-10 text-right shrink-0 ${
                          isHighContrast ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        {light.brightness}%
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Wireframe Page 6: AC TAB CONTENT */}
      {selectedTab === 'ac' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Main AC Card */}
          <div
            className={`p-5 sm:p-6 rounded-3xl border text-center transition-all ${
              isHighContrast
                ? 'bg-black border-2 border-white text-white'
                : 'bg-white border-slate-200 shadow-md text-slate-900'
            }`}
          >
            {/* Target Room & Power Switch */}
            <div className={`flex items-center justify-between mb-6 pb-4 border-b ${
              isHighContrast ? 'border-zinc-800' : 'border-slate-200'
            }`}>
              <div>
                <span
                  className={`text-xs font-bold uppercase tracking-wider block text-left ${
                    isHighContrast ? 'text-cyan-300' : 'text-blue-700'
                  }`}
                >
                  Thermostat Control
                </span>
                <h3
                  className={`text-xl font-bold text-left ${
                    isHighContrast ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {ac.room}
                </h3>
              </div>

              <button
                onClick={() => updateAC({ power: !ac.power })}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-full font-black text-xs uppercase tracking-wider transition-all active:scale-95 shadow-sm cursor-pointer ${
                  ac.power
                    ? isHighContrast
                      ? 'bg-cyan-300 text-black border border-white font-extrabold'
                      : 'bg-emerald-600 text-white'
                    : isHighContrast
                    ? 'bg-zinc-800 text-white border border-zinc-600'
                    : 'bg-slate-200 text-slate-800 hover:bg-slate-300 border border-slate-300'
                }`}
              >
                <Power className="w-4 h-4" />
                <span>{ac.power ? 'AC ON' : 'AC OFF'}</span>
              </button>
            </div>

            {/* Wireframe Page 6: Temperature Controls ( [ - ] 72 [ + ] ) */}
            <div className="my-6">
              <span
                className={`text-xs font-bold uppercase tracking-wider block mb-3 ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-700 font-bold'
                }`}
              >
                Target Room Temperature
              </span>
              <div className="flex items-center justify-center gap-4 sm:gap-6">
                {/* Large Minus Button (Wireframe Page 6: [-]) */}
                <button
                  onClick={() => adjustACTemp(-1)}
                  disabled={!ac.power || ac.targetTemp <= AC_MIN_TEMP}
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl font-black text-3xl flex items-center justify-center border-2 active:scale-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                    isHighContrast
                      ? 'bg-zinc-900 text-white border-white hover:bg-zinc-800'
                      : 'bg-blue-50 hover:bg-blue-100 text-blue-900 border-blue-300 shadow-sm'
                  }`}
                  aria-label="Decrease temperature"
                >
                  <Minus className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={3} />
                </button>

                {/* Big Temperature Display (Wireframe Page 6: [ 72 ]) */}
                <div
                  className={`min-w-[120px] sm:min-w-[130px] py-3.5 sm:py-4 px-5 sm:px-6 rounded-3xl shadow-xl border-2 ${
                    isHighContrast
                      ? 'bg-cyan-300 text-black border-white'
                      : 'bg-blue-600 text-white shadow-blue-600/30 border-blue-500'
                  }`}
                >
                  <div className="text-4xl sm:text-6xl font-black tabular-nums tracking-tighter">
                    {ac.targetTemp}
                  </div>
                  <div
                    className={`text-[10px] sm:text-xs font-extrabold tracking-widest uppercase mt-0.5 sm:mt-1 ${
                      isHighContrast ? 'text-black' : 'text-blue-100'
                    }`}
                  >
                    Degrees °F
                  </div>
                </div>

                {/* Large Plus Button (Wireframe Page 6: [+]) */}
                <button
                  onClick={() => adjustACTemp(1)}
                  disabled={!ac.power || ac.targetTemp >= AC_MAX_TEMP}
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl font-black text-3xl flex items-center justify-center border-2 active:scale-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                    isHighContrast
                      ? 'bg-zinc-900 text-white border-white hover:bg-zinc-800'
                      : 'bg-blue-50 hover:bg-blue-100 text-blue-900 border-blue-300 shadow-sm'
                  }`}
                  aria-label="Increase temperature"
                >
                  <Plus className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={3} />
                </button>
              </div>
              <p
                className={`mt-3 text-xs font-bold ${
                  isHighContrast ? 'text-zinc-300' : 'text-slate-600'
                }`}
              >
                Temperature Limit: {AC_MIN_TEMP}°F – {AC_MAX_TEMP}°F
                {ac.targetTemp <= AC_MIN_TEMP
                  ? ' (Minimum reached)'
                  : ac.targetTemp >= AC_MAX_TEMP
                  ? ' (Maximum reached)'
                  : ''}
              </p>
            </div>

            {/* Wireframe Page 6: Fan Mode Buttons: "Fan [ On | auto | off ]" */}
            <div className={`mt-8 pt-6 border-t ${isHighContrast ? 'border-zinc-800' : 'border-slate-200'}`}>
              <span
                className={`text-xs font-bold uppercase tracking-wider block mb-3 text-left ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-700 font-bold'
                }`}
              >
                Fan Setting (Fan: On | Auto | Off)
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['on', 'auto', 'off'] as const).map(fanMode => (
                  <button
                    key={fanMode}
                    onClick={() => updateAC({ fan: fanMode, power: true })}
                    className={`py-3 sm:py-3.5 px-2 sm:px-4 rounded-xl text-xs sm:text-sm font-extrabold uppercase tracking-wider transition-all active:scale-95 overflow-hidden break-words text-center cursor-pointer ${
                      ac.fan === fanMode
                        ? isHighContrast
                          ? 'bg-white text-black font-black'
                          : 'bg-slate-900 text-white shadow-md'
                        : isHighContrast
                        ? 'bg-zinc-900 text-white border border-zinc-700 hover:bg-zinc-800'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'
                    }`}
                  >
                    {fanMode}
                  </button>
                ))}
              </div>
            </div>

            {/* Mode selection (Cool, Heat, Eco) */}
            <div className={`mt-6 pt-4 border-t ${isHighContrast ? 'border-zinc-800' : 'border-slate-200'}`}>
              <span
                className={`text-xs font-bold uppercase tracking-wider block mb-3 text-left ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-700 font-bold'
                }`}
              >
                Comfort Climate Mode
              </span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => updateAC({ mode: 'cool', power: true })}
                  className={`py-2.5 sm:py-3 px-1.5 sm:px-2 rounded-xl text-xs font-bold flex flex-col xs:flex-row items-center justify-center gap-1 transition-all overflow-hidden break-words text-center cursor-pointer ${
                    ac.mode === 'cool'
                      ? isHighContrast
                        ? 'bg-cyan-300 text-black font-black'
                        : 'bg-blue-600 text-white font-bold shadow-sm'
                      : isHighContrast
                      ? 'bg-zinc-900 text-white border border-zinc-700'
                      : 'bg-slate-50 border border-slate-300 text-slate-800 font-extrabold hover:bg-slate-100'
                  }`}
                >
                  <Wind className="w-4 h-4 shrink-0" /> <span>Cool</span>
                </button>
                <button
                  onClick={() => updateAC({ mode: 'heat', power: true })}
                  className={`py-2.5 sm:py-3 px-1.5 sm:px-2 rounded-xl text-xs font-bold flex flex-col xs:flex-row items-center justify-center gap-1 transition-all overflow-hidden break-words text-center cursor-pointer ${
                    ac.mode === 'heat'
                      ? isHighContrast
                        ? 'bg-amber-400 text-black font-black'
                        : 'bg-amber-600 text-white font-bold shadow-sm'
                      : isHighContrast
                      ? 'bg-zinc-900 text-white border border-zinc-700'
                      : 'bg-slate-50 border border-slate-300 text-slate-800 font-extrabold hover:bg-slate-100'
                  }`}
                >
                  <Flame className="w-4 h-4 shrink-0" /> <span>Heat</span>
                </button>
                <button
                  onClick={() => updateAC({ mode: 'eco', power: true })}
                  className={`py-2.5 sm:py-3 px-1.5 sm:px-2 rounded-xl text-xs font-bold flex flex-col xs:flex-row items-center justify-center gap-1 transition-all overflow-hidden break-words text-center cursor-pointer ${
                    ac.mode === 'eco'
                      ? isHighContrast
                        ? 'bg-emerald-300 text-black font-black'
                        : 'bg-emerald-600 text-white font-bold shadow-sm'
                      : isHighContrast
                      ? 'bg-zinc-900 text-white border border-zinc-700'
                      : 'bg-slate-50 border border-slate-300 text-slate-800 font-extrabold hover:bg-slate-100'
                  }`}
                >
                  <Leaf className="w-4 h-4 shrink-0" /> <span>Eco</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
