export type UserRole = 'elderly' | 'caregiver';

export type TextSize = 'normal' | 'large' | 'extra-large';
export type ContrastMode = 'standard' | 'high-contrast' | 'soft-warm';

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  seniorId: string;
  avatar: string;
  phone: string;
  address: string;
  roomLocation: string;
  preferredFontSize: TextSize;
  contrastMode: ContrastMode;
  voiceSpeed: number; // 0.8 for slow & clear, 1.0 normal
  voiceEnabled: boolean;
}

export interface ReminderItem {
  id: string;
  title: string;
  time: string; // e.g. "10:30 AM"
  dateLabel: string; // e.g. "Today", "Tomorrow", "Daily"
  scheduleType: 'today' | 'daily'; // 'today' = Just for today (non-recurring), 'daily' = Recurring every day
  category: 'general' | 'doctor' | 'hydration' | 'exercise' | 'family';
  completed: boolean;
  priority?: 'normal' | 'important';
  carriedOver?: boolean; // true if this was non-recurring but was uncompleted yesterday and carried over as pending
  completedDate?: string; // YYYY-MM-DD local date when it was completed
}

export interface MedicationItem {
  id: string;
  name: string;
  dosage: string; // e.g. "500 mg"
  timing: string; // e.g. "8:00 AM (With breakfast)"
  frequency: string; // e.g. "Daily"
  instructions: string; // e.g. "Take 1 tablet with full glass of water"
  takenToday: boolean;
  takenAt?: string;
  lastTakenDate?: string; // YYYY-MM-DD local device date when it was marked taken
  pillColor: string; // e.g. "blue", "white", "orange"
  pillsRemaining: number;
}

export interface MedicationHistoryRecord {
  id: string;
  medicationId: string;
  medicationName: string;
  dosage: string;
  scheduledTime: string;
  takenTimestamp: string;
  date: string;
  status: 'on_time' | 'late' | 'skipped';
  takenBy: string;
  caregiverNotified: boolean;
  notes?: string;
}

export interface LightItem {
  id: string;
  roomKey: 'bedroom' | 'bathroom' | 'hallway' | 'kitchen' | 'living';
  name: string;
  isOn: boolean;
  brightness: number; // 0-100
  colorTemp: 'warm' | 'neutral' | 'daylight';
}

export const AC_MIN_TEMP = 60;
export const AC_MAX_TEMP = 90;

export interface ACControl {
  power: boolean;
  currentTemp: number; // e.g. 70
  targetTemp: number; // e.g. 72 (60°F - 90°F)
  fan: 'on' | 'auto' | 'off';
  mode: 'cool' | 'heat' | 'eco';
  room: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  role: string; // e.g. "Primary Caregiver / Daughter", "Family Doctor", "Emergency Services"
  phone: string;
  isPrimary: boolean;
  avatar?: string;
}

export interface FallSensorState {
  id: string;
  name: string; // "SafePendant Pro Fall Sensor"
  type: 'pendant' | 'wristband' | 'clip';
  batteryLevel: number; // e.g. 94%
  connectionStatus: 'connected' | 'low_battery' | 'disconnected';
  lastHeartbeat: string;
  isFallDetected: boolean;
  sensitivity: 'high' | 'standard';
  wearerMotionState: 'resting' | 'walking' | 'abrupt_impact' | 'standing';
}

export interface EmergencyAlert {
  id: string;
  type: 'sos_button' | 'fall_detected' | 'voice_emergency';
  timestamp: string;
  address: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  room: string;
  status: 'countdown' | 'dispatched' | 'cancelled' | 'resolved';
  countdownRemaining: number;
  smsSent: boolean;
  pushSent: boolean;
  notifiedContacts: string[];
}

export interface CameraDevice {
  id: string;
  name: string;
  location: string;
  isOnline: boolean;
  motionDetected: boolean;
  lastMotionTime: string;
  snapshotUrl: string;
}

export type ActiveScreen =
  | 'dashboard'
  | 'reminders'
  | 'appliances'
  | 'medications'
  | 'emergency'
  | 'settings'
  | 'location'
  | 'camera'
  | 'caregiver_overview';
