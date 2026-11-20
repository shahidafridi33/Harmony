import React from 'react';
import { AlertTriangle, Phone, ShieldCheck, MapPin, CheckCircle2, MessageSquare, Radio } from 'lucide-react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';

export const FallDetectionModal: React.FC = () => {
  const {
    currentUser,
    monitoredSenior,
    primaryCaregiverName,
    activeEmergencyAlert,
    cancelEmergencyCountdown,
    resolveEmergencyAlert,
    emergencyContacts,
    fallSensor,
    contrastMode,
  } = useSmartHome();

  if (!activeEmergencyAlert) return null;

  const isFall = activeEmergencyAlert.type === 'fall_detected';
  const isCountdown = activeEmergencyAlert.status === 'countdown';
  const isHighContrast = contrastMode === 'high-contrast';

  const primaryContact = emergencyContacts.find(c => c.isPrimary) || emergencyContacts[0];
  const seniorName = monitoredSenior?.name || currentUser.name;
  const caregiverDisplay = primaryContact?.name || primaryCaregiverName;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-red-950/80 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        className={`w-full max-w-lg rounded-3xl p-6 sm:p-8 shadow-2xl transition-all ${
          isHighContrast
            ? 'bg-black text-white border-4 border-yellow-300'
            : 'bg-white text-slate-900 border-2 border-red-500'
        }`}
      >
        {isCountdown ? (
          /* COUNTDOWN PHASE (15s for fall, 5s for SOS) */
          <div className="flex flex-col items-center text-center">
            <div className={`w-24 h-24 rounded-full flex items-center justify-center mb-4 animate-emergency-pulse ${
              isHighContrast ? 'bg-zinc-900 text-red-400' : 'bg-red-100 text-red-600'
            }`}>
              <AlertTriangle className="w-14 h-14" />
            </div>

            <span className="text-sm font-extrabold uppercase tracking-wider text-red-600 mb-1 flex items-center gap-1.5">
              <Radio className="w-4 h-4 animate-ping" />
              {isFall ? 'Wearable Sensor Alert' : 'Emergency SOS Triggered'}
            </span>

            <h2 className={`text-2xl sm:text-3xl font-black mb-2 ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>
              {isFall ? 'FALL DETECTED!' : 'EMERGENCY ALERT'}
            </h2>

            <p className={`text-base mb-6 font-semibold ${isHighContrast ? 'text-zinc-200' : 'text-slate-700'}`}>
              {isFall
                ? `Your ${fallSensor.name} detected a sudden impact. Calling contacts automatically in:`
                : 'Emergency signal activated. Calling contacts in:'}
            </p>

            {/* Countdown Ring / Big Number */}
            <div className={`w-28 h-28 rounded-full border-4 border-red-500 flex items-center justify-center mb-6 shadow-inner ${
              isHighContrast ? 'bg-zinc-900' : 'bg-red-50'
            }`}>
              <span className="text-5xl font-black text-red-600 tabular-nums">
                {activeEmergencyAlert.countdownRemaining}
              </span>
              <span className="text-xs text-red-600 font-bold ml-1">sec</span>
            </div>

            {/* Location context */}
            <div className={`flex items-center gap-2 p-3 rounded-xl mb-6 text-sm w-full justify-center border ${
              isHighContrast ? 'bg-zinc-900 border-zinc-700 text-zinc-200' : 'bg-slate-100 border-slate-200 text-slate-900'
            }`}>
              <MapPin className="w-4 h-4 text-red-500 shrink-0" />
              <span className="font-bold">{activeEmergencyAlert.address} ({activeEmergencyAlert.room})</span>
            </div>

            {/* Senior OK Button (Big False Alarm Cancel) */}
            <div className="w-full space-y-3">
              <button
                onClick={cancelEmergencyCountdown}
                className="w-full py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-black text-lg shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-transform cursor-pointer"
              >
                <CheckCircle2 className="w-6 h-6" />
                <span>I AM OK — FALSE ALARM</span>
              </button>

              <button
                onClick={() => {
                  soundFx.playSosSiren();
                  activeEmergencyAlert.countdownRemaining = 0;
                }}
                className="w-full py-3 px-6 rounded-2xl bg-red-600 hover:bg-red-700 active:scale-[0.98] text-white font-black text-base shadow-md transition-transform flex items-center justify-center gap-2 cursor-pointer"
              >
                <Phone className="w-5 h-5" />
                <span>SEND HELP IMMEDIATELY</span>
              </button>
            </div>
          </div>
        ) : (
          /* DISPATCHED PHASE (Alerts Sent via SMS & Push) */
          <div className="flex flex-col text-left">
            <div className={`flex items-center gap-3 mb-4 pb-4 border-b ${
              isHighContrast ? 'border-zinc-800' : 'border-red-200'
            }`}>
              <div className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center shrink-0 animate-bounce">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-xl font-black text-red-600">
                  {isFall ? 'FALL ALERT DISPATCHED' : 'EMERGENCY DISPATCHED'}
                </h3>
                <p className={`text-xs font-semibold ${isHighContrast ? 'text-zinc-300' : 'text-slate-700'}`}>
                  Caregivers & Emergency services notified
                </p>
              </div>
            </div>

            {/* Notification Delivery Proof (User Requirement) */}
            <div className="space-y-3 mb-6">
              {/* Push Notification confirmation */}
              <div className={`p-3 rounded-xl border ${
                isHighContrast ? 'bg-zinc-900 border-red-500' : 'bg-red-50 border-red-200'
              }`}>
                <div className="flex items-center gap-2 text-xs font-bold text-red-700 mb-1">
                  <Radio className="w-3.5 h-3.5 animate-pulse" />
                  <span>EMERGENCY PUSH NOTIFICATION SENT</span>
                </div>
                <p className={`text-xs font-medium ${isHighContrast ? 'text-zinc-200' : 'text-slate-800'}`}>
                  Broadcast to {caregiverDisplay}&apos;s smartphone with high-priority audible breakthrough alarm.
                </p>
              </div>

              {/* SMS Notification with Location confirmation */}
              <div className={`p-3 rounded-xl border ${
                isHighContrast ? 'bg-zinc-900 border-emerald-400' : 'bg-emerald-50 border-emerald-200'
              }`}>
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 mb-1">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>SMS DELIVERED WITH GPS LOCATION</span>
                </div>
                <p className={`text-xs font-mono p-2 rounded border ${
                  isHighContrast ? 'bg-black text-yellow-300 border-zinc-700' : 'bg-white text-slate-900 border-emerald-300'
                }`}>
                  &quot;🚨 FALL ALERT for {seniorName} at {activeEmergencyAlert.address} ({activeEmergencyAlert.room})! Sensor: {fallSensor.name}. GPS: 37.7749° N, 122.4194° W.&quot;
                </p>
              </div>
            </div>

            {/* Contact Actions */}
            <div className="space-y-3">
              <a
                href={`tel:${primaryContact.phone}`}
                onClick={() => soundFx.playClick()}
                className="w-full py-4 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-lg shadow-lg flex items-center justify-center gap-3 transition-colors text-center cursor-pointer"
              >
                <Phone className="w-6 h-6" />
                <span>Call Caregiver: {primaryContact.name}</span>
              </a>

              <a
                href="tel:911"
                onClick={() => soundFx.playClick()}
                className="w-full py-3.5 px-6 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-base flex items-center justify-center gap-2 transition-colors text-center cursor-pointer"
              >
                <AlertTriangle className="w-5 h-5" />
                <span>Call Emergency 911</span>
              </a>

              <button
                onClick={resolveEmergencyAlert}
                className={`w-full py-3 rounded-xl border font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                  isHighContrast
                    ? 'border-zinc-700 text-white hover:bg-zinc-800'
                    : 'border-slate-300 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>I'm Safe Now (Clear Emergency)</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
