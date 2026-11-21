import React, { useState } from 'react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';
import {
  RotateCcw,
  AlertOctagon,
  PhoneCall,
  UserPlus,
  MapPin,
  Activity,
  ShieldAlert,
  X,
  Phone,
  Trash2,
} from 'lucide-react';
import { EmergencyContact } from '../types';

export const EmergencyScreen: React.FC = () => {
  const {
    triggerEmergencyAlert,
    triggerSimulatedFall,
    fallSensor,
    emergencyContacts,
    addEmergencyContact,
    deleteEmergencyContact,
    lastDeletedContact,
    undoDeleteContact,
    setActiveScreen,
    contrastMode,
    liveAddress,
    currentUser,
  } = useSmartHome();

  const [isAddContactOpen, setIsAddContactOpen] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactRole, setNewContactRole] = useState('Family / Friend');
  const [newContactPhone, setNewContactPhone] = useState('');

  const primaryContact = emergencyContacts.find(c => c.isPrimary) || emergencyContacts[0];

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim() || !newContactPhone.trim()) return;

    addEmergencyContact({
      name: newContactName,
      role: newContactRole,
      phone: newContactPhone,
      isPrimary: false,
      avatar: '👤',
    });

    setNewContactName('');
    setNewContactPhone('');
    setIsAddContactOpen(false);
  };

  const isHighContrast = contrastMode === 'high-contrast';

  return (
    <div className="pb-32 pt-3 px-3 sm:px-6 lg:px-8 max-w-xl md:max-w-4xl lg:max-w-5xl mx-auto">
      {/* Header with Undo button and "Emergency" Title */}
      <div className="flex items-center justify-between gap-2 mb-4">
        {/* Prominent Undo Button instead of redundant Back arrow */}
        <button
          type="button"
          onClick={() => {
            if (lastDeletedContact) {
              undoDeleteContact();
            } else {
              soundFx.playClick();
            }
          }}
          disabled={!lastDeletedContact}
          className={`h-10 sm:h-11 px-3 sm:px-3.5 rounded-2xl border flex items-center justify-center gap-1.5 transition-all shrink-0 active:scale-95 ${
            lastDeletedContact
              ? isHighContrast
                ? 'bg-yellow-400 text-black border-2 border-yellow-300 font-black shadow-lg ring-2 ring-yellow-400/40 animate-pulse cursor-pointer'
                : 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 font-extrabold shadow-md shadow-amber-500/20 cursor-pointer'
              : isHighContrast
              ? 'bg-zinc-900/60 border-zinc-800 text-zinc-600 cursor-not-allowed opacity-40'
              : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-50'
          }`}
          aria-label={lastDeletedContact ? `Undo removal of ${lastDeletedContact.item.name}` : 'Undo (no deleted contact)'}
          title={lastDeletedContact ? `Undo removal of "${lastDeletedContact.item.name}"` : 'Undo'}
        >
          <RotateCcw className="w-4 h-4 sm:w-4.5 sm:h-4.5" strokeWidth={2.6} />
          <span className="text-xs sm:text-sm font-extrabold">Undo</span>
        </button>

        <div className="min-w-0 text-center flex-1 px-1">
          <h1 className={`text-lg sm:text-2xl font-black tracking-tight truncate ${isHighContrast ? '!text-white' : 'text-red-600'}`}>
            Emergency & SOS
          </h1>
          <p className={`text-[10px] sm:text-xs font-bold truncate ${isHighContrast ? 'text-zinc-200' : 'text-slate-700 font-semibold'}`}>
            One-Touch Help & Caregiver Dispatch
          </p>
        </div>

        <div className="w-10 sm:w-11" />
      </div>

      {/* Quick Undo Banner if a contact was recently removed */}
      {lastDeletedContact && (
        <div
          role="alert"
          className={`mb-4 p-3.5 sm:p-4 rounded-2xl border-2 flex items-center justify-between gap-3 shadow-lg animate-in slide-in-from-top-2 duration-200 ${
            isHighContrast
              ? 'bg-zinc-950 border-yellow-300 text-white'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xl shrink-0">🗑️</span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold truncate">
                Removed contact <strong>"{lastDeletedContact.item.name}"</strong>
              </p>
              <p className="text-[11px] opacity-80">Made a mistake? Tap to restore contact.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={undoDeleteContact}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-1.5 shrink-0 transition-all active:scale-95 shadow-sm ${
              isHighContrast
                ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore</span>
          </button>
        </div>
      )}

      {/* GIANT "SOS" BUTTON */}
      <div className="mb-6">
        <button
          onClick={() => triggerEmergencyAlert('sos_button')}
          className={`w-full py-10 sm:py-12 rounded-3xl text-center flex flex-col items-center justify-center transition-all active:scale-95 shadow-2xl relative overflow-hidden group ${
            isHighContrast
              ? 'bg-red-700 text-white border-4 border-yellow-300'
              : 'bg-red-600 hover:bg-red-700 text-white shadow-red-600/40 border-4 border-red-400 animate-emergency-pulse'
          }`}
          aria-label="Trigger SOS Emergency"
        >
          <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
          <AlertOctagon className="w-16 h-16 sm:w-20 sm:h-20 mb-2 drop-shadow-md" />
          <span className="text-5xl sm:text-6xl font-black tracking-widest drop-shadow-md">
            SOS
          </span>
          <span className="text-xs sm:text-sm font-bold uppercase tracking-wider mt-2 bg-red-800/80 px-4 py-1 rounded-full text-white">
            Press for Instant Help
          </span>
        </button>
      </div>

      {/* Two Big Action Buttons: [Call Caretaker] & [+] Add Emergency Contact */}
      <div className="grid grid-cols-1 xs:grid-cols-2 gap-3 sm:gap-4 mb-6">
        {/* Box 1: "Call Caretaker" */}
        <a
          href={`tel:${primaryContact?.phone || '555-019-2834'}`}
          onClick={() => soundFx.playClick()}
          className={`p-4 sm:p-5 rounded-2xl border-2 flex flex-col items-center justify-center text-center gap-2 transition-all active:scale-95 min-h-[130px] h-auto overflow-hidden break-words ${
            isHighContrast
              ? 'bg-black border-yellow-300 text-yellow-300 hover:bg-zinc-900'
              : 'bg-white border-slate-200 hover:border-emerald-500 text-slate-800 shadow-sm'
          }`}
        >
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <PhoneCall className="w-6 h-6" />
          </div>
          <span className="font-extrabold text-sm sm:text-base leading-tight break-words">
            Call Caretaker
          </span>
          <span className={`text-xs font-bold truncate max-w-full ${isHighContrast ? 'text-zinc-200' : 'text-slate-700'}`}>
            {primaryContact?.name || 'Add Caregiver'}
          </span>
        </a>

        {/* Box 2: "+ Add Emergency Contact" */}
        <button
          onClick={() => {
            soundFx.playClick();
            setIsAddContactOpen(true);
          }}
          className={`p-4 sm:p-5 rounded-2xl border-2 flex flex-col items-center justify-center text-center gap-2 transition-all active:scale-95 min-h-[130px] h-auto overflow-hidden break-words cursor-pointer ${
            isHighContrast
              ? 'bg-black border-yellow-300 text-yellow-300 hover:bg-zinc-900'
              : 'bg-white border-slate-300 hover:border-blue-500 text-slate-800 shadow-sm'
          }`}
        >
          <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center shrink-0">
            <UserPlus className="w-6 h-6" />
          </div>
          <span className="font-extrabold text-sm sm:text-base leading-tight break-words">
            Add Contact
          </span>
          <span className={`text-xs font-bold break-words ${isHighContrast ? 'text-zinc-200' : 'text-slate-700'}`}>
            Family / Doctor
          </span>
        </button>
      </div>

      {/* Emergency Contact List */}
      <div className="mb-6">
        <h3 className={`text-xs font-black uppercase tracking-wider mb-3 ${
          isHighContrast ? 'text-yellow-300' : 'text-slate-800'
        }`}>
          Emergency Contacts ({emergencyContacts.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {emergencyContacts.map(contact => (
          <div
            key={contact.id}
            className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
              isHighContrast
                ? 'bg-black border-white text-white'
                : 'bg-white border-slate-200 shadow-sm text-slate-900'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-2xl shrink-0">{contact.avatar || '👤'}</span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-sm sm:text-base truncate">{contact.name}</h4>
                  {contact.isPrimary && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 shrink-0">
                      Primary
                    </span>
                  )}
                </div>
                <p className={`text-xs font-semibold truncate ${isHighContrast ? 'text-zinc-300' : 'text-slate-700'}`}>
                  {contact.role} · {contact.phone}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={`tel:${contact.phone}`}
                className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center transition-colors"
                title={`Call ${contact.name}`}
              >
                <Phone className="w-4 h-4" />
              </a>
              {!contact.isPrimary && (
                <button
                  type="button"
                  onClick={() => deleteEmergencyContact(contact.id)}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isHighContrast
                      ? 'text-zinc-300 hover:text-red-400 hover:bg-zinc-800'
                      : 'text-slate-700 hover:text-red-600 hover:bg-red-50'
                  }`}
                  title={`Delete ${contact.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
        </div>
      </div>

      {/* Add Contact Modal - Dynamic & High Contrast */}
      {isAddContactOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto"
        >
          <div
            className={`w-full max-w-md max-h-[92vh] flex flex-col rounded-3xl shadow-2xl transition-all overflow-hidden my-auto border-2 ${
              isHighContrast
                ? 'bg-black text-white border-yellow-300 ring-2 ring-yellow-400/20'
                : 'bg-white text-slate-900 border-slate-200'
            }`}
          >
            <div
              className={`flex items-center justify-between px-5 py-4 border-b shrink-0 ${
                isHighContrast ? 'border-yellow-300/40 bg-zinc-950' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <h3 id="contact-modal-title" className="text-lg sm:text-xl font-black tracking-tight">
                Add Emergency Contact
              </h3>
              <button
                type="button"
                onClick={() => setIsAddContactOpen(false)}
                className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition-all active:scale-90 ${
                  isHighContrast
                    ? 'bg-yellow-400 text-black font-black hover:bg-yellow-300'
                    : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                }`}
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" strokeWidth={2.5} />
              </button>
            </div>

            <form onSubmit={handleAddContact} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              <div>
                <label className={`block text-xs sm:text-sm font-extrabold uppercase tracking-wider mb-1.5 ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                }`}>
                  Contact Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newContactName}
                  onChange={e => setNewContactName(e.target.value)}
                  placeholder="e.g. David (Neighbor), Jake"
                  className={`w-full min-h-[48px] px-4 rounded-xl border-2 text-base font-bold focus:outline-none focus:ring-2 transition-all ${
                    isHighContrast
                      ? 'bg-zinc-900 text-white placeholder-zinc-400 border-yellow-300 focus:ring-yellow-300'
                      : 'bg-white text-slate-900 placeholder-slate-400 border-slate-300 focus:ring-blue-600 focus:border-blue-600'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs sm:text-sm font-extrabold uppercase tracking-wider mb-1.5 ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                }`}>
                  Relationship / Role
                </label>
                <input
                  type="text"
                  value={newContactRole}
                  onChange={e => setNewContactRole(e.target.value)}
                  placeholder="e.g. Neighbor, Family Doctor"
                  className={`w-full min-h-[48px] px-4 rounded-xl border-2 text-sm sm:text-base font-bold focus:outline-none focus:ring-2 transition-all ${
                    isHighContrast
                      ? 'bg-zinc-900 text-white placeholder-zinc-400 border-yellow-300 focus:ring-yellow-300'
                      : 'bg-white text-slate-900 placeholder-slate-400 border-slate-300 focus:ring-blue-600 focus:border-blue-600'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs sm:text-sm font-extrabold uppercase tracking-wider mb-1.5 ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                }`}>
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={newContactPhone}
                  onChange={e => setNewContactPhone(e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className={`w-full min-h-[48px] px-4 rounded-xl border-2 text-sm sm:text-base font-bold focus:outline-none focus:ring-2 transition-all ${
                    isHighContrast
                      ? 'bg-zinc-900 text-white placeholder-zinc-400 border-yellow-300 focus:ring-yellow-300'
                      : 'bg-white text-slate-900 placeholder-slate-400 border-slate-300 focus:ring-blue-600 focus:border-blue-600'
                  }`}
                />
              </div>

              <div className="pt-3 flex flex-col xs:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddContactOpen(false)}
                  className={`min-h-[48px] flex-1 py-3 px-4 rounded-2xl border-2 font-black text-sm sm:text-base transition-all active:scale-95 ${
                    isHighContrast
                      ? 'border-white text-white hover:bg-zinc-900'
                      : 'border-2 border-slate-400 text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`min-h-[48px] flex-1 py-3 px-4 rounded-2xl font-black text-sm sm:text-base shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 ${
                    isHighContrast
                      ? 'bg-yellow-400 text-black hover:bg-yellow-300 border-2 border-yellow-300'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  <span>Save Contact</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
