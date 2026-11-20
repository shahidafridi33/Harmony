import React, { useState } from 'react';
import { UserRole } from '../types';
import { useSmartHome } from '../context/SmartHomeContext';
import { dbService, normalizeSeniorId } from '../db/database';
import { soundFx } from '../utils/audio';
import {
  LogIn,
  UserCheck,
  Lock,
  User,
  Shield,
  AlertCircle,
  CheckCircle2,
  Info,
} from 'lucide-react';

export const AuthScreen: React.FC = () => {
  const { loginWithCredentials, registerNewAccount, contrastMode } = useSmartHome();
  const [selectedRole, setSelectedRole] = useState<UserRole>('elderly');
  const [isSignup, setIsSignup] = useState(false);

  // Login form state
  const [loginId, setLoginId] = useState('robert');
  const [password, setPassword] = useState('1234');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Signup form state (intentionally blank — never prefill Robert's ID or address!)
  const [regName, setRegName] = useState('');
  const [regLoginId, setRegLoginId] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regSeniorId, setRegSeniorId] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regSuccessMsg, setRegSuccessMsg] = useState<string | null>(null);

  const handlePortalSwitch = (role: UserRole) => {
    soundFx.playClick();
    setSelectedRole(role);
    setErrorMessage(null);
    setInfoMessage(null);
    setRegSuccessMsg(null);
    if (role === 'elderly') {
      setLoginId('robert');
      setPassword('1234');
    } else {
      setLoginId('sarah');
      setPassword('caregiver123');
    }
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const result = loginWithCredentials(loginId, password, selectedRole);
    if (!result.success) {
      soundFx.playWarningBeep();
      setErrorMessage(result.error || 'Authentication error.');
    }
  };

  const handleSignupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (!regName.trim() || !regLoginId.trim() || !regPassword.trim()) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }

    if (selectedRole === 'caregiver') {
      const cleanedSeniorId = normalizeSeniorId(regSeniorId);
      if (!cleanedSeniorId) {
        setErrorMessage('Please enter the exact Senior ID of the senior you are assigned to monitor.');
        return;
      }
      const existingSenior = dbService.getSeniorBySeniorId(cleanedSeniorId);
      if (!existingSenior) {
        soundFx.playWarningBeep();
        setErrorMessage(
          `No Senior account found with Senior ID "${cleanedSeniorId}". Create the Senior account first and enter their exact Senior ID.`
        );
        return;
      }
    }

    const assignedSeniorId =
      selectedRole === 'elderly'
        ? dbService.generateUniqueSeniorId()
        : normalizeSeniorId(regSeniorId);

    const result = registerNewAccount({
      loginId: regLoginId.trim(),
      passwordHash: regPassword.trim(),
      name: regName.trim(),
      role: selectedRole,
      seniorId: assignedSeniorId,
      avatar: selectedRole === 'elderly' ? '👴' : '👩‍⚕️',
      phone: '+1 (555) 000-0000',
      address: regAddress.trim(),
      roomLocation: selectedRole === 'elderly' ? 'Living Room' : 'Caregiver Portal',
      preferredFontSize: selectedRole === 'elderly' ? 'large' : 'normal',
      contrastMode: 'standard',
      voiceSpeed: selectedRole === 'elderly' ? 0.9 : 1.0,
      voiceEnabled: true,
    });

    if (!result.success) {
      soundFx.playWarningBeep();
      setErrorMessage(result.error || 'Registration failed.');
    } else {
      setRegSuccessMsg('Account created successfully! Logging you in...');
    }
  };

  const isHighContrast = contrastMode === 'high-contrast';

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-slate-900 text-white">
      <div
        className={`w-full max-w-md rounded-3xl p-6 sm:p-8 shadow-2xl border transition-all ${
          isHighContrast
            ? 'bg-black border-2 border-yellow-300 text-white'
            : 'bg-zinc-950/95 border-zinc-800 text-white'
        }`}
      >
        {/* Brand Header: HARMONY */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600/30 to-indigo-600/30 border border-blue-500/40 text-blue-400 mb-3 shadow-lg">
            <span className="text-3xl">🏠</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-[0.2em] text-white mb-1 uppercase">
            HARMONY
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-blue-300 tracking-wide">
            Technology in Harmony with Life.
          </p>
        </div>

        {/* Portal Selector (Separate Logins) */}
        <div className="mb-5 p-1.5 bg-zinc-900 rounded-2xl flex items-center border border-zinc-800">
          <button
            type="button"
            onClick={() => handlePortalSwitch('elderly')}
            className={`flex-1 py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              selectedRole === 'elderly'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-300 hover:text-white font-bold'
            }`}
          >
            <span>👴 Senior Portal</span>
          </button>
          <button
            type="button"
            onClick={() => handlePortalSwitch('caregiver')}
            className={`flex-1 py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              selectedRole === 'caregiver'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-slate-300 hover:text-white font-bold'
            }`}
          >
            <span>👩‍⚕️ Caregiver Portal</span>
          </button>
        </div>

        {/* Security Isolation Notice */}
        <div
          className={`p-3 rounded-2xl border mb-5 text-xs ${
            selectedRole === 'elderly'
              ? 'bg-blue-950/40 border-blue-800/60 text-blue-200'
              : 'bg-emerald-950/40 border-emerald-800/60 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-1.5 font-bold mb-0.5">
            <Shield className="w-3.5 h-3.5" />
            <span>
              {selectedRole === 'elderly' ? 'Senior Resident Portal' : 'Caregiver Guardian Portal'}
            </span>
          </div>
          <p className="text-[11px] text-slate-300">
            {selectedRole === 'elderly'
              ? 'Each Senior has a private, isolated smart home partition with a unique Senior ID.'
              : 'Caregivers can only view and control the exact Senior linked to their assigned Senior ID.'}
          </p>
        </div>

        {/* Error message banner */}
        {errorMessage && (
          <div className="mb-4 p-3 rounded-2xl bg-red-950/80 border border-red-500/50 text-red-200 text-xs font-semibold flex items-start gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {infoMessage && (
          <div className="mb-4 p-3 rounded-2xl bg-blue-950/80 border border-blue-500/50 text-blue-200 text-xs font-semibold flex items-start gap-2 animate-in fade-in">
            <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
            <span>{infoMessage}</span>
          </div>
        )}

        {regSuccessMsg && (
          <div className="mb-4 p-3 rounded-2xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{regSuccessMsg}</span>
          </div>
        )}

        {!isSignup ? (
          /* LOGIN FORM */
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                {selectedRole === 'elderly' ? 'Senior Login ID or Senior ID' : 'Caregiver Login ID'}
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={loginId}
                  onChange={e => setLoginId(e.target.value)}
                  placeholder={selectedRole === 'elderly' ? 'e.g. robert or SH-8842' : 'e.g. sarah'}
                  className="w-full h-13 pl-11 pr-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-base font-medium placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
                <User className="w-5 h-5 text-slate-400 absolute left-3.5 top-4" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                {selectedRole === 'elderly' ? 'Senior 4-Digit PIN or Password' : 'Caregiver Password'}
              </label>
              <div className="relative">
                <input
                  type={selectedRole === 'elderly' ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder={selectedRole === 'elderly' ? '1234' : '••••••••'}
                  className="w-full h-13 pl-11 pr-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-base font-medium placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
                <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-4" />
              </div>
            </div>

            <button
              type="submit"
              className={`w-full h-13 rounded-full active:scale-[0.98] text-white font-extrabold text-base shadow-lg flex items-center justify-center gap-2 transition-all mt-4 cursor-pointer ${
                selectedRole === 'elderly'
                  ? 'bg-blue-600 hover:bg-blue-500 shadow-blue-600/30'
                  : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/30'
              }`}
            >
              <LogIn className="w-5 h-5" />
              <span>Login as {selectedRole === 'elderly' ? 'Senior' : 'Caregiver'}</span>
            </button>
          </form>
        ) : (
          /* SIGNUP FORM */
          <form onSubmit={handleSignupSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={regName}
                onChange={e => setRegName(e.target.value)}
                placeholder={selectedRole === 'elderly' ? 'e.g. Eleanor Vance' : 'e.g. Maya Patel'}
                className="w-full h-12 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                Unique Login ID
              </label>
              <input
                type="text"
                required
                value={regLoginId}
                onChange={e => setRegLoginId(e.target.value)}
                placeholder={selectedRole === 'elderly' ? 'e.g. eleanor' : 'e.g. maya_caregiver'}
                className="w-full h-12 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                {selectedRole === 'elderly' ? '4-Digit PIN' : 'Password'}
              </label>
              <input
                type="password"
                required
                value={regPassword}
                onChange={e => setRegPassword(e.target.value)}
                placeholder={selectedRole === 'elderly' ? 'e.g. 5678' : '••••••••'}
                className="w-full h-12 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {selectedRole === 'elderly' ? (
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Home Address (Optional)
                </label>
                <input
                  type="text"
                  value={regAddress}
                  onChange={e => setRegAddress(e.target.value)}
                  placeholder="e.g. 410 Oakwood Lane, Austin, TX"
                  className="w-full h-12 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  A unique Senior ID (e.g. SH-4821) will be automatically generated for your account.
                </p>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Assigned Senior ID to Monitor
                </label>
                <input
                  type="text"
                  required
                  value={regSeniorId}
                  onChange={e => setRegSeniorId(e.target.value.toUpperCase())}
                  placeholder="Enter Senior's ID (e.g. SH-4821)"
                  className="w-full h-12 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-mono font-bold tracking-wider placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Find this ID in the Senior's top bar or Settings screen to link only to that Senior.
                </p>
              </div>
            )}

            <button
              type="submit"
              className={`w-full h-13 rounded-full active:scale-[0.98] text-white font-extrabold text-base shadow-lg flex items-center justify-center gap-2 transition-all mt-3 cursor-pointer ${
                selectedRole === 'elderly'
                  ? 'bg-blue-600 hover:bg-blue-500'
                  : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
            >
              <UserCheck className="w-5 h-5" />
              <span>Create {selectedRole === 'elderly' ? 'Senior' : 'Caregiver'} Account</span>
            </button>
          </form>
        )}

        {/* Footer Links */}
        <div className="mt-5 pt-4 border-t border-zinc-800 text-center space-y-2">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              setErrorMessage(null);
              setInfoMessage(
                selectedRole === 'elderly'
                  ? 'Ask your assigned caregiver to help reset your Senior PIN from their portal.'
                  : 'Password recovery instructions have been dispatched to your registered contact.'
              );
            }}
            className="text-xs text-slate-300 hover:text-white font-semibold underline transition-colors block mx-auto cursor-pointer"
          >
            Forgot password or PIN?
          </button>
          <div className="text-xs text-slate-300 font-medium">
            {isSignup ? 'Already have an account?' : 'Need to register a separate account?'}{' '}
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setIsSignup(!isSignup);
                setErrorMessage(null);
                setInfoMessage(null);
                setRegSuccessMsg(null);
                setRegSeniorId('');
              }}
              className="text-blue-400 hover:text-blue-300 underline font-bold cursor-pointer"
            >
              {isSignup ? 'Login here' : 'Sign up'}
            </button>
          </div>
        </div>

        {/* Demo Credentials Reference */}
        <div className="mt-4 p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800 text-[11px] text-slate-300 text-center">
          <span className="font-bold text-white">Demo Accounts:</span>
          <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[10px]">
            <span>
              👴 Senior: <strong className="text-white">robert</strong> / <strong className="text-white">1234</strong>
            </span>
            <span>
              👩‍⚕️ Caregiver: <strong className="text-white">sarah</strong> / <strong className="text-white">caregiver123</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
