import React, { createContext, useContext, useState, useEffect, useMemo, useRef, ReactNode } from 'react';
import {
  AC_MAX_TEMP,
  AC_MIN_TEMP,
  ActiveScreen,
  ACControl,
  CameraDevice,
  ContrastMode,
  EmergencyAlert,
  EmergencyContact,
  FallSensorState,
  LightItem,
  MedicationItem,
  MedicationHistoryRecord,
  ReminderItem,
  TextSize,
  UserProfile,
  UserRole,
} from '../types';
import { soundFx } from '../utils/audio';
import {
  parseElderlyVoiceCommand,
  VoiceActionPayload,
  VoiceActionResult,
} from '../utils/voiceParser';
import {
  dbService,
  StoredUserAccount,
  getDeviceLocalDateString,
  normalizeSeniorId,
  DEFAULT_SENIOR_ID,
} from '../db/database';
import { sortRemindersByTime, sortMedicationsByTime } from '../utils/timeSort';

export interface NotificationToastItem {
  id: string;
  type: 'sms' | 'push' | 'system' | 'fall';
  title: string;
  message: string;
  timestamp: string;
  recipient: string;
}

interface SmartHomeContextType {
  // User & Authentication
  currentUser: UserProfile;
  monitoredSenior: UserProfile | null;
  linkedCaregivers: UserProfile[];
  primaryCaregiverName: string;
  role: UserRole;
  isAuthenticated: boolean;
  loginWithCredentials: (loginId: string, passwordAttempt: string, targetPortal: UserRole) => { success: boolean; error?: string };
  registerNewAccount: (
    account: Omit<StoredUserAccount, 'id'>,
    options?: { autoLogin?: boolean }
  ) => { success: boolean; user?: UserProfile; error?: string };
  completeSignIn: (user: UserProfile) => void;
  logout: () => void;
  updateProfile: (updates: Partial<UserProfile>) => void;

  // Navigation
  activeScreen: ActiveScreen;
  setActiveScreen: (screen: ActiveScreen) => void;

  // Appliances
  lights: LightItem[];
  toggleLight: (id: string) => void;
  setLightBrightness: (id: string, brightness: number) => void;
  setAllLights: (turnOn: boolean) => void;
  ac: ACControl;
  updateAC: (updates: Partial<ACControl>) => void;
  adjustACTemp: (delta: number) => void;

  // Reminders
  reminders: ReminderItem[];
  toggleReminder: (id: string) => void;
  addReminder: (reminder: Omit<ReminderItem, 'id' | 'completed'>) => void;
  deleteReminder: (id: string) => void;
  editReminder: (id: string, updates: Partial<ReminderItem>) => void;
  lastDeletedReminder: { item: ReminderItem; index: number } | null;
  undoDeleteReminder: () => boolean;

  // Next-Day Schedule & Morning Rollover
  transitionToNextDay: (options?: { isSimulated?: boolean; targetDate?: string }) => {
    discardedRemindersCount: number;
    carriedOverRemindersCount: number;
    resetMedicationsCount: number;
  };
  currentDayOffset: number;

  // Medications
  medications: MedicationItem[];
  medicationHistory: MedicationHistoryRecord[];
  markMedicationTaken: (id: string) => void;
  unmarkMedicationTaken: (id: string) => void;
  addMedication: (medication: Omit<MedicationItem, 'id' | 'takenToday'>) => void;
  deleteMedication: (id: string) => void;
  editMedication: (id: string, updates: Partial<MedicationItem>) => void;
  lastDeletedMedication: { item: MedicationItem; index: number } | null;
  undoDeleteMedication: () => boolean;

  // Emergency & SOS
  emergencyContacts: EmergencyContact[];
  addEmergencyContact: (contact: Omit<EmergencyContact, 'id'>) => void;
  deleteEmergencyContact: (id: string) => void;
  lastDeletedContact: { item: EmergencyContact; index: number } | null;
  undoDeleteContact: () => boolean;
  activeEmergencyAlert: EmergencyAlert | null;
  triggerEmergencyAlert: (type?: 'sos_button' | 'fall_detected' | 'voice_emergency') => void;
  cancelEmergencyCountdown: () => void;
  resolveEmergencyAlert: () => void;

  // Wearable Fall Detection Sensor
  fallSensor: FallSensorState;
  triggerSimulatedFall: () => void;
  updateFallSensor: (updates: Partial<FallSensorState>) => void;

  // Voice Assistant
  isVoiceModalOpen: boolean;
  setIsVoiceModalOpen: (open: boolean) => void;
  handleVoiceCommand: (transcript: string) => VoiceActionResult;

  // Settings
  contrastMode: ContrastMode;
  setContrastMode: (mode: ContrastMode) => void;
  fontSize: TextSize;
  setFontSize: (size: TextSize) => void;
  voiceSpeed: number;
  setVoiceSpeed: (speed: number) => void;

  // Cameras & Location
  cameras: CameraDevice[];
  liveAddress: string;

  // Notifications Log (for Caregiver)
  notificationsLog: NotificationToastItem[];
  dismissNotification: (id: string) => void;
}

const defaultSeniorProfile: UserProfile = {
  id: 'usr_robert_senior',
  name: 'Robert Chen',
  role: 'elderly',
  seniorId: DEFAULT_SENIOR_ID,
  avatar: '👴',
  phone: '+1 (555) 234-5678',
  address: '142 Evergreen Terrace, Springfield, OR',
  roomLocation: 'Living Room',
  preferredFontSize: 'large',
  contrastMode: 'standard',
  voiceSpeed: 0.9,
  voiceEnabled: true,
};

const SmartHomeContext = createContext<SmartHomeContextType | undefined>(undefined);

export const SmartHomeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Initialize Database Service
  dbService.init();

  // Check persisted session — new users with no saved session open on the Login screen
  const savedSession = dbService.getCurrentSession();
  const initialSession = savedSession || defaultSeniorProfile;
  const initialSeniorId = normalizeSeniorId(initialSession.seniorId) || DEFAULT_SENIOR_ID;

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(Boolean(savedSession));
  const [currentUser, setCurrentUser] = useState<UserProfile>(initialSession);
  const [userVersion, setUserVersion] = useState<number>(0);
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>(
    initialSession.role === 'caregiver' ? 'caregiver_overview' : 'dashboard'
  );

  const role: UserRole = currentUser.role;
  const activeSeniorId = normalizeSeniorId(currentUser.seniorId) || DEFAULT_SENIOR_ID;
  const activeSeniorIdRef = useRef<string>(activeSeniorId);
  activeSeniorIdRef.current = activeSeniorId;

  // Dynamically resolve the assigned Senior and linked Caregivers from DB
  const monitoredSenior = useMemo<UserProfile | null>(() => {
    if (currentUser.role === 'elderly') return currentUser;
    return dbService.getSeniorBySeniorId(activeSeniorId);
  }, [currentUser, activeSeniorId, userVersion]);

  const linkedCaregivers = useMemo<UserProfile[]>(() => {
    return dbService.getCaregiversBySeniorId(activeSeniorId);
  }, [activeSeniorId, userVersion]);

  // Accessibility Settings
  const [contrastMode, setContrastMode] = useState<ContrastMode>(currentUser.contrastMode || 'standard');
  const [fontSize, setFontSize] = useState<TextSize>(currentUser.preferredFontSize || 'large');
  const [voiceSpeed, setVoiceSpeed] = useState<number>(currentUser.voiceSpeed || 0.9);

  // Partitioned Home State from DB (strictly scoped to activeSeniorId)
  const [lights, setLights] = useState<LightItem[]>(() => dbService.getLights(initialSeniorId));
  const [ac, setAC] = useState<ACControl>(() => dbService.getAC(initialSeniorId));
  const [reminders, setReminders] = useState<ReminderItem[]>(() =>
    sortRemindersByTime(dbService.getReminders(initialSeniorId))
  );
  const [medications, setMedications] = useState<MedicationItem[]>(() =>
    sortMedicationsByTime(dbService.getMedications(initialSeniorId))
  );
  const [medicationHistory, setMedicationHistory] = useState<MedicationHistoryRecord[]>(() =>
    dbService.getMedicationHistory(initialSeniorId)
  );
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>(() =>
    dbService.getContacts(initialSeniorId)
  );
  const [fallSensor, setFallSensor] = useState<FallSensorState>(() => dbService.getSensor(initialSeniorId));
  const [notificationsLog, setNotificationsLog] = useState<NotificationToastItem[]>(() =>
    dbService.getLogs(initialSeniorId)
  );

  // Active Emergency Alert State
  const [activeEmergencyAlert, setActiveEmergencyAlert] = useState<EmergencyAlert | null>(null);

  // Undo States for Accidental Removals
  const [lastDeletedMedication, setLastDeletedMedication] = useState<{ item: MedicationItem; index: number } | null>(null);
  const [lastDeletedReminder, setLastDeletedReminder] = useState<{ item: ReminderItem; index: number } | null>(null);
  const [lastDeletedContact, setLastDeletedContact] = useState<{ item: EmergencyContact; index: number } | null>(null);

  // Reload all partitioned state whenever switching to another Senior / Caregiver account
  const loadHomeStateForSenior = (seniorId: string) => {
    const sid = normalizeSeniorId(seniorId) || DEFAULT_SENIOR_ID;
    activeSeniorIdRef.current = sid;
    setLights(dbService.getLights(sid));
    setAC(dbService.getAC(sid));
    setReminders(sortRemindersByTime(dbService.getReminders(sid)));
    setMedications(sortMedicationsByTime(dbService.getMedications(sid)));
    setMedicationHistory(dbService.getMedicationHistory(sid));
    setEmergencyContacts(dbService.getContacts(sid));
    setFallSensor(dbService.getSensor(sid));
    setNotificationsLog(dbService.getLogs(sid));
    setActiveEmergencyAlert(null);
    setLastDeletedMedication(null);
    setLastDeletedReminder(null);
    setLastDeletedContact(null);
    setCurrentDayOffset(0);
    setUserVersion(v => v + 1);
  };

  // Resolve primary caregiver name dynamically for notifications & UI
  const primaryCaregiverName = useMemo(() => {
    if (linkedCaregivers.length > 0) return linkedCaregivers[0].name;
    const primaryContact = emergencyContacts.find(c => c.isPrimary);
    if (primaryContact) return primaryContact.name;
    return 'Assigned Caregiver';
  }, [linkedCaregivers, emergencyContacts]);

  const monitoredSeniorFirstName = (monitoredSenior?.name || currentUser.name).split(' ')[0] || 'Resident';

  // Cameras State (dynamically reflects monitored senior's first name)
  const cameras = useMemo<CameraDevice[]>(
    () => [
      {
        id: 'cam_door',
        name: 'Front Doorbell Camera',
        location: 'Front Porch',
        isOnline: true,
        motionDetected: false,
        lastMotionTime: '12 mins ago',
        snapshotUrl: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=600&q=80',
      },
      {
        id: 'cam_living',
        name: 'Living Room Safety Cam',
        location: 'Living Room',
        isOnline: true,
        motionDetected: true,
        lastMotionTime: `Just now (${monitoredSeniorFirstName} active)`,
        snapshotUrl: 'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&w=600&q=80',
      },
      {
        id: 'cam_kitchen',
        name: 'Kitchen & Stove Cam',
        location: 'Kitchen',
        isOnline: true,
        motionDetected: false,
        lastMotionTime: '45 mins ago',
        snapshotUrl: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=600&q=80',
      },
    ],
    [monitoredSeniorFirstName]
  );

  const liveAddress =
    (role === 'caregiver' ? monitoredSenior?.address : currentUser.address) ||
    currentUser.address ||
    'Home Address Not Set';

  // Voice Assistant Modal
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState<boolean>(false);

  // Synchronize dynamic typography scaling across all devices without distorting layout geometry
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-font-size', fontSize);
    }
  }, [fontSize]);

  // Synchronize contrast mode to root document for consistent overscroll & modal theming
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-contrast', contrastMode);
    }
  }, [contrastMode]);

  const handleSetContrastMode = (mode: ContrastMode) => {
    setContrastMode(mode);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-contrast', mode);
    }
    updateProfile({ contrastMode: mode });
  };

  const handleSetFontSize = (size: TextSize) => {
    setFontSize(size);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-font-size', size);
    }
    updateProfile({ preferredFontSize: size });
  };

  const handleSetVoiceSpeed = (speed: number) => {
    setVoiceSpeed(speed);
    updateProfile({ voiceSpeed: speed });
  };

  // Authentication with separate logins & strict Senior ID partitioning
  const loginWithCredentials = (
    loginId: string,
    passwordAttempt: string,
    targetPortal: UserRole
  ): { success: boolean; error?: string } => {
    const result = dbService.authenticate(loginId, passwordAttempt, targetPortal);
    if (!result.success || !result.user) {
      return { success: false, error: result.error || 'Authentication failed.' };
    }

    soundFx.playSuccessChime();
    setCurrentUser(result.user);
    setContrastMode(result.user.contrastMode);
    setFontSize(result.user.preferredFontSize);
    setVoiceSpeed(result.user.voiceSpeed);
    loadHomeStateForSenior(result.user.seniorId);
    setIsAuthenticated(true);

    if (result.user.role === 'caregiver') {
      setActiveScreen('caregiver_overview');
    } else {
      setActiveScreen('dashboard');
    }

    return { success: true };
  };

  const completeSignIn = (user: UserProfile) => {
    soundFx.playSuccessChime();
    dbService.setSession(user);
    setCurrentUser(user);
    setContrastMode(user.contrastMode);
    setFontSize(user.preferredFontSize);
    setVoiceSpeed(user.voiceSpeed);
    loadHomeStateForSenior(user.seniorId);
    setUserVersion(v => v + 1);
    setIsAuthenticated(true);

    if (user.role === 'caregiver') {
      setActiveScreen('caregiver_overview');
    } else {
      setActiveScreen('dashboard');
    }
  };

  const registerNewAccount = (
    account: Omit<StoredUserAccount, 'id'>,
    options?: { autoLogin?: boolean }
  ): { success: boolean; user?: UserProfile; error?: string } => {
    const autoLogin = options?.autoLogin !== false;
    const result = dbService.registerUser(account, { setSession: autoLogin });
    if (!result.success || !result.user) {
      return { success: false, error: result.error || 'Registration failed.' };
    }

    setUserVersion(v => v + 1);

    if (autoLogin) {
      completeSignIn(result.user);
    } else {
      soundFx.playSuccessChime();
    }

    return { success: true, user: result.user };
  };

  const logout = () => {
    soundFx.playClick();
    dbService.clearSession();
    setActiveEmergencyAlert(null);
    setIsAuthenticated(false);
  };

  const updateProfile = (updates: Partial<UserProfile>) => {
    setCurrentUser(prev => {
      const next = { ...prev, ...updates };
      dbService.updateUserProfile(next.id, next);
      return next;
    });
    setUserVersion(v => v + 1);
  };

  // Light Handlers & Partitioned DB Sync
  const toggleLight = (id: string) => {
    soundFx.playClick();
    const sid = activeSeniorIdRef.current;
    setLights(prev => {
      const updated = prev.map(l => (l.id === id ? { ...l, isOn: !l.isOn } : l));
      dbService.saveLights(sid, updated);
      return updated;
    });
  };

  const setLightBrightness = (id: string, brightness: number) => {
    const sid = activeSeniorIdRef.current;
    setLights(prev => {
      const updated = prev.map(l =>
        l.id === id ? { ...l, brightness, isOn: brightness > 0 ? true : l.isOn } : l
      );
      dbService.saveLights(sid, updated);
      return updated;
    });
  };

  const setAllLights = (turnOn: boolean) => {
    soundFx.playClick();
    const sid = activeSeniorIdRef.current;
    setLights(prev => {
      const updated = prev.map(l => ({ ...l, isOn: turnOn }));
      dbService.saveLights(sid, updated);
      return updated;
    });
    soundFx.speak(turnOn ? 'All lights have been turned on.' : 'All lights have been turned off.');
  };

  // AC Handlers & Partitioned DB Sync (strictly clamped to 60°F - 90°F)
  const updateAC = (updates: Partial<ACControl>) => {
    soundFx.playClick();
    const sid = activeSeniorIdRef.current;
    setAC(prev => {
      const sanitizedUpdates: Partial<ACControl> = { ...updates };
      if (typeof sanitizedUpdates.targetTemp === 'number') {
        sanitizedUpdates.targetTemp = Math.min(
          Math.max(Math.round(sanitizedUpdates.targetTemp), AC_MIN_TEMP),
          AC_MAX_TEMP
        );
      }
      const updated = { ...prev, ...sanitizedUpdates };
      dbService.saveAC(sid, updated);
      return updated;
    });
  };

  const adjustACTemp = (delta: number) => {
    soundFx.playClick();
    const sid = activeSeniorIdRef.current;
    setAC(prev => {
      const nextTemp = Math.min(Math.max(prev.targetTemp + delta, AC_MIN_TEMP), AC_MAX_TEMP);
      const updated = { ...prev, targetTemp: nextTemp, power: true };
      dbService.saveAC(sid, updated);
      return updated;
    });
  };

  // Reminders Handlers & Partitioned DB Sync
  const toggleReminder = (id: string) => {
    soundFx.playSuccessChime();
    const sid = activeSeniorIdRef.current;
    const todayDate = getDeviceLocalDateString();
    setReminders(prev => {
      const updated = prev.map(r => {
        if (r.id === id) {
          const nextCompleted = !r.completed;
          return {
            ...r,
            completed: nextCompleted,
            completedDate: nextCompleted ? todayDate : undefined,
          };
        }
        return r;
      });
      dbService.saveReminders(sid, updated);
      return updated;
    });
  };

  const [currentDayOffset, setCurrentDayOffset] = useState<number>(0);

  const addReminder = (newRem: Omit<ReminderItem, 'id' | 'completed'>) => {
    soundFx.playSuccessChime();
    const sid = activeSeniorIdRef.current;
    const item: ReminderItem = {
      ...newRem,
      scheduleType: newRem.scheduleType || (newRem.dateLabel === 'Daily' ? 'daily' : 'today'),
      id: `rem_${Date.now()}`,
      completed: false,
    };
    setReminders(prev => {
      const updated = sortRemindersByTime([...prev, item]);
      dbService.saveReminders(sid, updated);
      return updated;
    });
    soundFx.speak(`Reminder added: ${newRem.title}`);
  };

  const deleteReminder = (id: string) => {
    soundFx.playClick();
    const sid = activeSeniorIdRef.current;
    const index = reminders.findIndex(r => r.id === id);
    if (index !== -1) {
      setLastDeletedReminder({ item: reminders[index], index });
    }
    setReminders(prev => {
      const updated = prev.filter(r => r.id !== id);
      dbService.saveReminders(sid, updated);
      return updated;
    });
  };

  const undoDeleteReminder = (): boolean => {
    if (!lastDeletedReminder) return false;
    soundFx.playSuccessChime();
    const sid = activeSeniorIdRef.current;
    const restored = lastDeletedReminder.item;
    setReminders(prev => {
      const updated = sortRemindersByTime([...prev, restored]);
      dbService.saveReminders(sid, updated);
      return updated;
    });
    soundFx.speak(`Restored reminder: ${restored.title}`);
    setLastDeletedReminder(null);
    return true;
  };

  const editReminder = (id: string, updates: Partial<ReminderItem>) => {
    const sid = activeSeniorIdRef.current;
    setReminders(prev => {
      const updated = sortRemindersByTime(prev.map(r => (r.id === id ? { ...r, ...updates } : r)));
      dbService.saveReminders(sid, updated);
      return updated;
    });
  };

  // Next-Day Morning Transition & Rollover (strictly scoped to activeSeniorId)
  const transitionToNextDay = (options?: { isSimulated?: boolean; targetDate?: string }): {
    discardedRemindersCount: number;
    carriedOverRemindersCount: number;
    resetMedicationsCount: number;
  } => {
    const sid = activeSeniorIdRef.current;
    const isSimulated = options?.isSimulated ?? false;
    if (isSimulated) {
      soundFx.playSuccessChime();
      setCurrentDayOffset(prev => prev + 1);
    }

    const dateStr =
      options?.targetDate ||
      (isSimulated
        ? getDeviceLocalDateString(new Date(Date.now() + (currentDayOffset + 1) * 86400000))
        : getDeviceLocalDateString());

    const result = dbService.rolloverToNextDay(sid, dateStr);

    setReminders(sortRemindersByTime(result.updatedReminders));
    setMedications(sortMedicationsByTime(result.updatedMedications));
    setMedicationHistory(result.updatedHistory);

    const discardedCount = result.discardedReminders.length;
    const carriedOverCount = result.carriedOverReminders.length;
    const resetMedsCount = result.resetMedications.length;

    const notif: NotificationToastItem = {
      id: `notif_rollover_${Date.now()}`,
      type: 'system',
      title: isSimulated ? '☀️ Daily Morning Schedule Reset' : '☀️ Daily Morning Schedule Refreshed',
      message: `Automatic Morning Rollover (${dateStr}): All ${result.updatedMedications.length} medications reverted to not taken for the new day. ${
        discardedCount > 0 ? `Cleared ${discardedCount} completed single-day reminder(s). ` : ''
      }${carriedOverCount > 0 ? `${carriedOverCount} uncompleted reminder(s) stay pending. ` : ''}Daily routines refreshed.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      recipient: `${primaryCaregiverName} (Caregiver)`,
    };
    setNotificationsLog(prev => {
      const updated = [notif, ...prev];
      dbService.saveLogs(sid, updated);
      return updated;
    });

    if (isSimulated) {
      soundFx.speak(
        `Good morning! Daily schedule rolled over. All medications have reverted to not taken. ${
          discardedCount > 0 ? `${discardedCount} completed single-day reminder discarded.` : ''
        } ${carriedOverCount > 0 ? `${carriedOverCount} uncompleted reminder remains pending.` : ''}`
      );
    }

    return {
      discardedRemindersCount: discardedCount,
      carriedOverRemindersCount: carriedOverCount,
      resetMedicationsCount: resetMedsCount,
    };
  };

  // Automated calendar date monitor for active senior's partition
  useEffect(() => {
    const checkDeviceCalendarDate = () => {
      const sid = activeSeniorIdRef.current;
      const currentPhoneDate = getDeviceLocalDateString();
      const lastRecorded = dbService.getLastActiveDate(sid);
      if (lastRecorded && lastRecorded !== currentPhoneDate) {
        transitionToNextDay({ isSimulated: false, targetDate: currentPhoneDate });
      }
    };

    checkDeviceCalendarDate();
    const interval = setInterval(checkDeviceCalendarDate, 5000);
    const handleResume = () => checkDeviceCalendarDate();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkDeviceCalendarDate();
    };

    window.addEventListener('focus', handleResume);
    window.addEventListener('pageshow', handleResume);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('pageshow', handleResume);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [activeSeniorId]);

  // Medication Handlers & Partitioned DB Sync
  const markMedicationTaken = (id: string) => {
    soundFx.playSuccessChime();
    const sid = activeSeniorIdRef.current;
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const todayDate = getDeviceLocalDateString();
    let medName = '';
    let medDosage = '';
    let medTiming = '';

    setMedications(prev => {
      const updated = prev.map(m => {
        if (m.id === id) {
          medName = m.name;
          medDosage = m.dosage;
          medTiming = m.timing;
          return {
            ...m,
            takenToday: true,
            takenAt: nowTime,
            lastTakenDate: todayDate,
            pillsRemaining: Math.max(0, m.pillsRemaining - 1),
          };
        }
        return m;
      });
      dbService.saveMedications(sid, updated);
      return updated;
    });

    const historyItem: MedicationHistoryRecord = {
      id: `hist_${Date.now()}`,
      medicationId: id,
      medicationName: medName || 'Medication',
      dosage: medDosage || 'Prescribed dose',
      scheduledTime: medTiming || 'Today',
      takenTimestamp: `Today at ${nowTime}`,
      date: 'Today',
      status: 'on_time',
      takenBy: `${currentUser.name} (${currentUser.role === 'elderly' ? 'Senior Confirmed' : 'Caregiver Verified'})`,
      caregiverNotified: true,
      notes: 'Logged automatically in Smart Home Manager',
    };
    dbService.addMedicationHistory(sid, historyItem);
    setMedicationHistory(prev => [historyItem, ...prev]);

    const notif: NotificationToastItem = {
      id: `notif_${Date.now()}`,
      type: 'push',
      title: 'Medication Adherence Confirmed',
      message: `${currentUser.name} marked ${medName || 'scheduled medication'} as taken at ${nowTime}.`,
      timestamp: 'Just now',
      recipient: `${primaryCaregiverName} (Caregiver)`,
    };
    setNotificationsLog(prev => {
      const updated = [notif, ...prev];
      dbService.saveLogs(sid, updated);
      return updated;
    });
    soundFx.speak(`Good job ${currentUser.name.split(' ')[0]}! ${medName} marked as taken.`);
  };

  const unmarkMedicationTaken = (id: string) => {
    soundFx.playClick();
    const sid = activeSeniorIdRef.current;
    let medName = '';

    setMedications(prev => {
      const updated = prev.map(m => {
        if (m.id === id) {
          medName = m.name;
          return {
            ...m,
            takenToday: false,
            takenAt: undefined,
            pillsRemaining: m.pillsRemaining + 1,
          };
        }
        return m;
      });
      dbService.saveMedications(sid, updated);
      return updated;
    });

    setMedicationHistory(prev => {
      const updated = prev.filter(h => !(h.medicationId === id && (h.date === 'Today' || h.takenTimestamp.includes('Today'))));
      dbService.saveMedicationHistory(sid, updated);
      return updated;
    });

    const notif: NotificationToastItem = {
      id: `notif_${Date.now()}`,
      type: 'system',
      title: 'Medication Status Corrected',
      message: `${currentUser.name} unmarked ${medName || 'medication'} as taken (reverted to pending).`,
      timestamp: 'Just now',
      recipient: `${primaryCaregiverName} (Caregiver)`,
    };
    setNotificationsLog(prev => {
      const updated = [notif, ...prev];
      dbService.saveLogs(sid, updated);
      return updated;
    });

    soundFx.speak(`${medName || 'Medication'} unmarked as taken.`);
  };

  const addMedication = (newMed: Omit<MedicationItem, 'id' | 'takenToday'>) => {
    soundFx.playSuccessChime();
    const sid = activeSeniorIdRef.current;
    const item: MedicationItem = {
      ...newMed,
      id: `med_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      takenToday: false,
    };
    setMedications(prev => {
      const updated = sortMedicationsByTime([...prev, item]);
      dbService.saveMedications(sid, updated);
      return updated;
    });
    soundFx.speak(`Added medication ${newMed.name}`);
  };

  const deleteMedication = (id: string) => {
    soundFx.playClick();
    const sid = activeSeniorIdRef.current;
    const index = medications.findIndex(m => m.id === id);
    if (index !== -1) {
      setLastDeletedMedication({ item: medications[index], index });
    }
    setMedications(prev => {
      const updated = prev.filter(m => m.id !== id);
      dbService.saveMedications(sid, updated);
      return updated;
    });
  };

  const editMedication = (id: string, updates: Partial<MedicationItem>) => {
    soundFx.playSuccessChime();
    const sid = activeSeniorIdRef.current;
    setMedications(prev => {
      const updated = sortMedicationsByTime(
        prev.map(m => (m.id === id ? { ...m, ...updates } : m))
      );
      dbService.saveMedications(sid, updated);
      return updated;
    });
    const medName = updates.name ? updates.name : 'Medication';
    soundFx.speak(`Updated schedule and details for ${medName}.`);
  };

  const undoDeleteMedication = (): boolean => {
    if (!lastDeletedMedication) return false;
    soundFx.playSuccessChime();
    const sid = activeSeniorIdRef.current;
    const restored = lastDeletedMedication.item;
    setMedications(prev => {
      const updated = sortMedicationsByTime([...prev, restored]);
      dbService.saveMedications(sid, updated);
      return updated;
    });
    soundFx.speak(`Restored medication: ${restored.name}`);
    setLastDeletedMedication(null);
    return true;
  };

  // Emergency Handlers
  const triggerEmergencyAlert = (type: 'sos_button' | 'fall_detected' | 'voice_emergency' = 'sos_button') => {
    soundFx.playSosSiren();
    const alert: EmergencyAlert = {
      id: `alert_${Date.now()}`,
      type,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      address: liveAddress,
      coordinates: { lat: 37.7749, lng: -122.4194 },
      room: monitoredSenior?.roomLocation || currentUser.roomLocation || 'Living Room',
      status: 'countdown',
      countdownRemaining: type === 'fall_detected' ? 15 : 5,
      smsSent: false,
      pushSent: false,
      notifiedContacts: emergencyContacts.map(c => c.name),
    };
    setActiveEmergencyAlert(alert);
  };

  const cancelEmergencyCountdown = () => {
    soundFx.playClick();
    soundFx.stopSpeech();
    const sid = activeSeniorIdRef.current;
    setActiveEmergencyAlert(null);
    setFallSensor(prev => {
      const updated: FallSensorState = { ...prev, isFallDetected: false, wearerMotionState: 'resting' };
      dbService.saveSensor(sid, updated);
      return updated;
    });
    soundFx.speak('Emergency alert cancelled. You are safe.');
  };

  const resolveEmergencyAlert = () => {
    soundFx.playClick();
    const sid = activeSeniorIdRef.current;
    setActiveEmergencyAlert(null);
    setFallSensor(prev => {
      const updated: FallSensorState = { ...prev, isFallDetected: false, wearerMotionState: 'resting' };
      dbService.saveSensor(sid, updated);
      return updated;
    });
  };

  const triggerSimulatedFall = () => {
    soundFx.playWarningBeep();
    const sid = activeSeniorIdRef.current;
    setFallSensor(prev => {
      const updated: FallSensorState = {
        ...prev,
        isFallDetected: true,
        wearerMotionState: 'abrupt_impact',
      };
      dbService.saveSensor(sid, updated);
      return updated;
    });
    triggerEmergencyAlert('fall_detected');
  };

  const updateFallSensor = (updates: Partial<FallSensorState>) => {
    const sid = activeSeniorIdRef.current;
    setFallSensor(prev => {
      const updated = { ...prev, ...updates };
      dbService.saveSensor(sid, updated);
      return updated;
    });
  };

  // Add & Delete Emergency Contacts
  const addEmergencyContact = (contact: Omit<EmergencyContact, 'id'>) => {
    soundFx.playSuccessChime();
    const sid = activeSeniorIdRef.current;
    const newContact: EmergencyContact = {
      ...contact,
      id: `cnt_${Date.now()}`,
    };
    setEmergencyContacts(prev => {
      const updated = [...prev, newContact];
      dbService.saveContacts(sid, updated);
      return updated;
    });
  };

  const deleteEmergencyContact = (id: string) => {
    soundFx.playClick();
    const sid = activeSeniorIdRef.current;
    const index = emergencyContacts.findIndex(c => c.id === id);
    if (index !== -1) {
      setLastDeletedContact({ item: emergencyContacts[index], index });
    }
    setEmergencyContacts(prev => {
      const updated = prev.filter(c => c.id !== id);
      dbService.saveContacts(sid, updated);
      return updated;
    });
  };

  const undoDeleteContact = (): boolean => {
    if (!lastDeletedContact) return false;
    soundFx.playSuccessChime();
    const sid = activeSeniorIdRef.current;
    const restored = lastDeletedContact.item;
    setEmergencyContacts(prev => {
      const updated = [...prev];
      const targetIndex = Math.min(lastDeletedContact.index, updated.length);
      updated.splice(targetIndex, 0, restored);
      dbService.saveContacts(sid, updated);
      return updated;
    });
    soundFx.speak(`Restored contact: ${restored.name}`);
    setLastDeletedContact(null);
    return true;
  };

  const dismissNotification = (id: string) => {
    const sid = activeSeniorIdRef.current;
    setNotificationsLog(prev => {
      const updated = prev.filter(n => n.id !== id);
      dbService.saveLogs(sid, updated);
      return updated;
    });
  };

  // Emergency Alert Countdown Timer & Caregiver Dispatch Logic
  useEffect(() => {
    if (!activeEmergencyAlert || activeEmergencyAlert.status !== 'countdown') return;

    if (activeEmergencyAlert.countdownRemaining > 0) {
      soundFx.playWarningBeep();
      const timer = setTimeout(() => {
        setActiveEmergencyAlert(prev => {
          if (!prev) return null;
          return {
            ...prev,
            countdownRemaining: prev.countdownRemaining - 1,
          };
        });
      }, 1000);
      return () => clearTimeout(timer);
    } else {
      soundFx.playSosSiren();
      const sid = activeSeniorIdRef.current;
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const isFall = activeEmergencyAlert.type === 'fall_detected';
      const seniorFullName = monitoredSenior?.name || currentUser.name;
      const alertTitle = isFall ? '🚨 WEARABLE FALL DETECTED!' : '🚨 SOS EMERGENCY TRIGGERED!';
      const alertMsg = isFall
        ? `EMERGENCY: SafePendant Pro detected a severe fall for ${seniorFullName} at ${activeEmergencyAlert.address} (${activeEmergencyAlert.room}). Coordinates: 37.7749° N, 122.4194° W. Primary caregiver ${primaryCaregiverName} notified.`
        : `EMERGENCY: ${seniorFullName} pressed SOS at ${activeEmergencyAlert.address}. Immediate assistance requested.`;

      const primaryContact = emergencyContacts.find(c => c.isPrimary) || emergencyContacts[0];
      const smsToast: NotificationToastItem = {
        id: `sms_${Date.now()}`,
        type: 'sms',
        title: `SMS SENT to ${primaryCaregiverName} (${primaryContact?.phone || '911'})`,
        message: alertMsg,
        timestamp: now,
        recipient: `${primaryCaregiverName} (Caregiver)`,
      };

      const pushToast: NotificationToastItem = {
        id: `push_${Date.now()}`,
        type: 'fall',
        title: alertTitle,
        message: alertMsg,
        timestamp: now,
        recipient: 'All Caregiver Devices',
      };

      setNotificationsLog(prev => {
        const updated = [pushToast, smsToast, ...prev];
        dbService.saveLogs(sid, updated);
        return updated;
      });

      setActiveEmergencyAlert(prev => {
        if (!prev) return null;
        return {
          ...prev,
          status: 'dispatched',
          smsSent: true,
          pushSent: true,
        };
      });

      soundFx.speak(
        isFall
          ? 'Fall confirmed. We have sent an emergency SMS and location alert to your caregiver and emergency services. Help is arriving.'
          : 'Emergency confirmed. Your caregiver and emergency contacts have been notified with your exact location.'
      );
    }
  }, [activeEmergencyAlert?.countdownRemaining, activeEmergencyAlert?.status]);

  // Voice Command Processing
  const handleVoiceCommand = (transcript: string): VoiceActionResult => {
    soundFx.playClick();
    const sid = activeSeniorIdRef.current;
    const result = parseElderlyVoiceCommand(transcript, {
      lights,
      ac,
      medications,
      reminders,
      currentUser: monitoredSenior || currentUser,
      role,
    });

    const applyPayload = (payload: VoiceActionPayload) => {
      if (payload.allLightsAction) {
        if (typeof payload.allLightsAction.brightness === 'number') {
          const bVal = Math.max(10, Math.min(100, Math.round(payload.allLightsAction.brightness)));
          setLights(prev => {
            const updated = prev.map(l => ({ ...l, isOn: true, brightness: bVal }));
            dbService.saveLights(sid, updated);
            return updated;
          });
        } else {
          setAllLights(payload.allLightsAction.turnOn);
        }
      }

      if (payload.lightAction) {
        const found = lights.find(l => l.roomKey === payload.lightAction?.roomKey);
        if (found) {
          setLights(prev => {
            const updated = prev.map(l =>
              l.roomKey === payload.lightAction?.roomKey
                ? {
                    ...l,
                    isOn: payload.lightAction!.turnOn,
                    ...(payload.lightAction!.brightness !== undefined
                      ? { brightness: Math.max(10, Math.min(100, Math.round(payload.lightAction!.brightness))) }
                      : {}),
                  }
                : l
            );
            dbService.saveLights(sid, updated);
            return updated;
          });
        }
      }

      if (payload.acAction) {
        setAC(prev => {
          const updated = {
            ...prev,
            ...(payload.acAction?.targetTemp !== undefined
              ? {
                  targetTemp: Math.min(
                    Math.max(Math.round(payload.acAction.targetTemp), AC_MIN_TEMP),
                    AC_MAX_TEMP
                  ),
                }
              : {}),
            ...(payload.acAction?.power !== undefined ? { power: payload.acAction.power } : {}),
            ...(payload.acAction?.fan !== undefined ? { fan: payload.acAction.fan } : {}),
            ...(payload.acAction?.mode !== undefined ? { mode: payload.acAction.mode } : {}),
          };
          dbService.saveAC(sid, updated);
          return updated;
        });
      }

      if (payload.reminderAction) {
        const schedType = payload.reminderAction.scheduleType || 'today';
        addReminder({
          title: payload.reminderAction.title,
          time: payload.reminderAction.time,
          scheduleType: schedType,
          dateLabel: schedType === 'daily' ? 'Daily' : 'Today',
          category: 'general',
          priority: 'normal',
        });
      }

      if (payload.completeReminderAction) {
        const target = reminders.find(r => r.id === payload.completeReminderAction?.reminderId);
        if (target && !target.completed) {
          toggleReminder(target.id);
        }
      }

      if (payload.editReminderAction) {
        editReminder(payload.editReminderAction.reminderId, payload.editReminderAction.updates);
      }

      if (payload.deleteReminderAction) {
        deleteReminder(payload.deleteReminderAction.reminderId);
      }

      if (payload.addMedicationAction) {
        addMedication({
          name: payload.addMedicationAction.name,
          dosage: payload.addMedicationAction.dosage || 'Prescribed dose',
          timing: payload.addMedicationAction.timing || '08:00 AM (Morning)',
          frequency: payload.addMedicationAction.frequency || 'Daily',
          instructions: payload.addMedicationAction.instructions || 'Take with water',
          pillColor: 'purple',
          pillsRemaining: 30,
        });
      }

      if (payload.deleteMedicationAction) {
        deleteMedication(payload.deleteMedicationAction.medicationId);
      }

      if (payload.medicationAction) {
        const ids =
          payload.medicationAction.medicationIds && payload.medicationAction.medicationIds.length > 0
            ? payload.medicationAction.medicationIds
            : payload.medicationAction.medicationId
            ? [payload.medicationAction.medicationId]
            : [];
        for (const medId of ids) {
          if (payload.medicationAction.markTaken === false) {
            unmarkMedicationTaken(medId);
          } else {
            markMedicationTaken(medId);
          }
        }
      }

      if (payload.accessibilityAction) {
        if (payload.accessibilityAction.fontSize) {
          handleSetFontSize(payload.accessibilityAction.fontSize);
        }
        if (payload.accessibilityAction.contrastMode) {
          handleSetContrastMode(payload.accessibilityAction.contrastMode);
        }
        if (typeof payload.accessibilityAction.voiceSpeed === 'number') {
          handleSetVoiceSpeed(payload.accessibilityAction.voiceSpeed);
        }
      }

      if (payload.emergencyTrigger) {
        triggerEmergencyAlert('voice_emergency');
      }

      if (payload.advanceDay) {
        transitionToNextDay({ isSimulated: true });
      }

      if (payload.openScreen) {
        setActiveScreen(payload.openScreen as ActiveScreen);
      }

      if (Array.isArray(payload.extraPayloads)) {
        for (const extra of payload.extraPayloads) {
          applyPayload(extra);
        }
      }
    };

    if (result.actionPayload) {
      applyPayload(result.actionPayload);
    }

    soundFx.speak(result.responseText, voiceSpeed);
    return result;
  };

  return (
    <SmartHomeContext.Provider
      value={{
        currentUser,
        monitoredSenior,
        linkedCaregivers,
        primaryCaregiverName,
        role,
        isAuthenticated,
        loginWithCredentials,
        registerNewAccount,
        completeSignIn,
        logout,
        updateProfile,
        activeScreen,
        setActiveScreen,
        lights,
        toggleLight,
        setLightBrightness,
        setAllLights,
        ac,
        updateAC,
        adjustACTemp,
        reminders,
        toggleReminder,
        addReminder,
        deleteReminder,
        editReminder,
        lastDeletedReminder,
        undoDeleteReminder,
        transitionToNextDay,
        currentDayOffset,
        medications,
        medicationHistory,
        markMedicationTaken,
        unmarkMedicationTaken,
        addMedication,
        deleteMedication,
        editMedication,
        lastDeletedMedication,
        undoDeleteMedication,
        emergencyContacts,
        addEmergencyContact,
        deleteEmergencyContact,
        lastDeletedContact,
        undoDeleteContact,
        activeEmergencyAlert,
        triggerEmergencyAlert,
        cancelEmergencyCountdown,
        resolveEmergencyAlert,
        fallSensor,
        triggerSimulatedFall,
        updateFallSensor,
        isVoiceModalOpen,
        setIsVoiceModalOpen,
        handleVoiceCommand,
        contrastMode,
        setContrastMode: handleSetContrastMode,
        fontSize,
        setFontSize: handleSetFontSize,
        voiceSpeed,
        setVoiceSpeed: handleSetVoiceSpeed,
        cameras,
        liveAddress,
        notificationsLog,
        dismissNotification,
      }}
    >
      <div
        data-font-size={fontSize}
        data-contrast={contrastMode}
        className={`min-h-screen transition-colors duration-200 ${
          contrastMode === 'high-contrast'
            ? 'theme-high-contrast bg-black text-white'
            : contrastMode === 'soft-warm'
            ? 'theme-soft-warm bg-[#F5ECDE] text-[#2F2419]'
            : 'bg-slate-100 text-slate-900'
        }`}
      >
        {children}
      </div>
    </SmartHomeContext.Provider>
  );
};

export const useSmartHome = () => {
  const context = useContext(SmartHomeContext);
  if (!context) {
    throw new Error('useSmartHome must be used within a SmartHomeProvider');
  }
  return context;
};
