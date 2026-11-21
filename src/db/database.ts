import {
  UserRole,
  UserProfile,
  LightItem,
  ACControl,
  ReminderItem,
  MedicationItem,
  EmergencyContact,
  FallSensorState,
  MedicationHistoryRecord,
} from '../types';
import { NotificationToastItem } from '../context/SmartHomeContext';
import { sortRemindersByTime, sortMedicationsByTime } from '../utils/timeSort';

/**
 * Returns the user's phone / device local date in YYYY-MM-DD format.
 * Uses the local browser/device timezone rather than UTC to guarantee
 * that morning and midnight transitions match the user's phone clock exactly.
 */
export const getDeviceLocalDateString = (d: Date = new Date()): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const DEFAULT_SENIOR_ID = 'SH-8842';

/**
 * Normalizes a Senior ID for consistent lookup and storage partitioning.
 * Strips whitespace and any leading '#' and uppercases (e.g. " #sh-8842 " -> "SH-8842").
 */
export const normalizeSeniorId = (seniorId: string): string => {
  return (seniorId || '').trim().replace(/^#+/, '').toUpperCase();
};

export interface StoredUserAccount extends UserProfile {
  loginId: string;
  passwordHash: string; // Plain/hashed comparison
}

const STORAGE_KEYS = {
  USERS: 'smarthome_db_users_v2',
  SESSION: 'smarthome_db_current_session_v2',
  // Legacy v2 global keys (only migrated into Robert Chen's SH-8842 partition)
  LEGACY_LIGHTS: 'smarthome_db_lights_v2',
  LEGACY_AC: 'smarthome_db_ac_v2',
  LEGACY_REMINDERS: 'smarthome_db_reminders_v2',
  LEGACY_MEDICATIONS: 'smarthome_db_medications_v2',
  LEGACY_MED_HISTORY: 'smarthome_db_med_history_v2',
  LEGACY_CONTACTS: 'smarthome_db_contacts_v2',
  LEGACY_SENSOR: 'smarthome_db_sensor_v2',
  LEGACY_LOGS: 'smarthome_db_logs_v2',
  LEGACY_LAST_DATE: 'smarthome_db_last_date_v2',
};

// Initial Seed Users with strict separate logins
const INITIAL_USERS: StoredUserAccount[] = [
  {
    id: 'usr_robert_senior',
    loginId: 'robert',
    passwordHash: '1234',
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
  },
  {
    id: 'usr_sarah_caregiver',
    loginId: 'sarah',
    passwordHash: 'caregiver123',
    name: 'Sarah Chen',
    role: 'caregiver',
    seniorId: DEFAULT_SENIOR_ID,
    avatar: '👩‍⚕️',
    phone: '+1 (555) 019-2834',
    address: '142 Evergreen Terrace (Remote Caregiver)',
    roomLocation: 'Caregiver Portal',
    preferredFontSize: 'normal',
    contrastMode: 'standard',
    voiceSpeed: 1.0,
    voiceEnabled: true,
  },
];

// Demo seed data strictly for Robert Chen (SH-8842)
const INITIAL_LIGHTS: LightItem[] = [
  { id: 'light_bed', roomKey: 'bedroom', name: 'Bedroom Light', isOn: true, brightness: 80, colorTemp: 'warm' },
  { id: 'light_bath', roomKey: 'bathroom', name: 'Bathroom Light', isOn: false, brightness: 100, colorTemp: 'neutral' },
  { id: 'light_hall', roomKey: 'hallway', name: 'Hallway / Corridor', isOn: true, brightness: 60, colorTemp: 'warm' },
  { id: 'light_kitchen', roomKey: 'kitchen', name: 'Kitchen Lights', isOn: false, brightness: 90, colorTemp: 'daylight' },
  { id: 'light_living', roomKey: 'living', name: 'Living Room Lamp', isOn: true, brightness: 75, colorTemp: 'warm' },
];

const INITIAL_AC: ACControl = {
  power: true,
  currentTemp: 70,
  targetTemp: 72,
  fan: 'auto',
  mode: 'cool',
  room: 'Living Room',
};

const INITIAL_REMINDERS: ReminderItem[] = [
  {
    id: 'rem_4',
    title: 'Dr. Hayes cardiology checkup',
    time: '10:00 AM',
    dateLabel: 'Today',
    scheduleType: 'today',
    category: 'doctor',
    completed: false,
    priority: 'important',
  },
  {
    id: 'rem_3',
    title: 'Drink 2 glasses of warm water',
    time: '02:00 PM',
    dateLabel: 'Daily',
    scheduleType: 'daily',
    category: 'hydration',
    completed: true,
    priority: 'normal',
  },
  {
    id: 'rem_1',
    title: 'Afternoon walk in the garden',
    time: '04:00 PM',
    dateLabel: 'Daily',
    scheduleType: 'daily',
    category: 'exercise',
    completed: false,
    priority: 'normal',
  },
  {
    id: 'rem_2',
    title: 'Call granddaughter Lily for her birthday',
    time: '05:30 PM',
    dateLabel: 'Today',
    scheduleType: 'today',
    category: 'family',
    completed: false,
    priority: 'important',
  },
];

const INITIAL_MEDICATIONS: MedicationItem[] = [
  {
    id: 'med_1',
    name: 'Aspirin Cardio',
    dosage: '81 mg',
    timing: '8:00 AM (With breakfast)',
    frequency: 'Every Morning',
    instructions: 'Take 1 tablet with food to protect the heart',
    takenToday: true,
    takenAt: '08:05 AM',
    pillColor: 'amber',
    pillsRemaining: 24,
  },
  {
    id: 'med_2',
    name: 'Lisinopril (Blood Pressure)',
    dosage: '10 mg',
    timing: '1:00 PM (After lunch)',
    frequency: 'Daily',
    instructions: 'Take 1 tablet with full glass of water',
    takenToday: false,
    pillColor: 'blue',
    pillsRemaining: 18,
  },
  {
    id: 'med_3',
    name: 'Calcium & Vitamin D3',
    dosage: '600 mg',
    timing: '7:00 PM (With dinner)',
    frequency: 'Daily',
    instructions: 'Take 1 chewable tablet after meal',
    takenToday: false,
    pillColor: 'emerald',
    pillsRemaining: 30,
  },
];

const INITIAL_CONTACTS: EmergencyContact[] = [
  {
    id: 'cnt_1',
    name: 'Sarah Chen',
    role: 'Daughter / Primary Caregiver',
    phone: '+1 (555) 019-2834',
    isPrimary: true,
    avatar: '👩‍⚕️',
  },
  {
    id: 'cnt_2',
    name: 'Dr. Elizabeth Hayes',
    role: 'Family Physician',
    phone: '+1 (555) 349-9921',
    isPrimary: false,
    avatar: '🩺',
  },
  {
    id: 'cnt_3',
    name: 'Emergency Services (911)',
    role: 'Paramedics & Fire Dispatch',
    phone: '911',
    isPrimary: false,
    avatar: '🚑',
  },
];

const INITIAL_SENSOR: FallSensorState = {
  id: 'sensor_wp_902',
  name: 'SafePendant Pro Sensor',
  type: 'pendant',
  batteryLevel: 94,
  connectionStatus: 'connected',
  lastHeartbeat: 'Just now (Active BLE)',
  isFallDetected: false,
  sensitivity: 'high',
  wearerMotionState: 'resting',
};

const INITIAL_MED_HISTORY: MedicationHistoryRecord[] = [
  {
    id: 'hist_today_1',
    medicationId: 'med_1',
    medicationName: 'Aspirin Cardio',
    dosage: '81 mg',
    scheduledTime: '8:00 AM',
    takenTimestamp: 'Today at 08:05 AM',
    date: 'Today',
    status: 'on_time',
    takenBy: 'Robert Chen (Senior Confirmed)',
    caregiverNotified: true,
    notes: 'Taken with breakfast as instructed',
  },
  {
    id: 'hist_yesterday_2',
    medicationId: 'med_3',
    medicationName: 'Calcium & Vitamin D3',
    dosage: '600 mg',
    scheduledTime: '7:00 PM',
    takenTimestamp: 'Yesterday at 07:15 PM',
    date: 'Yesterday',
    status: 'on_time',
    takenBy: 'Robert Chen (Senior Confirmed)',
    caregiverNotified: true,
    notes: 'Taken with dinner',
  },
  {
    id: 'hist_yesterday_1',
    medicationId: 'med_2',
    medicationName: 'Lisinopril (Blood Pressure)',
    dosage: '10 mg',
    scheduledTime: '1:00 PM',
    takenTimestamp: 'Yesterday at 01:25 PM',
    date: 'Yesterday',
    status: 'on_time',
    takenBy: 'Robert Chen (Senior Confirmed)',
    caregiverNotified: true,
    notes: 'Blood pressure reading: 122/78 mmHg',
  },
];

// Clean starter factories for newly created Seniors (strictly isolated from Robert Chen)
const createFreshLights = (): LightItem[] => [
  { id: 'light_bed', roomKey: 'bedroom', name: 'Bedroom Light', isOn: false, brightness: 80, colorTemp: 'warm' },
  { id: 'light_bath', roomKey: 'bathroom', name: 'Bathroom Light', isOn: false, brightness: 100, colorTemp: 'neutral' },
  { id: 'light_hall', roomKey: 'hallway', name: 'Hallway / Corridor', isOn: false, brightness: 60, colorTemp: 'warm' },
  { id: 'light_kitchen', roomKey: 'kitchen', name: 'Kitchen Lights', isOn: false, brightness: 90, colorTemp: 'daylight' },
  { id: 'light_living', roomKey: 'living', name: 'Living Room Lamp', isOn: true, brightness: 75, colorTemp: 'warm' },
];

const createFreshAC = (): ACControl => ({
  power: true,
  currentTemp: 72,
  targetTemp: 72,
  fan: 'auto',
  mode: 'cool',
  room: 'Living Room',
});

const createFreshContacts = (): EmergencyContact[] => [
  {
    id: 'cnt_911',
    name: 'Emergency Services (911)',
    role: 'Paramedics & Fire Dispatch',
    phone: '911',
    isPrimary: false,
    avatar: '🚑',
  },
];

const createFreshSensor = (seniorId: string): FallSensorState => ({
  id: `sensor_${normalizeSeniorId(seniorId).toLowerCase()}`,
  name: 'SafePendant Pro Sensor',
  type: 'pendant',
  batteryLevel: 100,
  connectionStatus: 'connected',
  lastHeartbeat: 'Just now (Active BLE)',
  isFallDetected: false,
  sensitivity: 'high',
  wearerMotionState: 'resting',
});

const createFreshLogs = (seniorName: string, seniorId: string): NotificationToastItem[] => [
  {
    id: `notif_init_${Date.now()}`,
    type: 'system',
    title: 'Smart Home Account Initialized',
    message: `Isolated smart home workspace ready for ${seniorName} (${normalizeSeniorId(seniorId)}). SafePendant Pro connected at 100%.`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    recipient: 'Caregiver Portal',
  },
];

class SmartHomeDatabase {
  private getItem<T>(key: string, defaultValue: T): T {
    try {
      const data = localStorage.getItem(key);
      if (!data) return defaultValue;
      return JSON.parse(data) as T;
    } catch {
      return defaultValue;
    }
  }

  private setItem<T>(key: string, value: T): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn('Database write error', e);
    }
  }

  private pKey(seniorId: string, resource: string): string {
    const sid = normalizeSeniorId(seniorId) || DEFAULT_SENIOR_ID;
    return `smarthome_db_v3_${sid}_${resource}`;
  }

  private toUserProfile(account: StoredUserAccount): UserProfile {
    return {
      id: account.id,
      name: account.name,
      role: account.role,
      seniorId: normalizeSeniorId(account.seniorId),
      avatar: account.avatar,
      phone: account.phone,
      address: account.address,
      roomLocation: account.roomLocation,
      preferredFontSize: account.preferredFontSize,
      contrastMode: account.contrastMode,
      voiceSpeed: account.voiceSpeed,
      voiceEnabled: account.voiceEnabled,
    };
  }

  private migrateOrSeedDefaultPartition(): void {
    const sid = DEFAULT_SENIOR_ID;
    const ensure = <T>(resource: string, legacyKey: string, fallback: T) => {
      const key = this.pKey(sid, resource);
      if (!localStorage.getItem(key)) {
        const legacy = localStorage.getItem(legacyKey);
        if (legacy) {
          localStorage.setItem(key, legacy);
        } else {
          this.setItem(key, fallback);
        }
      }
    };

    ensure('lights', STORAGE_KEYS.LEGACY_LIGHTS, INITIAL_LIGHTS);
    ensure('ac', STORAGE_KEYS.LEGACY_AC, INITIAL_AC);
    ensure('reminders', STORAGE_KEYS.LEGACY_REMINDERS, INITIAL_REMINDERS);
    ensure('medications', STORAGE_KEYS.LEGACY_MEDICATIONS, INITIAL_MEDICATIONS);
    ensure('med_history', STORAGE_KEYS.LEGACY_MED_HISTORY, INITIAL_MED_HISTORY);
    ensure('contacts', STORAGE_KEYS.LEGACY_CONTACTS, INITIAL_CONTACTS);
    ensure('sensor', STORAGE_KEYS.LEGACY_SENSOR, INITIAL_SENSOR);
    ensure('logs', STORAGE_KEYS.LEGACY_LOGS, [
      {
        id: 'notif_init',
        type: 'system',
        title: 'Wearable Sensor Connected',
        message: 'SafePendant Pro paired successfully. Battery at 94%. Real-time fall detection active.',
        timestamp: 'Today at 7:30 AM',
        recipient: 'Caregiver Portal',
      },
    ]);
    ensure('last_date', STORAGE_KEYS.LEGACY_LAST_DATE, getDeviceLocalDateString());
  }

  initHomePartition(seniorId: string, seniorName: string): void {
    const sid = normalizeSeniorId(seniorId);
    if (!sid) return;
    if (sid === DEFAULT_SENIOR_ID) {
      this.migrateOrSeedDefaultPartition();
      return;
    }

    if (!localStorage.getItem(this.pKey(sid, 'lights'))) {
      this.setItem(this.pKey(sid, 'lights'), createFreshLights());
    }
    if (!localStorage.getItem(this.pKey(sid, 'ac'))) {
      this.setItem(this.pKey(sid, 'ac'), createFreshAC());
    }
    if (!localStorage.getItem(this.pKey(sid, 'reminders'))) {
      this.setItem(this.pKey(sid, 'reminders'), []);
    }
    if (!localStorage.getItem(this.pKey(sid, 'medications'))) {
      this.setItem(this.pKey(sid, 'medications'), []);
    }
    if (!localStorage.getItem(this.pKey(sid, 'med_history'))) {
      this.setItem(this.pKey(sid, 'med_history'), []);
    }
    if (!localStorage.getItem(this.pKey(sid, 'contacts'))) {
      this.setItem(this.pKey(sid, 'contacts'), createFreshContacts());
    }
    if (!localStorage.getItem(this.pKey(sid, 'sensor'))) {
      this.setItem(this.pKey(sid, 'sensor'), createFreshSensor(sid));
    }
    if (!localStorage.getItem(this.pKey(sid, 'logs'))) {
      this.setItem(this.pKey(sid, 'logs'), createFreshLogs(seniorName, sid));
    }
    if (!localStorage.getItem(this.pKey(sid, 'last_date'))) {
      this.setItem(this.pKey(sid, 'last_date'), getDeviceLocalDateString());
    }
  }

  // Initialize DB with seed records if empty
  init() {
    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      this.setItem(STORAGE_KEYS.USERS, INITIAL_USERS);
    }
    this.migrateOrSeedDefaultPartition();

    // Ensure every existing senior user has their own isolated partition
    const users = this.getUsers();
    for (const u of users) {
      if (u.role === 'elderly') {
        this.initHomePartition(u.seniorId, u.name);
        this.checkAndApplyBackgroundDeviceRollover(u.seniorId);
      }
    }
  }

  // Users & Authentication
  getUsers(): StoredUserAccount[] {
    return this.getItem<StoredUserAccount[]>(STORAGE_KEYS.USERS, INITIAL_USERS);
  }

  getSeniorBySeniorId(seniorId: string): UserProfile | null {
    const sid = normalizeSeniorId(seniorId);
    if (!sid) return null;
    const users = this.getUsers();
    const senior = users.find(u => u.role === 'elderly' && normalizeSeniorId(u.seniorId) === sid);
    return senior ? this.toUserProfile(senior) : null;
  }

  getCaregiversBySeniorId(seniorId: string): UserProfile[] {
    const sid = normalizeSeniorId(seniorId);
    if (!sid) return [];
    const users = this.getUsers();
    return users
      .filter(u => u.role === 'caregiver' && normalizeSeniorId(u.seniorId) === sid)
      .map(u => this.toUserProfile(u));
  }

  getAllSeniors(): UserProfile[] {
    return this.getUsers()
      .filter(u => u.role === 'elderly')
      .map(u => this.toUserProfile(u));
  }

  generateUniqueSeniorId(): string {
    const users = this.getUsers();
    const existing = new Set(users.map(u => normalizeSeniorId(u.seniorId)));
    let candidate = `SH-${Math.floor(1000 + Math.random() * 9000)}`;
    while (existing.has(candidate)) {
      candidate = `SH-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    return candidate;
  }

  authenticate(
    loginId: string,
    passwordAttempt: string,
    targetPortal: UserRole
  ): {
    success: boolean;
    user?: UserProfile;
    error?: string;
  } {
    this.init();
    const users = this.getUsers();
    const normalizedId = loginId.trim().toLowerCase();
    const normalizedSeniorLookup = normalizeSeniorId(loginId);

    // 1. Exact loginId match first (loginId is unique across all accounts)
    let matchedAccount = users.find(u => u.loginId.toLowerCase() === normalizedId);

    // 2. Otherwise match within the requested portal by seniorId or full name
    if (!matchedAccount) {
      matchedAccount = users.find(
        u =>
          u.role === targetPortal &&
          (normalizeSeniorId(u.seniorId) === normalizedSeniorLookup ||
            u.name.toLowerCase() === normalizedId)
      );
    }

    // 3. Fallback search across the opposite portal so we can show a clear portal-mismatch message
    if (!matchedAccount) {
      matchedAccount = users.find(
        u =>
          normalizeSeniorId(u.seniorId) === normalizedSeniorLookup ||
          u.name.toLowerCase() === normalizedId
      );
    }

    if (!matchedAccount) {
      return {
        success: false,
        error: `No ${targetPortal === 'elderly' ? 'Senior' : 'Caregiver'} account found matching ID "${loginId}".`,
      };
    }

    // Role Enforcement: Cannot log in through the wrong portal!
    if (matchedAccount.role !== targetPortal) {
      return {
        success: false,
        error:
          targetPortal === 'caregiver'
            ? 'Access Denied: This ID belongs to a Senior Resident account. Seniors cannot log into the Caregiver Guardian Portal.'
            : 'Access Denied: This ID belongs to a Caregiver account. Caregivers must use their separate Caregiver Login portal.',
      };
    }

    // Password validation
    if (matchedAccount.passwordHash !== passwordAttempt.trim()) {
      return {
        success: false,
        error: targetPortal === 'elderly' ? 'Incorrect 4-digit PIN / Password.' : 'Incorrect Caregiver password.',
      };
    }

    // If caregiver, verify linked senior exists
    if (matchedAccount.role === 'caregiver') {
      const linkedSenior = this.getSeniorBySeniorId(matchedAccount.seniorId);
      if (!linkedSenior) {
        return {
          success: false,
          error: `Assigned Senior ID (${matchedAccount.seniorId}) no longer exists in the database.`,
        };
      }
      this.initHomePartition(linkedSenior.seniorId, linkedSenior.name);
    } else {
      this.initHomePartition(matchedAccount.seniorId, matchedAccount.name);
    }

    const userProfile = this.toUserProfile(matchedAccount);
    this.setItem(STORAGE_KEYS.SESSION, userProfile);

    return {
      success: true,
      user: userProfile,
    };
  }

  registerUser(
    account: Omit<StoredUserAccount, 'id'>,
    options?: { setSession?: boolean }
  ): { success: boolean; user?: UserProfile; error?: string } {
    this.init();
    const users = this.getUsers();
    const normalizedLogin = account.loginId.trim().toLowerCase();

    if (!normalizedLogin) {
      return {
        success: false,
        error: 'Please enter a valid Login ID.',
      };
    }

    if (users.some(u => u.loginId.toLowerCase() === normalizedLogin)) {
      return {
        success: false,
        error: 'An account with this Login ID already exists. Please choose a different ID.',
      };
    }

    let finalSeniorId = normalizeSeniorId(account.seniorId);
    let finalAddress = account.address?.trim() || '';

    if (account.role === 'elderly') {
      // Ensure a unique Senior ID for the newly created Senior
      if (!finalSeniorId || users.some(u => u.role === 'elderly' && normalizeSeniorId(u.seniorId) === finalSeniorId)) {
        finalSeniorId = this.generateUniqueSeniorId();
      }
      if (!finalAddress) {
        finalAddress = 'Home Address (Update in Settings)';
      }
    } else {
      // Caregiver MUST link to a valid, existing Senior account — never silently fall back to Robert!
      if (!finalSeniorId) {
        return {
          success: false,
          error: 'Please enter the Assigned Senior ID (e.g. SH-4821) of the senior you want to monitor.',
        };
      }
      const linkedSenior = this.getSeniorBySeniorId(finalSeniorId);
      if (!linkedSenior) {
        return {
          success: false,
          error: `No Senior account found with Senior ID "${finalSeniorId}". Create the Senior account first and enter their exact Senior ID.`,
        };
      }
      finalSeniorId = linkedSenior.seniorId;
      if (!finalAddress) {
        finalAddress = linkedSenior.address;
      }
    }

    const newId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const fullAccount: StoredUserAccount = {
      ...account,
      id: newId,
      loginId: account.loginId.trim(),
      seniorId: finalSeniorId,
      address: finalAddress,
    };

    users.push(fullAccount);
    this.setItem(STORAGE_KEYS.USERS, users);

    if (fullAccount.role === 'elderly') {
      // Create a completely isolated, clean smart home partition for this new Senior
      this.initHomePartition(fullAccount.seniorId, fullAccount.name);
    } else {
      const linkedSenior = this.getSeniorBySeniorId(fullAccount.seniorId);
      if (linkedSenior) {
        this.initHomePartition(linkedSenior.seniorId, linkedSenior.name);

        // Automatically link this Caregiver into the assigned Senior's emergency contacts (if not already listed)
        const seniorContacts = this.getContacts(linkedSenior.seniorId);
        const alreadyListed = seniorContacts.some(
          c => c.name.toLowerCase() === fullAccount.name.toLowerCase()
        );
        if (!alreadyListed) {
          const hasPrimary = seniorContacts.some(c => c.isPrimary);
          const caregiverContact: EmergencyContact = {
            id: `cnt_cg_${Date.now()}`,
            name: fullAccount.name,
            role: 'Assigned Caregiver',
            phone: fullAccount.phone || '+1 (555) 000-0000',
            isPrimary: !hasPrimary,
            avatar: fullAccount.avatar || '👩‍⚕️',
          };
          this.saveContacts(linkedSenior.seniorId, [caregiverContact, ...seniorContacts]);
        }

        // Log the caregiver pairing in this Senior's own isolated log
        const logs = this.getLogs(linkedSenior.seniorId);
        const pairLog: NotificationToastItem = {
          id: `notif_pair_${Date.now()}`,
          type: 'system',
          title: 'Caregiver Account Linked',
          message: `${fullAccount.name} is now connected as an authorized caregiver for ${linkedSenior.name} (${linkedSenior.seniorId}).`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          recipient: `${fullAccount.name} (Caregiver)`,
        };
        this.saveLogs(linkedSenior.seniorId, [pairLog, ...logs]);
      }
    }

    const userProfile = this.toUserProfile(fullAccount);
    if (options?.setSession !== false) {
      this.setItem(STORAGE_KEYS.SESSION, userProfile);
    }

    return {
      success: true,
      user: userProfile,
    };
  }

  setSession(user: UserProfile): void {
    this.setItem(STORAGE_KEYS.SESSION, user);
  }

  getCurrentSession(): UserProfile | null {
    return this.getItem<UserProfile | null>(STORAGE_KEYS.SESSION, null);
  }

  updateUserProfile(userId: string, updates: Partial<UserProfile>): UserProfile | null {
    const users = this.getUsers();
    const idx = users.findIndex(u => u.id === userId);
    if (idx !== -1) {
      users[idx] = { ...users[idx], ...updates };
      this.setItem(STORAGE_KEYS.USERS, users);
    }
    const current = this.getCurrentSession();
    if (current && current.id === userId) {
      const updated = { ...current, ...updates };
      this.setItem(STORAGE_KEYS.SESSION, updated);
      return updated;
    }
    return null;
  }

  clearSession(): void {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
  }

  // Partitioned persistence per Senior ID
  getLights(seniorId: string = DEFAULT_SENIOR_ID): LightItem[] {
    const sid = normalizeSeniorId(seniorId) || DEFAULT_SENIOR_ID;
    const fallback = sid === DEFAULT_SENIOR_ID ? INITIAL_LIGHTS : createFreshLights();
    return this.getItem<LightItem[]>(this.pKey(sid, 'lights'), fallback);
  }
  saveLights(seniorId: string, lights: LightItem[]): void {
    this.setItem(this.pKey(seniorId, 'lights'), lights);
  }

  getAC(seniorId: string = DEFAULT_SENIOR_ID): ACControl {
    const sid = normalizeSeniorId(seniorId) || DEFAULT_SENIOR_ID;
    const fallback = sid === DEFAULT_SENIOR_ID ? INITIAL_AC : createFreshAC();
    return this.getItem<ACControl>(this.pKey(sid, 'ac'), fallback);
  }
  saveAC(seniorId: string, ac: ACControl): void {
    this.setItem(this.pKey(seniorId, 'ac'), ac);
  }

  getLastActiveDate(seniorId: string = DEFAULT_SENIOR_ID): string {
    return this.getItem<string>(this.pKey(seniorId, 'last_date'), getDeviceLocalDateString());
  }
  saveLastActiveDate(seniorId: string, date: string): void {
    this.setItem(this.pKey(seniorId, 'last_date'), date);
  }

  /**
   * Checks whether the user's phone / device date has passed the recorded active date
   * for a specific senior's home partition.
   */
  checkAndApplyBackgroundDeviceRollover(seniorId: string = DEFAULT_SENIOR_ID): boolean {
    const today = getDeviceLocalDateString();
    const lastActive = this.getItem<string>(this.pKey(seniorId, 'last_date'), today);
    if (lastActive && lastActive !== today) {
      this.rolloverToNextDay(seniorId, today);
      return true;
    }
    return false;
  }

  getReminders(seniorId: string = DEFAULT_SENIOR_ID): ReminderItem[] {
    const sid = normalizeSeniorId(seniorId) || DEFAULT_SENIOR_ID;
    this.checkAndApplyBackgroundDeviceRollover(sid);
    const fallback = sid === DEFAULT_SENIOR_ID ? INITIAL_REMINDERS : [];
    const list = this.getItem<ReminderItem[]>(this.pKey(sid, 'reminders'), fallback);
    const normalized = list.map(r => ({
      ...r,
      scheduleType: r.scheduleType || (r.dateLabel === 'Daily' ? 'daily' : 'today'),
    }));
    return sortRemindersByTime(normalized);
  }
  saveReminders(seniorId: string, reminders: ReminderItem[]): void {
    this.setItem(this.pKey(seniorId, 'reminders'), sortRemindersByTime(reminders));
  }

  // Next-Day Rollover Logic (strictly scoped to one Senior ID)
  rolloverToNextDay(
    seniorId: string = DEFAULT_SENIOR_ID,
    targetDateStr?: string
  ): {
    updatedReminders: ReminderItem[];
    updatedMedications: MedicationItem[];
    updatedHistory: MedicationHistoryRecord[];
    discardedReminders: ReminderItem[];
    carriedOverReminders: ReminderItem[];
    resetMedications: MedicationItem[];
  } {
    const sid = normalizeSeniorId(seniorId) || DEFAULT_SENIOR_ID;
    const currentDate = targetDateStr || getDeviceLocalDateString();
    this.saveLastActiveDate(sid, currentDate);

    const fallbackReminders = sid === DEFAULT_SENIOR_ID ? INITIAL_REMINDERS : [];
    const list = this.getItem<ReminderItem[]>(this.pKey(sid, 'reminders'), fallbackReminders);
    const existingReminders = list.map(r => ({
      ...r,
      scheduleType: r.scheduleType || (r.dateLabel === 'Daily' ? 'daily' : 'today'),
    }));
    const updatedReminders: ReminderItem[] = [];
    const discardedReminders: ReminderItem[] = [];
    const carriedOverReminders: ReminderItem[] = [];

    for (const rem of existingReminders) {
      if (rem.scheduleType === 'today') {
        if (rem.completed) {
          discardedReminders.push(rem);
        } else {
          const carriedOver: ReminderItem = {
            ...rem,
            completed: false,
            carriedOver: true,
            dateLabel: 'Pending',
          };
          updatedReminders.push(carriedOver);
          carriedOverReminders.push(carriedOver);
        }
      } else {
        updatedReminders.push({
          ...rem,
          completed: false,
        });
      }
    }
    this.saveReminders(sid, updatedReminders);

    const fallbackMeds = sid === DEFAULT_SENIOR_ID ? INITIAL_MEDICATIONS : [];
    const existingMeds = this.getItem<MedicationItem[]>(this.pKey(sid, 'medications'), fallbackMeds);
    const resetMedications: MedicationItem[] = [];
    const updatedMedications = existingMeds.map(m => {
      if (m.takenToday) {
        resetMedications.push(m);
      }
      return {
        ...m,
        takenToday: false,
        takenAt: undefined,
        lastTakenDate: undefined,
      };
    });
    this.saveMedications(sid, updatedMedications);

    const existingHistory = this.getMedicationHistory(sid);
    const updatedHistory = existingHistory.map(h => {
      if (h.date === 'Today') {
        return {
          ...h,
          date: 'Yesterday',
          takenTimestamp: h.takenTimestamp.replace('Today', 'Yesterday'),
        };
      }
      return h;
    });
    this.saveMedicationHistory(sid, updatedHistory);

    return {
      updatedReminders,
      updatedMedications,
      updatedHistory,
      discardedReminders,
      carriedOverReminders,
      resetMedications,
    };
  }

  getMedications(seniorId: string = DEFAULT_SENIOR_ID): MedicationItem[] {
    const sid = normalizeSeniorId(seniorId) || DEFAULT_SENIOR_ID;
    this.checkAndApplyBackgroundDeviceRollover(sid);
    const fallback = sid === DEFAULT_SENIOR_ID ? INITIAL_MEDICATIONS : [];
    const list = this.getItem<MedicationItem[]>(this.pKey(sid, 'medications'), fallback);
    return sortMedicationsByTime(list);
  }
  saveMedications(seniorId: string, medications: MedicationItem[]): void {
    this.setItem(this.pKey(seniorId, 'medications'), sortMedicationsByTime(medications));
  }

  getMedicationHistory(seniorId: string = DEFAULT_SENIOR_ID): MedicationHistoryRecord[] {
    const sid = normalizeSeniorId(seniorId) || DEFAULT_SENIOR_ID;
    const fallback = sid === DEFAULT_SENIOR_ID ? INITIAL_MED_HISTORY : [];
    return this.getItem<MedicationHistoryRecord[]>(this.pKey(sid, 'med_history'), fallback);
  }
  saveMedicationHistory(seniorId: string, history: MedicationHistoryRecord[]): void {
    this.setItem(this.pKey(seniorId, 'med_history'), history);
  }
  addMedicationHistory(seniorId: string, record: MedicationHistoryRecord): void {
    const list = this.getMedicationHistory(seniorId);
    list.unshift(record);
    this.saveMedicationHistory(seniorId, list);
  }

  getContacts(seniorId: string = DEFAULT_SENIOR_ID): EmergencyContact[] {
    const sid = normalizeSeniorId(seniorId) || DEFAULT_SENIOR_ID;
    const fallback = sid === DEFAULT_SENIOR_ID ? INITIAL_CONTACTS : createFreshContacts();
    return this.getItem<EmergencyContact[]>(this.pKey(sid, 'contacts'), fallback);
  }
  saveContacts(seniorId: string, contacts: EmergencyContact[]): void {
    this.setItem(this.pKey(seniorId, 'contacts'), contacts);
  }

  getSensor(seniorId: string = DEFAULT_SENIOR_ID): FallSensorState {
    const sid = normalizeSeniorId(seniorId) || DEFAULT_SENIOR_ID;
    const fallback = sid === DEFAULT_SENIOR_ID ? INITIAL_SENSOR : createFreshSensor(sid);
    return this.getItem<FallSensorState>(this.pKey(sid, 'sensor'), fallback);
  }
  saveSensor(seniorId: string, sensor: FallSensorState): void {
    this.setItem(this.pKey(seniorId, 'sensor'), sensor);
  }

  getLogs(seniorId: string = DEFAULT_SENIOR_ID): NotificationToastItem[] {
    const sid = normalizeSeniorId(seniorId) || DEFAULT_SENIOR_ID;
    return this.getItem<NotificationToastItem[]>(this.pKey(sid, 'logs'), []);
  }
  saveLogs(seniorId: string, logs: NotificationToastItem[]): void {
    this.setItem(this.pKey(seniorId, 'logs'), logs);
  }
}

export const dbService = new SmartHomeDatabase();
dbService.init();
