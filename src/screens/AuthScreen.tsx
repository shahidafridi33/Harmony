import React, { useState } from 'react';
import { UserProfile, UserRole } from '../types';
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
  Copy,
  Check,
  ArrowRight,
  UserPlus,
  Link2,
  SkipForward,
} from 'lucide-react';

type SignupMode = 'new_senior' | 'existing_senior_caregiver';
type SeniorSignupStep = 'create_senior' | 'map_caregiver' | 'complete';

export const AuthScreen: React.FC = () => {
  const { loginWithCredentials, registerNewAccount, completeSignIn, contrastMode } = useSmartHome();
  const [selectedRole, setSelectedRole] = useState<UserRole>('elderly');
  const [isSignup, setIsSignup] = useState(false);

  // Signup wizard state
  const [signupMode, setSignupMode] = useState<SignupMode>('new_senior');
  const [signupStep, setSignupStep] = useState<SeniorSignupStep>('create_senior');
  const [createdSenior, setCreatedSenior] = useState<(UserProfile & { loginId: string }) | null>(null);
  const [createdCaregiver, setCreatedCaregiver] = useState<(UserProfile & { loginId: string }) | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Login form state
  const [loginId, setLoginId] = useState('robert');
  const [password, setPassword] = useState('1234');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Senior creation form state (Step 1)
  const [seniorName, setSeniorName] = useState('');
  const [seniorLoginId, setSeniorLoginId] = useState('');
  const [seniorPin, setSeniorPin] = useState('');
  const [seniorAddress, setSeniorAddress] = useState('');

  // Caregiver creation form state (Step 2 OR Add Caregiver for Existing Senior)
  const [cgName, setCgName] = useState('');
  const [cgLoginId, setCgLoginId] = useState('');
  const [cgPassword, setCgPassword] = useState('');
  const [cgPhone, setCgPhone] = useState('');
  const [existingSeniorIdInput, setExistingSeniorIdInput] = useState('');

  const [regSuccessMsg, setRegSuccessMsg] = useState<string | null>(null);

  const resetSignupFlow = (mode: SignupMode = 'new_senior') => {
    setSignupMode(mode);
    setSignupStep('create_senior');
    setCreatedSenior(null);
    setCreatedCaregiver(null);
    setCopiedId(false);
    setErrorMessage(null);
    setInfoMessage(null);
    setRegSuccessMsg(null);
    setSeniorName('');
    setSeniorLoginId('');
    setSeniorPin('');
    setSeniorAddress('');
    setCgName('');
    setCgLoginId('');
    setCgPassword('');
    setCgPhone('');
    setExistingSeniorIdInput('');
  };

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

  const handleCopySeniorId = async (sid: string) => {
    soundFx.playClick();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(sid);
      }
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2200);
    } catch {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2200);
    }
  };

  // Step 1 of New Senior Setup: Create Senior first & allot unique Senior ID
  const handleCreateSeniorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setRegSuccessMsg(null);

    if (!seniorName.trim() || !seniorLoginId.trim() || !seniorPin.trim()) {
      soundFx.playWarningBeep();
      setErrorMessage('Please fill in the Senior full name, login ID, and PIN/password.');
      return;
    }

    const allottedSeniorId = dbService.generateUniqueSeniorId();
    const result = registerNewAccount(
      {
        loginId: seniorLoginId.trim(),
        passwordHash: seniorPin.trim(),
        name: seniorName.trim(),
        role: 'elderly',
        seniorId: allottedSeniorId,
        avatar: '👴',
        phone: '+1 (555) 000-0000',
        address: seniorAddress.trim(),
        roomLocation: 'Living Room',
        preferredFontSize: 'large',
        contrastMode: 'standard',
        voiceSpeed: 0.9,
        voiceEnabled: true,
      },
      { autoLogin: false }
    );

    if (!result.success || !result.user) {
      soundFx.playWarningBeep();
      setErrorMessage(result.error || 'Could not create Senior account.');
      return;
    }

    setCreatedSenior({ ...result.user, loginId: seniorLoginId.trim() });
    setSignupStep('map_caregiver');
    setRegSuccessMsg(
      `Senior account created! Unique Senior ID ${result.user.seniorId} has been allotted.`
    );
  };

  // Step 2 of New Senior Setup: Create & Map Caregiver to the newly allotted Senior ID
  const handleCreateMappedCaregiverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setRegSuccessMsg(null);

    if (!createdSenior) {
      setErrorMessage('Please create the Senior account first.');
      setSignupStep('create_senior');
      return;
    }

    if (!cgName.trim() || !cgLoginId.trim() || !cgPassword.trim()) {
      soundFx.playWarningBeep();
      setErrorMessage('Please fill in the Caregiver full name, login ID, and password.');
      return;
    }

    const result = registerNewAccount(
      {
        loginId: cgLoginId.trim(),
        passwordHash: cgPassword.trim(),
        name: cgName.trim(),
        role: 'caregiver',
        seniorId: createdSenior.seniorId,
        avatar: '👩‍⚕️',
        phone: cgPhone.trim() || '+1 (555) 000-0000',
        address: createdSenior.address,
        roomLocation: 'Caregiver Portal',
        preferredFontSize: 'normal',
        contrastMode: 'standard',
        voiceSpeed: 1.0,
        voiceEnabled: true,
      },
      { autoLogin: false }
    );

    if (!result.success || !result.user) {
      soundFx.playWarningBeep();
      setErrorMessage(result.error || 'Could not create Caregiver account.');
      return;
    }

    setCreatedCaregiver({ ...result.user, loginId: cgLoginId.trim() });
    setSignupStep('complete');
    setRegSuccessMsg(
      `${result.user.name} is now mapped as the Caregiver for ${createdSenior.name} (${createdSenior.seniorId}).`
    );
  };

  // Skip adding caregiver right now -> sign directly into the newly created Senior account
  const handleSkipCaregiver = () => {
    if (!createdSenior) return;
    soundFx.playClick();
    completeSignIn(createdSenior);
  };

  // Add a Caregiver for an Existing Senior (using their allotted Senior ID)
  const handleAddCaregiverForExistingSeniorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setRegSuccessMsg(null);

    const cleanedSeniorId = normalizeSeniorId(existingSeniorIdInput);
    if (!cleanedSeniorId) {
      soundFx.playWarningBeep();
      setErrorMessage('Please enter the Senior ID of the existing senior account.');
      return;
    }

    const matchedSenior = dbService.getSeniorBySeniorId(cleanedSeniorId);
    if (!matchedSenior) {
      soundFx.playWarningBeep();
      setErrorMessage(
        `No Senior account found with Senior ID "${cleanedSeniorId}". Please double-check the Senior ID or register the Senior first.`
      );
      return;
    }

    if (!cgName.trim() || !cgLoginId.trim() || !cgPassword.trim()) {
      soundFx.playWarningBeep();
      setErrorMessage('Please fill in the Caregiver full name, login ID, and password.');
      return;
    }

    const result = registerNewAccount(
      {
        loginId: cgLoginId.trim(),
        passwordHash: cgPassword.trim(),
        name: cgName.trim(),
        role: 'caregiver',
        seniorId: matchedSenior.seniorId,
        avatar: '👩‍⚕️',
        phone: cgPhone.trim() || '+1 (555) 000-0000',
        address: matchedSenior.address,
        roomLocation: 'Caregiver Portal',
        preferredFontSize: 'normal',
        contrastMode: 'standard',
        voiceSpeed: 1.0,
        voiceEnabled: true,
      },
      { autoLogin: true }
    );

    if (!result.success) {
      soundFx.playWarningBeep();
      setErrorMessage(result.error || 'Could not link Caregiver account.');
    } else {
      setRegSuccessMsg(`Caregiver mapped to ${matchedSenior.name} (${matchedSenior.seniorId})! Logging in...`);
    }
  };

  // Live Senior ID lookup for "Add Caregiver for Existing Senior"
  const normalizedExistingLookup = normalizeSeniorId(existingSeniorIdInput);
  const liveMatchedSenior =
    normalizedExistingLookup.length >= 3
      ? dbService.getSeniorBySeniorId(normalizedExistingLookup)
      : null;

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
        <div className="text-center mb-5">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600/30 to-indigo-600/30 border border-blue-500/40 text-blue-400 mb-2.5 shadow-lg">
            <span className="text-3xl">🏠</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-[0.2em] text-white mb-0.5 uppercase">
            HARMONY
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-blue-300 tracking-wide">
            Technology in Harmony with Life.
          </p>
        </div>

        {/* LOGIN VIEW */}
        {!isSignup ? (
          <>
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

            {/* Alerts */}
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

            {/* Login Form */}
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
          </>
        ) : (
          /* GUIDED SIGNUP VIEW: Senior First -> Allotted Unique Senior ID -> Map Caregiver (or Skip) | Add Caregiver for Existing Senior */
          <div>
            {/* Signup Mode Switcher (hidden once in Step 2/3 of active Senior creation) */}
            {!(signupMode === 'new_senior' && signupStep !== 'create_senior') && (
              <div className="mb-4 p-1.5 bg-zinc-900 rounded-2xl grid grid-cols-2 gap-1.5 border border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    resetSignupFlow('new_senior');
                  }}
                  className={`py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer leading-tight text-center ${
                    signupMode === 'new_senior'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-300 hover:text-white hover:bg-zinc-800'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>New Senior Setup</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    resetSignupFlow('existing_senior_caregiver');
                  }}
                  className={`py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer leading-tight text-center ${
                    signupMode === 'existing_senior_caregiver'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-300 hover:text-white hover:bg-zinc-800'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Add Caregiver for Existing Senior</span>
                </button>
              </div>
            )}

            {/* Alerts */}
            {errorMessage && (
              <div className="mb-4 p-3 rounded-2xl bg-red-950/80 border border-red-500/50 text-red-200 text-xs font-semibold flex items-start gap-2 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {regSuccessMsg && (
              <div className="mb-4 p-3 rounded-2xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-xs font-semibold flex items-start gap-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{regSuccessMsg}</span>
              </div>
            )}

            {/* MODE 1: NEW SENIOR SETUP (2-STEP FLOW) */}
            {signupMode === 'new_senior' && (
              <div>
                {/* 2-Step Indicator */}
                <div className="flex items-center gap-2 mb-4 text-[11px] font-bold">
                  <div
                    className={`flex-1 py-1.5 px-2.5 rounded-xl border flex items-center justify-center gap-1.5 ${
                      signupStep === 'create_senior'
                        ? 'bg-blue-950/60 border-blue-500 text-blue-200'
                        : 'bg-emerald-950/50 border-emerald-600/60 text-emerald-300'
                    }`}
                  >
                    <span>{signupStep === 'create_senior' ? '1.' : '✓'}</span>
                    <span>Create Senior</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <div
                    className={`flex-1 py-1.5 px-2.5 rounded-xl border flex items-center justify-center gap-1.5 ${
                      signupStep === 'map_caregiver'
                        ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200'
                        : signupStep === 'complete'
                        ? 'bg-emerald-950/50 border-emerald-600/60 text-emerald-300'
                        : 'bg-zinc-900 border-zinc-800 text-slate-400'
                    }`}
                  >
                    <span>{signupStep === 'complete' ? '✓' : '2.'}</span>
                    <span>Map Caregiver</span>
                  </div>
                </div>

                {/* STEP 1: CREATE SENIOR ACCOUNT */}
                {signupStep === 'create_senior' && (
                  <form onSubmit={handleCreateSeniorSubmit} className="space-y-3.5">
                    <div className="p-3 rounded-2xl bg-blue-950/40 border border-blue-800/60 text-[11px] text-blue-200 leading-relaxed">
                      Create the <strong className="text-white">Senior account first</strong>. A unique{' '}
                      <strong className="text-white">Senior ID</strong> will be allotted so you can map a caregiver right after (or skip and add one later).
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                        Senior Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={seniorName}
                        onChange={e => setSeniorName(e.target.value)}
                        placeholder="e.g. Eleanor Vance"
                        className="w-full h-11 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                        Senior Unique Login ID
                      </label>
                      <input
                        type="text"
                        required
                        value={seniorLoginId}
                        onChange={e => setSeniorLoginId(e.target.value)}
                        placeholder="e.g. eleanor"
                        className="w-full h-11 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                        Senior 4-Digit PIN / Password
                      </label>
                      <input
                        type="password"
                        required
                        value={seniorPin}
                        onChange={e => setSeniorPin(e.target.value)}
                        placeholder="e.g. 5678"
                        className="w-full h-11 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                        Home Address (Optional)
                      </label>
                      <input
                        type="text"
                        value={seniorAddress}
                        onChange={e => setSeniorAddress(e.target.value)}
                        placeholder="e.g. 410 Oakwood Lane, Austin, TX"
                        className="w-full h-11 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full h-12 rounded-full bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-extrabold text-sm sm:text-base shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 transition-all mt-2 cursor-pointer"
                    >
                      <UserCheck className="w-5 h-5" />
                      <span>Create Senior & Generate Senior ID</span>
                    </button>
                  </form>
                )}

                {/* STEP 2: ALLOTTED SENIOR ID + OPTIONAL CAREGIVER CREATION & MAPPING */}
                {signupStep === 'map_caregiver' && createdSenior && (
                  <div className="space-y-4 animate-in fade-in duration-200">
                    {/* Prominent Allotted Unique Senior ID Card */}
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-950/90 to-indigo-950/80 border-2 border-blue-500/70">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-black uppercase tracking-widest text-blue-300">
                          Allotted Unique Senior ID
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopySeniorId(createdSenior.seniorId)}
                          className="px-2.5 py-1 rounded-lg bg-blue-600/30 hover:bg-blue-600/50 border border-blue-400/40 text-blue-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          {copiedId ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-300" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy ID</span>
                            </>
                          )}
                        </button>
                      </div>
                      <div className="text-2xl sm:text-3xl font-mono font-black tracking-widest text-white">
                        {createdSenior.seniorId}
                      </div>
                      <p className="text-[11px] text-blue-200 mt-1">
                        Senior: <strong className="text-white">{createdSenior.name}</strong> (Login ID:{' '}
                        <span className="font-mono text-white">{createdSenior.loginId}</span>)
                      </p>
                    </div>

                    {/* Caregiver Form pre-mapped to this Senior ID */}
                    <form onSubmit={handleCreateMappedCaregiverSubmit} className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                          <Link2 className="w-4 h-4" />
                          <span>Step 2: Create & Map Caregiver</span>
                        </h3>
                        <span className="text-[10px] font-bold text-slate-400">Optional</span>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                          Mapped Senior ID (Auto-Filled)
                        </label>
                        <input
                          type="text"
                          readOnly
                          value={createdSenior.seniorId}
                          className="w-full h-10 px-3.5 rounded-xl bg-emerald-950/40 border border-emerald-600/60 text-emerald-200 text-sm font-mono font-black tracking-widest cursor-not-allowed"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                          Caregiver Full Name
                        </label>
                        <input
                          type="text"
                          required
                          value={cgName}
                          onChange={e => setCgName(e.target.value)}
                          placeholder="e.g. Maya Patel"
                          className="w-full h-11 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                            Caregiver Login ID
                          </label>
                          <input
                            type="text"
                            required
                            value={cgLoginId}
                            onChange={e => setCgLoginId(e.target.value)}
                            placeholder="e.g. maya"
                            className="w-full h-11 px-3.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                            Caregiver Password
                          </label>
                          <input
                            type="password"
                            required
                            value={cgPassword}
                            onChange={e => setCgPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full h-11 px-3.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                          Caregiver Phone (Optional)
                        </label>
                        <input
                          type="tel"
                          value={cgPhone}
                          onChange={e => setCgPhone(e.target.value)}
                          placeholder="e.g. +1 (555) 234-5678"
                          className="w-full h-10 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full h-12 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-extrabold text-sm sm:text-base shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Link2 className="w-4 h-4" />
                        <span>Create Caregiver & Map to {createdSenior.seniorId}</span>
                      </button>
                    </form>

                    {/* Skip Option when there is no caregiver yet */}
                    <div className="pt-2 border-t border-zinc-800 space-y-2">
                      <button
                        type="button"
                        onClick={handleSkipCaregiver}
                        className="w-full h-11 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-slate-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <SkipForward className="w-4 h-4 text-blue-400" />
                        <span>Skip for Now — Continue as Senior</span>
                      </button>
                      <p className="text-[11px] text-slate-400 text-center leading-snug">
                        No caregiver right now? You can add one anytime later by clicking{' '}
                        <strong className="text-slate-200">Sign up → Add Caregiver for Existing Senior</strong> with ID{' '}
                        <span className="font-mono font-bold text-blue-300">{createdSenior.seniorId}</span>.
                      </p>
                    </div>
                  </div>
                )}

                {/* STEP 3: MAPPED CONFIRMATION */}
                {signupStep === 'complete' && createdSenior && createdCaregiver && (
                  <div className="space-y-4 animate-in fade-in duration-200">
                    <div className="p-4 rounded-2xl bg-emerald-950/50 border border-emerald-600/60 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-widest text-emerald-300">
                          Senior & Caregiver Mapped
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-600/30 border border-emerald-400/50 font-mono font-black text-xs text-white">
                          {createdSenior.seniorId}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                          <span className="text-[10px] font-bold uppercase text-blue-300 block mb-0.5">
                            👴 Senior
                          </span>
                          <span className="font-black text-white block truncate">{createdSenior.name}</span>
                          <span className="text-[11px] text-slate-400 font-mono block truncate">
                            ID: {createdSenior.loginId}
                          </span>
                        </div>

                        <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                          <span className="text-[10px] font-bold uppercase text-emerald-300 block mb-0.5">
                            👩‍⚕️ Caregiver
                          </span>
                          <span className="font-black text-white block truncate">{createdCaregiver.name}</span>
                          <span className="text-[11px] text-slate-400 font-mono block truncate">
                            ID: {createdCaregiver.loginId}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => completeSignIn(createdSenior)}
                        className="w-full h-12 rounded-full bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-extrabold text-sm sm:text-base shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <span>Enter Senior Dashboard ({createdSenior.name.split(' ')[0]})</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => completeSignIn(createdCaregiver)}
                        className="w-full h-12 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-extrabold text-sm sm:text-base shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <span>Enter Caregiver Portal ({createdCaregiver.name.split(' ')[0]})</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* MODE 2: ADD A CAREGIVER FOR AN EXISTING SENIOR */}
            {signupMode === 'existing_senior_caregiver' && (
              <form onSubmit={handleAddCaregiverForExistingSeniorSubmit} className="space-y-3.5 animate-in fade-in">
                <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-800/60 text-[11px] text-emerald-200 leading-relaxed">
                  Enter an <strong className="text-white">existing Senior's unique Senior ID</strong> to create and map a new Caregiver account directly to that Senior.
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Existing Senior ID
                  </label>
                  <input
                    type="text"
                    required
                    value={existingSeniorIdInput}
                    onChange={e => setExistingSeniorIdInput(e.target.value.toUpperCase())}
                    placeholder="e.g. SH-4821 or SH-8842"
                    className="w-full h-11 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-mono font-bold tracking-wider placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />

                  {/* Live Senior ID Verification Pill */}
                  {liveMatchedSenior ? (
                    <div className="mt-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-500/60 text-emerald-200 text-xs font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        Senior Verified: <strong className="text-white">{liveMatchedSenior.name}</strong> ({liveMatchedSenior.seniorId})
                      </span>
                    </div>
                  ) : normalizedExistingLookup.length >= 4 ? (
                    <p className="text-[11px] text-amber-300 mt-1 font-medium">
                      No senior found yet with ID "{normalizedExistingLookup}". Check the Senior's top bar or Settings screen.
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-400 mt-1">
                      Find this ID in the Senior's top bar or Settings screen.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Caregiver Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={cgName}
                    onChange={e => setCgName(e.target.value)}
                    placeholder="e.g. Maya Patel"
                    className="w-full h-11 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Caregiver Login ID
                    </label>
                    <input
                      type="text"
                      required
                      value={cgLoginId}
                      onChange={e => setCgLoginId(e.target.value)}
                      placeholder="e.g. maya"
                      className="w-full h-11 px-3.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Caregiver Password
                    </label>
                    <input
                      type="password"
                      required
                      value={cgPassword}
                      onChange={e => setCgPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-11 px-3.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Caregiver Phone (Optional)
                  </label>
                  <input
                    type="tel"
                    value={cgPhone}
                    onChange={e => setCgPhone(e.target.value)}
                    placeholder="e.g. +1 (555) 234-5678"
                    className="w-full h-11 px-4 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm font-medium placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full h-12 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-extrabold text-sm sm:text-base shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-all mt-2 cursor-pointer"
                >
                  <Link2 className="w-5 h-5" />
                  <span>
                    {liveMatchedSenior
                      ? `Create & Map to ${liveMatchedSenior.name.split(' ')[0]}`
                      : 'Create & Map Caregiver'}
                  </span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* Footer Links */}
        <div className="mt-5 pt-4 border-t border-zinc-800 text-center space-y-2">
          {!isSignup && (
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
          )}
          <div className="text-xs text-slate-300 font-medium">
            {isSignup ? 'Already have an account?' : 'New here or adding a caregiver?'}{' '}
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                if (isSignup) {
                  setIsSignup(false);
                  resetSignupFlow('new_senior');
                } else {
                  resetSignupFlow('new_senior');
                  setIsSignup(true);
                }
              }}
              className="text-blue-400 hover:text-blue-300 underline font-bold cursor-pointer"
            >
              {isSignup ? 'Login here' : 'Sign up'}
            </button>
          </div>
        </div>

        {/* Demo Credentials Reference */}
        {!isSignup && (
          <div className="mt-4 p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800 text-[11px] text-slate-300 text-center">
            <span className="font-bold text-white">Demo Accounts (Senior ID: SH-8842):</span>
            <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[10px]">
              <span>
                👴 Senior: <strong className="text-white">robert</strong> / <strong className="text-white">1234</strong>
              </span>
              <span>
                👩‍⚕️ Caregiver: <strong className="text-white">sarah</strong> / <strong className="text-white">caregiver123</strong>
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
