import {
  AC_MAX_TEMP,
  AC_MIN_TEMP,
  ACControl,
  ActiveScreen,
  ContrastMode,
  LightItem,
  MedicationItem,
  ReminderItem,
  TextSize,
  UserRole,
} from '../types';
import { getAdaptiveWeather } from './weather';
import { formatDeviceLocalDate, formatDeviceLocalTime } from './timeSort';

export interface VoiceActionPayload {
  lightAction?: { roomKey: string; turnOn: boolean; brightness?: number; toggle?: boolean };
  allLightsAction?: { turnOn: boolean; brightness?: number };
  acAction?: {
    targetTemp?: number;
    deltaTemp?: number;
    power?: boolean;
    fan?: 'on' | 'auto' | 'off';
    mode?: 'cool' | 'heat' | 'eco';
  };
  reminderAction?: {
    title: string;
    time: string;
    scheduleType?: 'today' | 'daily';
  };
  completeReminderAction?: {
    reminderId: string;
    title: string;
  };
  editReminderAction?: {
    reminderId: string;
    updates: Partial<ReminderItem>;
  };
  deleteReminderAction?: {
    reminderId: string;
    title: string;
  };
  addMedicationAction?: {
    name: string;
    dosage?: string;
    timing?: string;
    frequency?: string;
    instructions?: string;
  };
  deleteMedicationAction?: {
    medicationId: string;
    name: string;
  };
  medicationAction?: {
    medicationId?: string;
    medicationIds?: string[];
    markTaken?: boolean;
  };
  accessibilityAction?: {
    fontSize?: TextSize;
    contrastMode?: ContrastMode;
    voiceSpeed?: number;
  };
  advanceDay?: boolean;
  emergencyTrigger?: boolean;
  openScreen?: string;
  extraPayloads?: VoiceActionPayload[];
}

export interface VoiceActionResult {
  intent:
    | 'light_control'
    | 'ac_control'
    | 'medication'
    | 'reminder'
    | 'emergency'
    | 'fall'
    | 'camera'
    | 'navigation'
    | 'greeting'
    | 'status_query'
    | 'settings'
    | 'unknown';
  responseText: string;
  clarificationNeeded?: boolean;
  actionPayload?: VoiceActionPayload;
}

export interface VoiceParserContext {
  lights: LightItem[];
  ac: ACControl;
  medications: MedicationItem[];
  reminders: ReminderItem[];
  currentUser?: { name: string; address?: string };
  role?: UserRole;
  conversationHistory?: Array<{ role: 'user' | 'model'; text: string }>;
}

const clampACTemp = (temp: number): number =>
  Math.min(Math.max(Math.round(temp), AC_MIN_TEMP), AC_MAX_TEMP);

/**
 * Detects whether an utterance is an inquiry / question / status request
 * rather than an imperative action command.
 */
export function isQuestionOrInquiry(text: string): boolean {
  const cleaned = text.trim().toLowerCase();
  if (cleaned.endsWith('?')) return true;

  const inquiryStarters = [
    'did i',
    'have i',
    'had i',
    'do i',
    'should i',
    'can i',
    'could i',
    'am i',
    'is it',
    'is the',
    'is there',
    'are the',
    'are there',
    'are any',
    'what is',
    "what's",
    'what are',
    'what do',
    'what did',
    'what pills',
    'what medicine',
    'what medication',
    'which pills',
    'which medicine',
    'which lights',
    'when do i',
    'when is my',
    'when are my',
    'check ',
    'check my',
    'tell me about',
    'tell me if',
    'how is',
    'how are',
    'any pills',
    'any reminders',
    'status of',
  ];

  return inquiryStarters.some(
    (starter) =>
      cleaned === starter.trim() ||
      cleaned.startsWith(starter) ||
      cleaned.includes(` ${starter}`)
  );
}

export interface NavigationIntentMatch {
  screen: ActiveScreen;
  label: string;
  responseText: string;
}

/**
 * Detects explicit requests to open or navigate to any screen/page in HARMONY.
 * Avoids false positives for device control, adding/editing/completing reminders/meds, or status questions.
 */
export function parseNavigationIntent(
  rawTranscript: string,
  role?: UserRole
): NavigationIntentMatch | null {
  const cleaned = rawTranscript
    .trim()
    .toLowerCase()
    .replace(/[?.!,]+$/g, '')
    .trim();

  if (!cleaned) return null;

  // Never treat device control, creation, completion, mode switching, pill-taking, or urgent distress commands as pure page navigation
  const isActionCommand =
    /\b(?:turn\s+(?:on|off|up|down)|turn\s+[\w\s]{1,25}\s+(?:on|off|up|down)|switch\s+(?:on|off)|switch\s+[\w\s]{1,25}\s+(?:on|off)|shut\s+(?:off|down)|power\s+(?:on|off)|toggle|dim|brighten|brightness|percent|degrees|deg|cool\s+mode|heat\s+mode|heating\s+mode|eco\s+mode|fan\s+(?:on|off|auto)|set\s+(?:the\s+)?(?:ac|a\/c|air\s*condition|thermostat|temperature|temp|fan|light|lights|a\s+reminder|reminder|an?\s+alarm)|remind\s+me|add\s+(?:a\s+)?(?:new\s+)?(?:reminder|medication|medicine|pill|prescription|contact)|delete|remove|cancel|complete|completed|finish|finished|check\s+off|done\s+with|make\s+(?:it|this|that)\s+(?:daily|every\s*day|warmer|cooler|brighter|dimmer)|repeat\s+(?:daily|every\s*day)|mark|unmark|took|taken|swallowed|mistake|undo|call\s+911|call\s+for\s+help|i\s+fell|fallen|send\s+ambulance|help\s+me|need\s+(?:emergency|help)|have\s+an?\s+emergency|medical\s+emergency|giant\s+text|large\s+text|regular\s+text|high\s+contrast|warm\s+mode|speak\s+(?:slower|faster))\b/i.test(
      cleaned
    ) ||
    /%/.test(cleaned) ||
    /\b(?:lights?|ac|a\/c|air\s*condition(?:er|ing)?|thermostat|fan)\s+(?:on|off|out)\b/i.test(
      cleaned
    );
  if (isActionCommand) return null;

  // Never treat general status questions ("did I take my pills?", "are the lights on?", "what are my reminders?") as pure navigation
  const isStatusQuestion =
    /\b(?:did\s+i|have\s+i|do\s+i|should\s+i|is\s+the|are\s+the|which\s+lights|what\s+are\s+my|what\s+is\s+the|what'?s\s+the|how\s+is|how\s+are|when\s+is|when\s+are)\b/i.test(
      cleaned
    );
  if (isStatusQuestion) return null;

  const hasNavVerb =
    /\b(?:open|go\s+to|go\s+back\s+to|navigate\s+to|switch\s+to|take\s+me\s+to|bring\s+me\s+to|move\s+to|launch|pull\s+up|bring\s+up|visit|enter|show(?:\s+me)?|view|see|display)\b/i.test(
      cleaned
    ) ||
    /\b(?:page|screen|tab|section|menu|portal|view|panel)\b/i.test(cleaned) ||
    (/\bcheck\b/i.test(cleaned) &&
      /\b(?:camera|cameras|doorbell|front\s+door|front\s+porch|live\s+feed|video\s+feed|location|map|gps)\b/i.test(
        cleaned
      ));

  const isBareScreenName =
    /^(?:the\s+)?(?:my\s+)?(?:home|dashboard|caregiver(?:\s+dashboard|\s+portal|\s+overview)?|camera|cameras|security\s+cameras?|doorbell|front\s+door|reminders?|medications?|medicines?|meds|pills?|appliances?|lights?|thermostat|location|map|gps|geofence|emergency\s+(?:page|screen|contacts?)|sos\s+(?:page|screen)|contacts?|settings?|preferences?|profile)$/i.test(
      cleaned
    );

  if (!hasNavVerb && !isBareScreenName) return null;

  // Caregiver overview / portal
  if (
    /\b(?:caregiver\s+(?:dashboard|overview|portal|page|screen|home)|overview\s+page)\b/i.test(cleaned)
  ) {
    return {
      screen: 'caregiver_overview',
      label: 'Caregiver Dashboard',
      responseText: 'Opening the caregiver dashboard.',
    };
  }

  // Camera
  if (
    /\b(?:camera|cameras|cam|cams|security\s+cam(?:era)?s?|doorbell|front\s+door|front\s+porch|live\s+feed|video\s+feed|cctv)\b/i.test(
      cleaned
    )
  ) {
    return {
      screen: 'camera',
      label: 'Security Cameras',
      responseText: 'Opening your security cameras.',
    };
  }

  // Location / Map / Geofence
  if (
    /\b(?:location|locations|map|gps|geofence|safe\s+zone|tracking|tracker|my\s+address|home\s+location)\b/i.test(
      cleaned
    )
  ) {
    return {
      screen: 'location',
      label: 'Location & Safe Zone',
      responseText: 'Opening the location and safe zone map.',
    };
  }

  // Medications / Pills
  if (
    /\b(?:medication|medications|medicine|medicines|meds|pill|pills|prescription|prescriptions|pill\s+schedule)\b/i.test(
      cleaned
    )
  ) {
    return {
      screen: 'medications',
      label: 'Medications',
      responseText: 'Opening your medications page.',
    };
  }

  // Reminders / Schedule
  if (
    /\b(?:reminder|reminders|schedule|tasks?|to-?do|daily\s+routine|routine)\b/i.test(cleaned)
  ) {
    return {
      screen: 'reminders',
      label: 'Reminders',
      responseText: 'Opening your reminders page.',
    };
  }

  // Appliances / Lights / AC / Thermostat
  if (
    /\b(?:appliance|appliances|lights?|lighting|lamps?|thermostat|climate|air\s*condition(?:er|ing)?|ac\s+(?:page|screen|controls?)|smart\s+home\s+(?:page|controls?)|devices?)\b/i.test(
      cleaned
    )
  ) {
    return {
      screen: 'appliances',
      label: 'Appliances',
      responseText: 'Opening your appliances and lighting controls.',
    };
  }

  // Emergency / SOS page / Contacts (explicit page navigation, not an active SOS distress call)
  if (
    /\b(?:emergency|sos|emergency\s+contacts?|contacts?)\b/i.test(cleaned) &&
    /\b(?:open|go\s+to|navigate\s+to|switch\s+to|take\s+me\s+to|show(?:\s+me)?|view|see|pull\s+up|page|screen|tab|section|contacts?)\b/i.test(
      cleaned
    )
  ) {
    return {
      screen: 'emergency',
      label: 'Emergency & Contacts',
      responseText: 'Opening the emergency and contacts page.',
    };
  }

  // Settings / Profile / Accessibility / Pendant settings
  if (
    /\b(?:settings?|preferences?|profile|accessibility|account|pendant|fall\s+sensor|font\s+size|text\s+size|contrast|voice\s+speed)\b/i.test(
      cleaned
    )
  ) {
    return {
      screen: 'settings',
      label: 'Settings',
      responseText: 'Opening your settings page.',
    };
  }

  // Home / Dashboard
  if (
    /\b(?:home|dashboard|main\s+screen|main\s+page|main\s+menu|start\s+screen|home\s+screen|home\s+page)\b/i.test(
      cleaned
    )
  ) {
    const homeScreen: ActiveScreen = role === 'caregiver' ? 'caregiver_overview' : 'dashboard';
    return {
      screen: homeScreen,
      label: 'Home',
      responseText: 'Taking you to the home screen.',
    };
  }

  return null;
}

// Helper: Match a specific medication mentioned in query
function findMentionedMedication(
  query: string,
  medications: MedicationItem[]
): MedicationItem | undefined {
  return medications.find((m) => {
    const lowerName = m.name.toLowerCase();
    if (query.includes(lowerName)) return true;
    const parts = lowerName.split(/[\s(),/-]+/);
    return parts.some((part) => part.length >= 4 && query.includes(part));
  });
}

// Helper: Match a specific reminder mentioned in query
function findMentionedReminder(
  query: string,
  reminders: ReminderItem[],
  preferUncompleted = true
): ReminderItem | undefined {
  const pool = preferUncompleted
    ? [...reminders.filter((r) => !r.completed), ...reminders.filter((r) => r.completed)]
    : reminders;

  // Exact or substring match
  for (const r of pool) {
    const lowerTitle = r.title.toLowerCase();
    if (lowerTitle.length >= 3 && query.includes(lowerTitle)) {
      return r;
    }
  }

  // Token overlap score (ignore common stopwords)
  const stopWords = new Set([
    'the', 'my', 'to', 'a', 'an', 'for', 'at', 'as', 'is', 'it', 'me', 'of',
    'reminder', 'reminders', 'task', 'complete', 'completed', 'mark', 'done',
    'finished', 'finish', 'check', 'off', 'delete', 'remove', 'cancel', 'make',
    'daily', 'every', 'day', 'repeat', 'please', 'i',
  ]);
  const queryTokens = query
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !stopWords.has(t));

  if (queryTokens.length === 0) return undefined;

  let bestMatch: ReminderItem | undefined;
  let bestScore = 0;

  for (const r of pool) {
    const titleTokens = r.title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !stopWords.has(t));
    if (titleTokens.length === 0) continue;

    let overlap = 0;
    for (const qt of queryTokens) {
      if (titleTokens.some((tt) => tt === qt || tt.startsWith(qt) || qt.startsWith(tt))) {
        overlap++;
      }
    }
    if (overlap > bestScore) {
      bestScore = overlap;
      bestMatch = r;
    }
  }

  return bestScore > 0 ? bestMatch : undefined;
}

// Helper: Parse time expression (explicit clock time OR relative "in X minutes/hours")
function parseTimeExpression(query: string, defaultTime = '08:00 PM'): {
  formattedTime: string;
  hasExplicitTime: boolean;
} {
  // Relative: "in 15 minutes", "in 2 hours"
  const relMatch = query.match(/\bin\s+(\d{1,2})\s*(minutes?|mins?|hours?|hrs?)\b/i);
  if (relMatch) {
    const amount = parseInt(relMatch[1], 10);
    const isHours = /^h/i.test(relMatch[2]);
    const target = new Date(Date.now() + amount * (isHours ? 60 : 1) * 60_000);
    const hours = target.getHours();
    const mins = target.getMinutes();
    const isPM = hours >= 12;
    const h12 = hours % 12 === 0 ? 12 : hours % 12;
    const formatted = `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${isPM ? 'PM' : 'AM'}`;
    return { formattedTime: formatted, hasExplicitTime: true };
  }

  // Explicit: "8:00 p.m.", "8 pm", "10:30 AM", "at 7"
  const timeMatch = query.match(/(?:at|for|by)?\s*(\d{1,2}(?::\d{2})?)\s*(am|pm|a\.m\.|p\.m\.)\b/i);
  if (timeMatch) {
    let rawHourMin = timeMatch[1];
    const isPM = /pm|p\.m\./i.test(timeMatch[2]);
    if (!rawHourMin.includes(':')) rawHourMin = `${rawHourMin}:00`;
    const [hStr, mStr] = rawHourMin.split(':');
    const hNum = Math.min(Math.max(parseInt(hStr, 10), 1), 12);
    const formatted = `${String(hNum).padStart(2, '0')}:${mStr} ${isPM ? 'PM' : 'AM'}`;
    return { formattedTime: formatted, hasExplicitTime: true };
  }

  // Named time of day fallback
  if (/\b(?:noon|midday)\b/i.test(query)) return { formattedTime: '12:00 PM', hasExplicitTime: true };
  if (/\b(?:midnight)\b/i.test(query)) return { formattedTime: '12:00 AM', hasExplicitTime: true };
  if (/\b(?:morning|breakfast)\b/i.test(query)) return { formattedTime: '08:00 AM', hasExplicitTime: false };
  if (/\b(?:afternoon|lunch)\b/i.test(query)) return { formattedTime: '02:00 PM', hasExplicitTime: false };
  if (/\b(?:evening|dinner)\b/i.test(query)) return { formattedTime: '06:00 PM', hasExplicitTime: false };
  if (/\b(?:night|bedtime|tonight)\b/i.test(query)) return { formattedTime: '09:00 PM', hasExplicitTime: false };

  return { formattedTime: defaultTime, hasExplicitTime: false };
}

// Room definitions — IMPORTANT: hallway MUST precede living so "hallway" never matches "hall"
const ROOM_DEFINITIONS: Array<{
  key: 'bedroom' | 'bathroom' | 'kitchen' | 'hallway' | 'living';
  label: string;
  patterns: RegExp[];
}> = [
  {
    key: 'hallway',
    label: 'hallway',
    patterns: [/\bhallway\b/i, /\bcorridor\b/i, /\bpassage\b/i, /\bentryway\b/i, /\bentry\b/i],
  },
  {
    key: 'bedroom',
    label: 'bedroom',
    patterns: [/\bbedroom\b/i, /\bbed\s*room\b/i, /\bsleeping\s+room\b/i, /\bmaster\s+room\b/i],
  },
  {
    key: 'bathroom',
    label: 'bathroom',
    patterns: [/\bbathroom\b/i, /\bbath\s*room\b/i, /\bwashroom\b/i, /\btoilet\b/i, /\brestroom\b/i],
  },
  {
    key: 'kitchen',
    label: 'kitchen',
    patterns: [/\bkitchen\b/i, /\bcooking\b/i],
  },
  {
    key: 'living',
    label: 'living room',
    patterns: [/\bliving\s*room\b/i, /\bliving\b/i, /\blounge\b/i, /\bcouch\b/i, /\bhall\b/i],
  },
];

function matchRoom(query: string) {
  return ROOM_DEFINITIONS.find((room) => room.patterns.some((re) => re.test(query)));
}

function parseSingleVoiceCommand(
  rawTranscript: string,
  context: VoiceParserContext
): VoiceActionResult {
  const query = rawTranscript.trim().toLowerCase();
  const seniorName = context.currentUser?.name?.split(' ')[0] || 'there';

  // -1. MULTI-TURN CLARIFICATION / FOLLOW-UP HANDLING (Offline parity with Gemini conversation memory)
  const history = context.conversationHistory || [];
  const lastModelMsg = [...history].reverse().find((m) => m.role === 'model');
  const lastModelLower = (lastModelMsg?.text || '').toLowerCase();

  if (lastModelLower) {
    // Follow-up A: Answering "Which pill did you mistakenly mark as taken?"
    if (
      lastModelLower.includes('which pill') ||
      lastModelLower.includes('mistakenly mark') ||
      (lastModelLower.includes('unmark') && lastModelLower.includes('?'))
    ) {
      const takenMeds = context.medications.filter((m) => m.takenToday);
      if (/\b(?:all|both|every|everything)\b/i.test(query) && takenMeds.length > 0) {
        return {
          intent: 'medication',
          responseText: `Understood, ${seniorName}. I have unmarked all ${takenMeds.length} medications as taken. They are now back to pending.`,
          actionPayload: {
            medicationAction: {
              medicationIds: takenMeds.map((m) => m.id),
              markTaken: false,
            },
            openScreen: 'medications',
          },
        };
      }
      const named = findMentionedMedication(query, takenMeds);
      const ordinalMed =
        /\b(?:first|1st|one)\b/i.test(query)
          ? takenMeds[0]
          : /\b(?:second|2nd|two)\b/i.test(query)
          ? takenMeds[1]
          : /\b(?:third|3rd|three)\b/i.test(query)
          ? takenMeds[2]
          : undefined;
      const resolved = named || ordinalMed;
      if (resolved) {
        return {
          intent: 'medication',
          responseText: `Understood, ${seniorName}. I have unmarked your ${resolved.name} as taken. It is now marked as pending.`,
          actionPayload: {
            medicationAction: { medicationId: resolved.id, markTaken: false },
            openScreen: 'medications',
          },
        };
      }
    }

    // Follow-up B: Answering "Which medication did you take?"
    if (
      lastModelLower.includes('which medication did you take') ||
      (lastModelLower.includes('which') && lastModelLower.includes('pending'))
    ) {
      const pendingMeds = context.medications.filter((m) => !m.takenToday);
      if (/\b(?:all|both|every|everything)\b/i.test(query) && pendingMeds.length > 0) {
        return {
          intent: 'medication',
          responseText: `Great job, ${seniorName}! I have marked all ${pendingMeds.length} pending medications as taken.`,
          actionPayload: {
            medicationAction: {
              medicationIds: pendingMeds.map((m) => m.id),
              markTaken: true,
            },
            openScreen: 'medications',
          },
        };
      }
      const named = findMentionedMedication(query, pendingMeds);
      const ordinalMed =
        /\b(?:first|1st|one)\b/i.test(query)
          ? pendingMeds[0]
          : /\b(?:second|2nd|two)\b/i.test(query)
          ? pendingMeds[1]
          : /\b(?:third|3rd|three)\b/i.test(query)
          ? pendingMeds[2]
          : undefined;
      const resolved = named || ordinalMed;
      if (resolved) {
        return {
          intent: 'medication',
          responseText: `Great job, ${seniorName}! I marked your ${resolved.name} as taken. Your caregiver will be notified.`,
          actionPayload: {
            medicationAction: { medicationId: resolved.id, markTaken: true },
            openScreen: 'medications',
          },
        };
      }
    }

    // Follow-up C: "Make it daily" / "Every day" / "Repeat daily" right after setting a reminder
    if (
      (lastModelLower.includes('reminder') || /\b(?:make\s+it|repeat\s+it|set\s+it)\b/i.test(query)) &&
      /^(?:make\s+(?:it|that|this)\s+)?(?:daily|every\s*day|everyday|each\s*day|repeat(?:\s+it)?(?:\s+daily|\s+every\s*day)?|recurring)(?:\s+please)?[.!?]*$/i.test(
        query
      )
    ) {
      const latestTodayRem =
        [...context.reminders].reverse().find((r) => !r.completed && r.scheduleType !== 'daily') ||
        context.reminders[context.reminders.length - 1];
      if (latestTodayRem) {
        return {
          intent: 'reminder',
          responseText: `Done, ${seniorName}! I updated "${latestTodayRem.title}" at ${latestTodayRem.time} to repeat every day.`,
          actionPayload: {
            editReminderAction: {
              reminderId: latestTodayRem.id,
              updates: { scheduleType: 'daily', dateLabel: 'Daily' },
            },
            openScreen: 'reminders',
          },
        };
      }
    }
  }

  // 0. EXPLICIT PAGE / SCREEN NAVIGATION
  const navMatch = parseNavigationIntent(rawTranscript, context.role);
  if (navMatch) {
    return {
      intent: navMatch.screen === 'camera' ? 'camera' : 'navigation',
      responseText: navMatch.responseText,
      actionPayload: { openScreen: navMatch.screen },
    };
  }

  // 1. EMERGENCY & FALL COMMANDS (Highest Priority for safety)
  if (
    query.includes('emergency') ||
    query.includes('sos') ||
    query.includes('fell down') ||
    query.includes('i fell') ||
    query.includes('fallen') ||
    query.includes('help me') ||
    query.includes('i had a fall') ||
    query.includes('i hurt myself') ||
    query.includes('call for help') ||
    query.includes('call caretaker') ||
    query.includes('call caregiver') ||
    query.includes('call 911') ||
    query.includes('call doctor') ||
    query.includes('send ambulance')
  ) {
    return {
      intent: query.includes('fell') || query.includes('fall') ? 'fall' : 'emergency',
      responseText:
        'Emergency alert activated! Contacting your caregiver and emergency contacts right now. Stay calm, help is on the way.',
      actionPayload: {
        emergencyTrigger: true,
        openScreen: 'emergency',
      },
    };
  }

  // 1.5 NEXT MORNING / NEXT DAY ADVANCE COMMANDS
  if (
    query.includes('next morning') ||
    query.includes('advance to next morning') ||
    query.includes('advance day') ||
    query.includes('simulate next day') ||
    query.includes('next day') ||
    query.includes('reset for tomorrow') ||
    query.includes('reset medications') ||
    query.includes('start next day') ||
    query.includes('wake up tomorrow') ||
    query.includes('tomorrow morning')
  ) {
    return {
      intent: 'status_query',
      responseText: `Good morning ${seniorName}! Advancing to the next morning. All medications have been reset to not taken, completed single-day reminders are cleared, and uncompleted tasks remain pending.`,
      actionPayload: {
        advanceDay: true,
      },
    };
  }

  // 2. MEDICATIONS & PILLS
  const mentionedMed = findMentionedMedication(query, context.medications);
  const mentionsMedication =
    /\b(?:pills?|medications?|medicines?|meds|tablets?|prescriptions?)\b/i.test(query) ||
    Boolean(mentionedMed);

  // 2.0 Medication status inquiry
  const isMedicationInquiry =
    mentionsMedication &&
    (isQuestionOrInquiry(query) ||
      /\b(?:did\s+i|have\s+i|do\s+i|should\s+i|what|which|when|check|status|next\s+(?:pill|med|medication|medicine)|left\s+to\s+take|remaining)\b/i.test(
        query
      ) ||
      query.endsWith('?'));

  if (isMedicationInquiry) {
    const taken = context.medications.filter((m) => m.takenToday);
    const untaken = context.medications.filter((m) => !m.takenToday);

    if (mentionedMed) {
      if (mentionedMed.takenToday) {
        return {
          intent: 'medication',
          responseText: `Yes, ${seniorName}! You already took your ${mentionedMed.name} ${
            mentionedMed.takenAt ? `at ${mentionedMed.takenAt}` : 'earlier today'
          }. You do not need to take it again.`,
          actionPayload: { openScreen: 'medications' },
        };
      }
      return {
        intent: 'medication',
        responseText: `No, ${seniorName}. You have not taken your ${mentionedMed.name} yet. It is scheduled for ${mentionedMed.timing}.`,
        actionPayload: { openScreen: 'medications' },
      };
    }

    const isMorningQuery = query.includes('morning') || query.includes('breakfast');
    const isAfternoonQuery = query.includes('afternoon') || query.includes('lunch');
    const isEveningQuery =
      query.includes('evening') || query.includes('dinner') || query.includes('night');

    if (isMorningQuery) {
      const morningMeds = context.medications.filter((m) =>
        /morning|breakfast|8:00|am/i.test(m.timing)
      );
      const morningUntaken = morningMeds.filter((m) => !m.takenToday);
      const morningTaken = morningMeds.filter((m) => m.takenToday);

      if (morningMeds.length > 0 && morningUntaken.length === 0) {
        const otherPending = context.medications.filter((m) => !m.takenToday);
        const nextNote =
          otherPending.length > 0
            ? ` Your next pill is ${otherPending[0].name} scheduled for ${otherPending[0].timing}.`
            : ' All medications for today are completed!';
        return {
          intent: 'medication',
          responseText: `Yes, ${seniorName}! You have already taken your morning medication (${morningTaken
            .map((m) => m.name)
            .join(', ')}).${nextNote}`,
          actionPayload: { openScreen: 'medications' },
        };
      } else if (morningUntaken.length > 0) {
        return {
          intent: 'medication',
          responseText: `No, ${seniorName}. You have not taken your morning pills yet. You still need to take: ${morningUntaken
            .map((m) => `${m.name} (${m.dosage})`)
            .join(', ')}.`,
          actionPayload: { openScreen: 'medications' },
        };
      }
    }

    if (isAfternoonQuery) {
      const afternoonMeds = context.medications.filter((m) =>
        /afternoon|lunch|1:00|12:00|2:00/i.test(m.timing)
      );
      const afternoonUntaken = afternoonMeds.filter((m) => !m.takenToday);
      if (afternoonMeds.length > 0 && afternoonUntaken.length === 0) {
        return {
          intent: 'medication',
          responseText: 'Yes, your afternoon medication has already been taken today.',
          actionPayload: { openScreen: 'medications' },
        };
      } else if (afternoonUntaken.length > 0) {
        return {
          intent: 'medication',
          responseText: `No, ${seniorName}. You have not taken your afternoon medication yet. ${afternoonUntaken
            .map((m) => `${m.name} (${m.timing})`)
            .join(', ')} is still pending.`,
          actionPayload: { openScreen: 'medications' },
        };
      }
    }

    if (isEveningQuery) {
      const eveningMeds = context.medications.filter((m) =>
        /evening|dinner|night|7:00|8:00\s*pm|9:00\s*pm/i.test(m.timing)
      );
      const eveningUntaken = eveningMeds.filter((m) => !m.takenToday);
      if (eveningMeds.length > 0 && eveningUntaken.length === 0) {
        return {
          intent: 'medication',
          responseText: `Yes, ${seniorName}, your evening medication was already taken.`,
          actionPayload: { openScreen: 'medications' },
        };
      } else if (eveningUntaken.length > 0) {
        return {
          intent: 'medication',
          responseText: `No, ${seniorName}. You have not taken your evening medication yet. You still need to take ${eveningUntaken
            .map((m) => m.name)
            .join(', ')}.`,
          actionPayload: { openScreen: 'medications' },
        };
      }
    }

    if (untaken.length === 0) {
      return {
        intent: 'medication',
        responseText: `Yes, ${seniorName}! You have taken all your scheduled medications for today (${taken
          .map((m) => m.name)
          .join(', ')}). You are all up to date!`,
        actionPayload: { openScreen: 'medications' },
      };
    } else if (taken.length === 0) {
      return {
        intent: 'medication',
        responseText: `No, ${seniorName}. You have not taken your pills yet today. You have ${untaken.length} medications pending: ${untaken
          .map((m) => `${m.name} scheduled for ${m.timing}`)
          .join(', ')}.`,
        actionPayload: { openScreen: 'medications' },
      };
    } else {
      const takenSummary = taken
        .map((m) => `${m.name}${m.takenAt ? ` at ${m.takenAt}` : ''}`)
        .join(', ');
      const pendingSummary = untaken.map((m) => `${m.name} (${m.timing})`).join(', ');
      return {
        intent: 'medication',
        responseText: `You took ${takenSummary}. You still have not taken ${pendingSummary}.`,
        actionPayload: { openScreen: 'medications' },
      };
    }
  }

  // 2.A. UNMARK / MISTAKE / NEGATION ACTIONS
  const isMedicationUnmarkOrMistake =
    (mentionsMedication || /\b(?:it|marked)\b/i.test(query)) &&
    /\b(?:unmark|un-mark|mistake|accident|accidentally|wrong|didn't\s+take|did\s+not\s+take|haven't\s+taken|have\s+not\s+taken|not\s+taken|didn't\s+swallow|did\s+not\s+swallow|didn't\s+drink|did\s+not\s+drink|never\s+took|undo|reset|cancel\s+taken)\b/i.test(
      query
    );

  if (isMedicationUnmarkOrMistake) {
    if (mentionedMed) {
      if (mentionedMed.takenToday) {
        return {
          intent: 'medication',
          responseText: `Understood, ${seniorName}. I have unmarked your ${mentionedMed.name} as taken. It is now marked as pending, and your caregiver has been updated.`,
          actionPayload: {
            medicationAction: { medicationId: mentionedMed.id, markTaken: false },
            openScreen: 'medications',
          },
        };
      }
      return {
        intent: 'medication',
        responseText: `${mentionedMed.name} is already marked as not taken, ${seniorName}. It remains pending on your schedule.`,
        actionPayload: { openScreen: 'medications' },
      };
    }

    const takenMeds = context.medications.filter((m) => m.takenToday);
    if (takenMeds.length === 0) {
      return {
        intent: 'medication',
        responseText: `Don't worry, ${seniorName}. None of your medications are currently marked as taken. All of them are pending on your schedule.`,
        actionPayload: { openScreen: 'medications' },
      };
    }
    if (/\ball\b/i.test(query) || takenMeds.length === 1) {
      if (takenMeds.length === 1) {
        const single = takenMeds[0];
        return {
          intent: 'medication',
          responseText: `Understood, ${seniorName}. I have unmarked your ${single.name} as taken. It is now marked as pending.`,
          actionPayload: {
            medicationAction: { medicationId: single.id, markTaken: false },
            openScreen: 'medications',
          },
        };
      }
      return {
        intent: 'medication',
        responseText: `Understood, ${seniorName}. I have unmarked all ${takenMeds.length} taken medications back to pending.`,
        actionPayload: {
          medicationAction: {
            medicationIds: takenMeds.map((m) => m.id),
            markTaken: false,
          },
          openScreen: 'medications',
        },
      };
    }

    const takenNames = takenMeds.map((m) => m.name).join(' and ');
    return {
      intent: 'medication',
      clarificationNeeded: true,
      responseText: `Which pill did you mistakenly mark as taken, ${seniorName}? You currently have ${takenNames} marked as taken today.`,
      actionPayload: { openScreen: 'medications' },
    };
  }

  // 2.B. DELETE MEDICATION
  if (
    mentionsMedication &&
    /\b(?:delete|remove)\b/i.test(query) &&
    mentionedMed
  ) {
    return {
      intent: 'medication',
      responseText: `I have removed ${mentionedMed.name} from your medication list, ${seniorName}.`,
      actionPayload: {
        deleteMedicationAction: { medicationId: mentionedMed.id, name: mentionedMed.name },
        openScreen: 'medications',
      },
    };
  }

  // 2.C. EDIT / CHANGE MEDICATION SCHEDULE OR TIME
  const isMedicationEdit =
    mentionsMedication &&
    /\b(?:change\s+time|change\s+schedule|edit\s+time|edit\s+medication|edit\s+medicine|change\s+medication|reschedule|update\s+time|modify\s+time|change\s+pill)\b/i.test(
      query
    );

  if (isMedicationEdit) {
    if (mentionedMed) {
      return {
        intent: 'medication',
        responseText: `Opening your medication schedule, ${seniorName}. Tap the Edit button on ${mentionedMed.name} to change the scheduled time, dosage, or instructions.`,
        actionPayload: { openScreen: 'medications' },
      };
    }
    return {
      intent: 'medication',
      responseText: `Opening your medication schedule, ${seniorName}. You can tap the Edit button on any medication card to adjust the scheduled time, dosage, or instructions.`,
      actionPayload: { openScreen: 'medications' },
    };
  }

  // 2.D. ADD MEDICATION TO LIST OR SCHEDULE
  const isAddMedication =
    /\badd\b.*(?:medication|medicine|pill|prescription)/i.test(query) ||
    /(?:to|into|on).*(?:medication|medicine|pill)\s*(?:list|schedule)/i.test(query) ||
    /\b(?:new|add)\s+(?:a\s+)?(?:medication|medicine|pill|prescription)\b/i.test(query);

  if (isAddMedication) {
    const timeMatch = query.match(/(?:at|for|by)?\s*(\d{1,2}(?::\d{2})?)\s*(am|pm|a\.m\.|p\.m\.)/i);
    let parsedTiming = '08:00 AM (Morning)';
    if (timeMatch) {
      let rawHourMin = timeMatch[1];
      const isPM = /pm|p\.m\./i.test(timeMatch[2]);
      if (!rawHourMin.includes(':')) rawHourMin = `${rawHourMin}:00`;
      const [hStr, mStr] = rawHourMin.split(':');
      const formatted = `${String(parseInt(hStr, 10)).padStart(2, '0')}:${mStr} ${isPM ? 'PM' : 'AM'}`;
      parsedTiming = `${formatted} (${isPM ? 'Evening' : 'Morning'})`;
    }

    const doseMatch = query.match(/(\d+\s*(?:mg|mcg|ml|iu|tablets?|pills?|capsules?))/i);
    const parsedDosage = doseMatch ? doseMatch[1] : 'Prescribed dose';

    let cleanName = query
      .replace(
        /add (?:a )?(?:new )?(?:medicine|medication|pill|prescription) (?:called |named )?(?:to my medication list|to my medicine list|to my medications|to my medicines|to medication list|to medicine list|for me)?/gi,
        ''
      )
      .replace(
        /(?:to my medication list|to my medicine list|to my medications|to my medicines|to medication list|to medicine list|to my pills)/gi,
        ''
      )
      .replace(/add (?:a )?(?:new )?/gi, '')
      .replace(/(?:at|for|by)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)/gi, '')
      .replace(/(\d+\s*(?:mg|mcg|ml|iu|tablets?|pills?|capsules?))/gi, '')
      .replace(/\b(?:daily|every day|every morning|every night|tonight|today|tomorrow|called|named)\b/gi, '')
      .replace(/\bplease\b/gi, '')
      .trim();

    cleanName = cleanName.replace(/^(?:a |an |the )/i, '').replace(/[.,!]+$/, '').trim();
    if (cleanName.length < 2 || /^(?:medicine|medication|pill)$/i.test(cleanName)) {
      cleanName = 'New Medication';
    } else {
      cleanName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
    }

    return {
      intent: 'medication',
      responseText: `I have added ${cleanName} to your medication list, ${seniorName}.`,
      actionPayload: {
        addMedicationAction: {
          name: cleanName,
          dosage: parsedDosage,
          timing: parsedTiming,
          frequency: 'Daily',
          instructions: 'Take with water',
        },
        openScreen: 'medications',
      },
    };
  }

  // 2.E. AFFIRMATIVE MEDICATION TAKEN ACTION
  const hasNegativeKeyword =
    /\b(?:unmark|un-mark|not|didn't|did\s+not|haven't|have\s+not|mistake|accident|wrong|never|undo|cancel|change|edit|delete|remove)\b/i.test(
      query
    );

  const isMedicationAffirmation =
    !isMedicationInquiry &&
    !isMedicationUnmarkOrMistake &&
    !isMedicationEdit &&
    !isAddMedication &&
    !hasNegativeKeyword &&
    mentionsMedication &&
    /\b(?:took|have\s+taken|just\s+took|already\s+took|drank|swallowed|finished|done\s+with|mark(?:ed)?\s+(?:[\w\s]{0,25}\s+)?(?:as\s+)?taken|taken\s+today)\b/i.test(
      query
    );

  if (isMedicationAffirmation) {
    if (mentionedMed) {
      if (mentionedMed.takenToday) {
        return {
          intent: 'medication',
          responseText: `${mentionedMed.name} was already marked as taken ${
            mentionedMed.takenAt ? `at ${mentionedMed.takenAt}` : 'earlier today'
          }. You are good to go!`,
          actionPayload: { openScreen: 'medications' },
        };
      }
      return {
        intent: 'medication',
        responseText: `Great job, ${seniorName}! I marked your ${mentionedMed.name} as taken. Your caregiver will be notified.`,
        actionPayload: {
          medicationAction: { medicationId: mentionedMed.id, markTaken: true },
          openScreen: 'medications',
        },
      };
    }

    const untakenMeds = context.medications.filter((m) => !m.takenToday);
    if (untakenMeds.length === 0) {
      return {
        intent: 'medication',
        responseText: `All your medications for today have already been marked as taken! You are in great shape, ${seniorName}.`,
        actionPayload: { openScreen: 'medications' },
      };
    }

    // Check time-of-day group (e.g. "I took my morning pills") or "all pills"
    if (/\b(?:all|every|both)\b/i.test(query)) {
      return {
        intent: 'medication',
        responseText: `Great job, ${seniorName}! I have marked all ${untakenMeds.length} pending medications as taken. Your caregiver has been notified.`,
        actionPayload: {
          medicationAction: {
            medicationIds: untakenMeds.map((m) => m.id),
            markTaken: true,
          },
          openScreen: 'medications',
        },
      };
    }

    if (/\b(?:morning|breakfast)\b/i.test(query)) {
      const morningPending = untakenMeds.filter((m) => /morning|breakfast|am/i.test(m.timing));
      if (morningPending.length > 0) {
        return {
          intent: 'medication',
          responseText: `Great job, ${seniorName}! I marked your morning medication (${morningPending
            .map((m) => m.name)
            .join(', ')}) as taken.`,
          actionPayload: {
            medicationAction: {
              medicationIds: morningPending.map((m) => m.id),
              markTaken: true,
            },
            openScreen: 'medications',
          },
        };
      }
    }

    if (/\b(?:evening|dinner|night)\b/i.test(query)) {
      const eveningPending = untakenMeds.filter((m) => /evening|dinner|night|pm/i.test(m.timing));
      if (eveningPending.length > 0) {
        return {
          intent: 'medication',
          responseText: `Great job, ${seniorName}! I marked your evening medication (${eveningPending
            .map((m) => m.name)
            .join(', ')}) as taken.`,
          actionPayload: {
            medicationAction: {
              medicationIds: eveningPending.map((m) => m.id),
              markTaken: true,
            },
            openScreen: 'medications',
          },
        };
      }
    }

    if (untakenMeds.length === 1) {
      const singleMed = untakenMeds[0];
      return {
        intent: 'medication',
        responseText: `Great job, ${seniorName}! I marked your ${singleMed.name} as taken. Your caregiver will be updated.`,
        actionPayload: {
          medicationAction: { medicationId: singleMed.id, markTaken: true },
          openScreen: 'medications',
        },
      };
    }

    const pendingNames = untakenMeds.map((m) => m.name).join(' and ');
    return {
      intent: 'medication',
      clarificationNeeded: true,
      responseText: `Which medication did you take, ${seniorName}? You have ${pendingNames} pending on your schedule.`,
      actionPayload: { openScreen: 'medications' },
    };
  }

  // 3. LIGHTS STATUS INQUIRIES
  const mentionsLights = /\b(?:lights?|lamps?|lighting)\b/i.test(query);
  const matchedRoom = matchRoom(query);

  const isLightInquiry =
    mentionsLights &&
    (isQuestionOrInquiry(query) ||
      /\b(?:are\s+the|is\s+the|did\s+i\s+leave|which|status)\b/i.test(query) ||
      query.endsWith('?'));

  if (isLightInquiry) {
    if (matchedRoom) {
      const roomLight = context.lights.find((l) => l.roomKey === matchedRoom.key);
      const isCurrentlyOn = roomLight?.isOn;
      return {
        intent: 'status_query',
        responseText: `The ${matchedRoom.label} light is currently turned ${isCurrentlyOn ? `ON at ${roomLight?.brightness ?? 100} percent` : 'OFF'}.`,
        actionPayload: { openScreen: 'appliances' },
      };
    }

    const onLights = context.lights.filter((l) => l.isOn);
    if (onLights.length === 0) {
      return {
        intent: 'status_query',
        responseText: 'All lights throughout the house are currently turned OFF.',
        actionPayload: { openScreen: 'appliances' },
      };
    }
    const names = onLights.map((l) => l.name).join(', ');
    return {
      intent: 'status_query',
      responseText: `Currently, ${onLights.length} ${onLights.length === 1 ? 'light is' : 'lights are'} turned ON: ${names}.`,
      actionPayload: { openScreen: 'appliances' },
    };
  }

  // 4. LIGHTS CONTROLS (Full parity: all lights, room lights, split verbs, relative dim/brighten, explicit %)
  const mentionsAllLights =
    /\b(?:all\s+(?:the\s+)?lights?|every\s+light|whole\s+house\s+lights?|house\s+lights?)\b/i.test(
      query
    );
  const mentionsBrightnessWord =
    /\b(?:intensity|brightness|dim|dimmer|brighten|brighter|percent|half\s+brightness|full\s+brightness)\b/i.test(
      query
    ) || /%/.test(query);

  const extractBrightness = (): number | undefined => {
    if (/\bfull\s+brightness|max\s+brightness|maximum\s+brightness\b/i.test(query)) return 100;
    if (/\bhalf\s+brightness\b/i.test(query)) return 50;
    const match = query.match(/\b(\d{1,3})\s*(?:%|percent)\b/i) ||
      (mentionsBrightnessWord ? query.match(/\b(\d{1,3})\b/) : null);
    if (match) {
      const val = parseInt(match[1], 10);
      if (!Number.isNaN(val) && val >= 1 && val <= 100) {
        return Math.max(10, Math.min(100, val));
      }
    }
    return undefined;
  };

  const isLightOffVerb = /\b(?:off|shut|kill|dark|out)\b/i.test(query);
  const isLightOnVerb = /\b(?:on|light\s+up|enable)\b/i.test(query);
  const isDimVerb = /\b(?:dim|dimmer|lower\s+brightness|turn\s+down)\b/i.test(query);
  const isBrightenVerb = /\b(?:brighten|brighter|raise\s+brightness|increase\s+brightness|turn\s+up)\b/i.test(query);
  const isToggleVerb = /\btoggle\b/i.test(query);

  // 4.A Master all lights controls (on / off / brightness)
  if (mentionsAllLights) {
    const requestedBrightness = extractBrightness();
    if (requestedBrightness !== undefined) {
      return {
        intent: 'light_control',
        responseText: `I have set all lights to ${requestedBrightness} percent brightness, ${seniorName}.`,
        actionPayload: {
          allLightsAction: { turnOn: true, brightness: requestedBrightness },
        },
      };
    }
    if (isDimVerb) {
      return {
        intent: 'light_control',
        responseText: `Dimming all the lights to 40 percent for you, ${seniorName}.`,
        actionPayload: {
          allLightsAction: { turnOn: true, brightness: 40 },
        },
      };
    }
    if (isBrightenVerb) {
      return {
        intent: 'light_control',
        responseText: `Brightening all the lights to 100 percent for you, ${seniorName}.`,
        actionPayload: {
          allLightsAction: { turnOn: true, brightness: 100 },
        },
      };
    }
    if (isLightOffVerb) {
      return {
        intent: 'light_control',
        responseText: `Turning off all house lights for you, ${seniorName}. Sleep well.`,
        actionPayload: {
          allLightsAction: { turnOn: false },
        },
      };
    }
    if (isLightOnVerb) {
      return {
        intent: 'light_control',
        responseText: 'Turning on all the lights in the house.',
        actionPayload: {
          allLightsAction: { turnOn: true },
        },
      };
    }
  }

  // 4.B Specific room light controls (handles split verbs like "turn the bedroom light off" and relative dim/brighten!)
  if (matchedRoom && (mentionsLights || mentionsBrightnessWord || isLightOffVerb || isLightOnVerb || isToggleVerb)) {
    // Avoid hijacking AC commands that happen to mention living room (e.g., "set AC in living room to 72")
    const isClearlyAC = /\b(?:ac|a\/c|air\s*condition|thermostat|temperature|temp|degrees|cool\s+mode|heat\s+mode|eco\s+mode|fan)\b/i.test(
      query
    );
    if (!isClearlyAC) {
      const currentRoomLight = context.lights.find((l) => l.roomKey === matchedRoom.key);
      const requestedBrightness = extractBrightness();

      if (requestedBrightness !== undefined) {
        return {
          intent: 'light_control',
          responseText: `I have adjusted your ${matchedRoom.label} light brightness to ${requestedBrightness} percent, ${seniorName}.`,
          actionPayload: {
            lightAction: { roomKey: matchedRoom.key, turnOn: true, brightness: requestedBrightness },
          },
        };
      }

      if (isDimVerb) {
        const currentB = currentRoomLight?.brightness ?? 80;
        const nextB = Math.max(15, currentB - 25);
        return {
          intent: 'light_control',
          responseText: `Dimming the ${matchedRoom.label} light to ${nextB} percent, ${seniorName}.`,
          actionPayload: {
            lightAction: { roomKey: matchedRoom.key, turnOn: true, brightness: nextB },
          },
        };
      }

      if (isBrightenVerb) {
        const currentB = currentRoomLight?.isOn ? currentRoomLight.brightness : 50;
        const nextB = Math.min(100, currentB + 25);
        return {
          intent: 'light_control',
          responseText: `Brightening the ${matchedRoom.label} light to ${nextB} percent, ${seniorName}.`,
          actionPayload: {
            lightAction: { roomKey: matchedRoom.key, turnOn: true, brightness: nextB },
          },
        };
      }

      if (isToggleVerb) {
        const nextOn = !(currentRoomLight?.isOn ?? false);
        return {
          intent: 'light_control',
          responseText: `I have turned ${nextOn ? 'on' : 'off'} the ${matchedRoom.label} light for you.`,
          actionPayload: {
            lightAction: { roomKey: matchedRoom.key, turnOn: nextOn },
          },
        };
      }

      if (isLightOffVerb) {
        return {
          intent: 'light_control',
          responseText: `I have turned off the ${matchedRoom.label} light for you.`,
          actionPayload: {
            lightAction: { roomKey: matchedRoom.key, turnOn: false },
          },
        };
      }

      if (isLightOnVerb || mentionsLights) {
        return {
          intent: 'light_control',
          responseText: `Turning on the ${matchedRoom.label} light right away.`,
          actionPayload: {
            lightAction: { roomKey: matchedRoom.key, turnOn: true },
          },
        };
      }
    }
  }

  // 4.C General lights controls without a specific room ("turn the lights off", "lights out", "dim the lights", "set brightness to 60%")
  if (mentionsLights || mentionsBrightnessWord) {
    const requestedBrightness = extractBrightness();
    if (requestedBrightness !== undefined) {
      return {
        intent: 'light_control',
        responseText: `Setting your lights brightness to ${requestedBrightness} percent, ${seniorName}.`,
        actionPayload: {
          allLightsAction: { turnOn: true, brightness: requestedBrightness },
        },
      };
    }
    if (isDimVerb) {
      return {
        intent: 'light_control',
        responseText: `Dimming the lights to 40 percent for you, ${seniorName}.`,
        actionPayload: {
          allLightsAction: { turnOn: true, brightness: 40 },
        },
      };
    }
    if (isBrightenVerb) {
      return {
        intent: 'light_control',
        responseText: `Brightening the lights to 100 percent for you, ${seniorName}.`,
        actionPayload: {
          allLightsAction: { turnOn: true, brightness: 100 },
        },
      };
    }
    if (mentionsLights && isLightOffVerb) {
      return {
        intent: 'light_control',
        responseText: 'Turning off the lights for you.',
        actionPayload: {
          allLightsAction: { turnOn: false },
        },
      };
    }
    if (mentionsLights && isLightOnVerb) {
      return {
        intent: 'light_control',
        responseText: 'Turning on all the lights for you.',
        actionPayload: {
          allLightsAction: { turnOn: true },
        },
      };
    }
  }

  // 5. AIR CONDITIONER (AC) & TEMPERATURE CONTROLS & INQUIRIES (60°F – 90°F safe limit)
  const mentionsAC =
    /\b(?:ac|a\/c|air\s*conditioner|air\s*conditioning|thermostat|heater|heating|cooling|climate)\b/i.test(
      query
    );
  const mentionsTemp =
    /\b(?:temperature|temp|degrees?|deg)\b/i.test(query);

  const isACInquiry =
    (mentionsAC || mentionsTemp) &&
    !query.includes('outside') &&
    !query.includes('weather') &&
    (isQuestionOrInquiry(query) ||
      /\b(?:what\s+is|what'?s|is\s+the|check|status)\b/i.test(query) ||
      query.endsWith('?'));

  if (isACInquiry) {
    const status = context.ac.power
      ? `The air conditioner is currently ON in ${context.ac.mode} mode, set to ${context.ac.targetTemp} degrees Fahrenheit with the fan on ${context.ac.fan}.`
      : `The air conditioner is currently turned OFF. The target temperature is ${context.ac.targetTemp} degrees Fahrenheit.`;
    return {
      intent: 'status_query',
      responseText: status,
      actionPayload: { openScreen: 'appliances' },
    };
  }

  // 5.A AC Modes: cool / heat / eco
  if (/\b(?:eco\s+mode|energy\s+sav(?:ing|er)(?:\s+mode)?|(?:set|switch|change|put)(?:\s+the)?(?:\s+ac|\s+air\s*condition(?:er|ing)?|\s+thermostat)?\s+(?:to|on)\s+eco)\b/i.test(query) || (mentionsAC && /\beco\b/i.test(query))) {
    return {
      intent: 'ac_control',
      responseText: `Switching your air conditioner to Eco energy-saving mode, ${seniorName}.`,
      actionPayload: {
        acAction: { mode: 'eco', power: true },
      },
    };
  }

  if (/\b(?:heat\s+mode|heating\s+mode|(?:set|switch|change|put)(?:\s+the)?(?:\s+ac|\s+air\s*condition(?:er|ing)?|\s+thermostat)?\s+(?:to|on)\s+heat(?:ing)?)\b/i.test(query) || (mentionsAC && /\bheat(?:ing)?\b/i.test(query) && !/\bturn\s+off\b/i.test(query))) {
    return {
      intent: 'ac_control',
      responseText: `Switching your thermostat to Heat mode, ${seniorName}.`,
      actionPayload: {
        acAction: { mode: 'heat', power: true },
      },
    };
  }

  if (/\b(?:cool\s+mode|cooling\s+mode|(?:set|switch|change|put)(?:\s+the)?(?:\s+ac|\s+air\s*condition(?:er|ing)?|\s+thermostat)?\s+(?:to|on)\s+cool(?:ing)?)\b/i.test(query) || (mentionsAC && /\bcool(?:ing)?\b/i.test(query) && !/\bcooler|cool\s+down\b/i.test(query))) {
    return {
      intent: 'ac_control',
      responseText: `Switching your air conditioner to Cool mode, ${seniorName}.`,
      actionPayload: {
        acAction: { mode: 'cool', power: true },
      },
    };
  }

  // 5.B Fan control: "set fan to auto", "turn the fan on", "fan off"
  if (/\bfan\b/i.test(query)) {
    if (/\bauto(?:matic)?\b/i.test(query)) {
      return {
        intent: 'ac_control',
        responseText: 'Air conditioner fan mode set to Automatic.',
        actionPayload: { acAction: { fan: 'auto', power: true } },
      };
    }
    if (/\boff\b/i.test(query)) {
      return {
        intent: 'ac_control',
        responseText: 'Air conditioner fan turned off.',
        actionPayload: { acAction: { fan: 'off' } },
      };
    }
    if (/\bon\b/i.test(query)) {
      return {
        intent: 'ac_control',
        responseText: 'Air conditioner fan set to continuous On.',
        actionPayload: { acAction: { fan: 'on', power: true } },
      };
    }
  }

  // 5.C Relative temperature adjustments by N degrees ("raise temp by 3", "lower AC by 2")
  const deltaUpMatch = query.match(
    /\b(?:increase|raise|turn\s+up|bump\s+up|warm\s+up)\b.*?\bby\s+(\d{1,2})\b/i
  );
  if (deltaUpMatch) {
    const delta = parseInt(deltaUpMatch[1], 10);
    const rawTarget = context.ac.targetTemp + delta;
    const clamped = clampACTemp(rawTarget);
    const limitNote =
      rawTarget > AC_MAX_TEMP
        ? ` The maximum limit is ${AC_MAX_TEMP} degrees Fahrenheit.`
        : '';
    return {
      intent: 'ac_control',
      responseText: `Raising the temperature to ${clamped} degrees Fahrenheit.${limitNote}`,
      actionPayload: { acAction: { targetTemp: clamped, power: true } },
    };
  }

  const deltaDownMatch = query.match(
    /\b(?:decrease|lower|turn\s+down|drop|cool\s+down)\b.*?\bby\s+(\d{1,2})\b/i
  );
  if (deltaDownMatch) {
    const delta = parseInt(deltaDownMatch[1], 10);
    const rawTarget = context.ac.targetTemp - delta;
    const clamped = clampACTemp(rawTarget);
    const limitNote =
      rawTarget < AC_MIN_TEMP
        ? ` The minimum limit is ${AC_MIN_TEMP} degrees Fahrenheit.`
        : '';
    return {
      intent: 'ac_control',
      responseText: `Lowering the temperature to ${clamped} degrees Fahrenheit.${limitNote}`,
      actionPayload: { acAction: { targetTemp: clamped, power: true } },
    };
  }

  // 5.D Explicit temperature number (handles ANY number and enforces 60°F – 90°F safe limit!)
  const explicitTempMatch =
    query.match(
      /(?:temperature|temp|ac|a\/c|air\s*condition(?:er|ing)?|thermostat|make\s+it|set\s+(?:it\s+)?to)\s*(?:to|at)?\s*(\d{1,3})\b/i
    ) || query.match(/\b(\d{1,3})\s*(?:degrees?|deg|°\s*f?)\b/i);

  if (explicitTempMatch && explicitTempMatch[1] && !query.includes('outside') && !query.includes('weather')) {
    const requested = parseInt(explicitTempMatch[1], 10);
    if (!Number.isNaN(requested)) {
      if (requested < AC_MIN_TEMP) {
        return {
          intent: 'ac_control',
          responseText: `The minimum safe temperature is ${AC_MIN_TEMP} degrees Fahrenheit. I have set the air conditioner to ${AC_MIN_TEMP} degrees for you, ${seniorName}.`,
          actionPayload: {
            acAction: { targetTemp: AC_MIN_TEMP, power: true },
          },
        };
      }
      if (requested > AC_MAX_TEMP) {
        return {
          intent: 'ac_control',
          responseText: `The maximum safe temperature is ${AC_MAX_TEMP} degrees Fahrenheit. I have set the air conditioner to ${AC_MAX_TEMP} degrees for you, ${seniorName}.`,
          actionPayload: {
            acAction: { targetTemp: AC_MAX_TEMP, power: true },
          },
        };
      }
      return {
        intent: 'ac_control',
        responseText: `Setting the air conditioner temperature to ${requested} degrees Fahrenheit.`,
        actionPayload: {
          acAction: { targetTemp: requested, power: true },
        },
      };
    }
  }

  // 5.E Comfort & relative warmer/cooler adjustments (clamped to 60°F – 90°F)
  if (
    /\b(?:too\s+cold|i'?m\s+cold|it'?s\s+cold|freezing|freeze|warmer|heat\s+up|warm\s+up|turn\s+up\s+(?:the\s+)?(?:ac|a\/c|thermostat|heat|temp|temperature)|(?:increase|raise)\s+(?:the\s+)?(?:ac|a\/c|thermostat|temp|temperature))\b/i.test(
      query
    )
  ) {
    if (context.ac.targetTemp >= AC_MAX_TEMP) {
      return {
        intent: 'ac_control',
        responseText: `Your thermostat is already at the maximum limit of ${AC_MAX_TEMP} degrees Fahrenheit, ${seniorName}.`,
        actionPayload: {
          acAction: { targetTemp: AC_MAX_TEMP, power: true },
        },
      };
    }
    const newTarget = clampACTemp(context.ac.targetTemp + 2);
    return {
      intent: 'ac_control',
      responseText: `Making it warmer for you. Adjusting the temperature up to ${newTarget} degrees Fahrenheit.`,
      actionPayload: {
        acAction: { targetTemp: newTarget, power: true },
      },
    };
  }

  if (
    /\b(?:too\s+hot|i'?m\s+hot|it'?s\s+hot|sweating|cooler|colder|cool\s+down|turn\s+down\s+(?:the\s+)?(?:ac|a\/c|thermostat|temp|temperature)|(?:decrease|lower)\s+(?:the\s+)?(?:ac|a\/c|thermostat|temp|temperature))\b/i.test(
      query
    )
  ) {
    if (context.ac.targetTemp <= AC_MIN_TEMP) {
      return {
        intent: 'ac_control',
        responseText: `Your air conditioner is already at the minimum limit of ${AC_MIN_TEMP} degrees Fahrenheit, ${seniorName}.`,
        actionPayload: {
          acAction: { targetTemp: AC_MIN_TEMP, power: true },
        },
      };
    }
    const newTarget = clampACTemp(context.ac.targetTemp - 2);
    return {
      intent: 'ac_control',
      responseText: `Making it cooler for you. Adjusting the air conditioner down to ${newTarget} degrees Fahrenheit.`,
      actionPayload: {
        acAction: { targetTemp: newTarget, power: true },
      },
    };
  }

  // 5.F AC Power OFF / ON (handles split verbs: "turn the AC off", "switch off air conditioning", "AC off", "AC on")
  if (mentionsAC && /\b(?:off|shut|stop|disable|kill)\b/i.test(query)) {
    return {
      intent: 'ac_control',
      responseText: 'The air conditioner has been turned off.',
      actionPayload: {
        acAction: { power: false },
      },
    };
  }

  if (mentionsAC && /\b(?:on|start|enable|activate)\b/i.test(query)) {
    return {
      intent: 'ac_control',
      responseText: `The air conditioner is turned on and set to ${context.ac.targetTemp} degrees Fahrenheit.`,
      actionPayload: {
        acAction: { power: true },
      },
    };
  }

  // 6. REMINDERS (Status, Complete, Delete, Make Daily, Create)
  // 6.A Reminder status inquiry
  if (
    (/\b(?:what|which|check|list|any|do\s+i\s+have)\b/i.test(query) &&
      /\b(?:reminders?|tasks?|to-?do)\b/i.test(query)) ||
    query === 'my reminders'
  ) {
    const active = context.reminders.filter((r) => !r.completed);
    if (active.length === 0) {
      return {
        intent: 'reminder',
        responseText: `You have no pending reminders for today, ${seniorName}. Relax and enjoy your day.`,
        actionPayload: { openScreen: 'reminders' },
      };
    }
    const list = active.map((r) => `${r.title} at ${r.time}`).join(', ');
    return {
      intent: 'reminder',
      responseText: `You have ${active.length} pending ${active.length === 1 ? 'reminder' : 'reminders'}: ${list}.`,
      actionPayload: { openScreen: 'reminders' },
    };
  }

  // 6.B Complete / check off a reminder
  const isCompleteReminder =
    /\b(?:complete|completed|mark\s+(?:[\w\s]{1,35}\s+)?(?:as\s+)?(?:done|complete|completed|finished)|check\s+off|i\s+finished|i'?m\s+done\s+with|done\s+with)\b/i.test(
      query
    ) &&
    !mentionsMedication;

  if (isCompleteReminder) {
    const matchedRem = findMentionedReminder(query, context.reminders, true);
    if (matchedRem) {
      if (matchedRem.completed) {
        return {
          intent: 'reminder',
          responseText: `Your reminder "${matchedRem.title}" is already marked as completed, ${seniorName}.`,
          actionPayload: { openScreen: 'reminders' },
        };
      }
      return {
        intent: 'reminder',
        responseText: `Well done, ${seniorName}! I marked your reminder "${matchedRem.title}" as completed.`,
        actionPayload: {
          completeReminderAction: { reminderId: matchedRem.id, title: matchedRem.title },
          openScreen: 'reminders',
        },
      };
    }
    // If user said "complete my reminder" and there's only 1 pending reminder
    const pendingRems = context.reminders.filter((r) => !r.completed);
    if (/\breminder\b/i.test(query) && pendingRems.length === 1) {
      const onlyRem = pendingRems[0];
      return {
        intent: 'reminder',
        responseText: `Well done, ${seniorName}! I marked "${onlyRem.title}" as completed.`,
        actionPayload: {
          completeReminderAction: { reminderId: onlyRem.id, title: onlyRem.title },
          openScreen: 'reminders',
        },
      };
    }
  }

  // 6.C Delete / remove / cancel a reminder
  if (
    /\b(?:delete|remove|cancel)\b/i.test(query) &&
    /\b(?:reminder|task|alarm)\b/i.test(query)
  ) {
    const matchedRem = findMentionedReminder(query, context.reminders, true);
    if (matchedRem) {
      return {
        intent: 'reminder',
        responseText: `I have deleted the reminder "${matchedRem.title}", ${seniorName}.`,
        actionPayload: {
          deleteReminderAction: { reminderId: matchedRem.id, title: matchedRem.title },
          openScreen: 'reminders',
        },
      };
    }
  }

  // 6.D Make an existing reminder daily
  if (
    /\b(?:make|set|change|update|repeat)\b/i.test(query) &&
    /\b(?:daily|every\s*day|everyday)\b/i.test(query) &&
    !/\b(?:remind\s+me|add\s+(?:a\s+)?reminder|new\s+reminder)\b/i.test(query)
  ) {
    const matchedRem =
      findMentionedReminder(query, context.reminders, true) ||
      (context.reminders.length > 0 ? context.reminders[context.reminders.length - 1] : undefined);
    if (matchedRem) {
      return {
        intent: 'reminder',
        responseText: `Done, ${seniorName}! I updated "${matchedRem.title}" at ${matchedRem.time} to repeat every day.`,
        actionPayload: {
          editReminderAction: {
            reminderId: matchedRem.id,
            updates: { scheduleType: 'daily', dateLabel: 'Daily' },
          },
          openScreen: 'reminders',
        },
      };
    }
  }

  // 6.E Create a new reminder
  const isAddReminder =
    !isAddMedication &&
    (/\bremind\s+me\b/i.test(query) ||
      /\b(?:add|set|create|make|schedule|new)\s+(?:a\s+|an\s+|my\s+)?(?:daily\s+)?(?:reminder|alarm)\b/i.test(
        query
      ) ||
      (/\breminder\b/i.test(query) && /\b(?:create|make|add|set|schedule)\b/i.test(query)));

  if (isAddReminder) {
    const { formattedTime } = parseTimeExpression(query, '08:00 PM');
    let parsedTime = formattedTime;

    let cleanTitle = query
      .replace(
        /\b(?:add|set|create|make|schedule)\s+(?:a\s+|an\s+|my\s+)?(?:daily\s+)?(?:reminder|alarm)\s*(?:for\s+me\s+to|for\s+me|to|for)?/i,
        ''
      )
      .replace(/\bnew\s+(?:daily\s+)?reminder\s*(?:for\s+me\s+to|to|for)?/i, '')
      .replace(/\bremind\s+me\s*(?:for\s+me\s+to|to)?/i, '')
      .replace(/\bplease\b/gi, '')
      .replace(/\bin\s+\d{1,2}\s*(?:minutes?|mins?|hours?|hrs?)\b/gi, '')
      .replace(/(?:at|for|by)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)\b/gi, '')
      .replace(
        /\b(?:everyday|every\s*day|daily|each\s*day|every\s*morning|every\s*night|every\s*evening|every\s*afternoon|tonight|today|tomorrow)\b/gi,
        ''
      )
      .replace(/\s{2,}/g, ' ')
      .trim()
      .replace(/^(?:to|for\s+me\s+to|for\s+me|at|by|on)\s+/i, '')
      .replace(/\s+(?:at|for|by)$/i, '')
      .replace(/[.,!]+$/, '')
      .trim();

    const isDaily =
      /\b(?:everyday|every\s*day|daily|each\s*day|every\s*morning|every\s*night|every\s*evening|every\s*afternoon|recurring|repeat|repeating)\b/i.test(
        query
      );

    if (cleanTitle.length < 2 || /^(?:it|that|the same|something|reminder|alarm)$/i.test(cleanTitle)) {
      if (context.reminders && context.reminders.length > 0) {
        const lastRem = context.reminders[context.reminders.length - 1];
        cleanTitle = lastRem.title;
        parsedTime = lastRem.time || parsedTime;
      } else {
        cleanTitle = 'Personal Reminder';
      }
    } else {
      cleanTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
    }

    const scheduleType: 'today' | 'daily' = isDaily ? 'daily' : 'today';

    return {
      intent: 'reminder',
      responseText: isDaily
        ? `I have set a daily reminder for you to ${cleanTitle.toLowerCase()} at ${parsedTime} every day, ${seniorName}.`
        : `I have set a reminder for you to ${cleanTitle.toLowerCase()} at ${parsedTime}, ${seniorName}.`,
      actionPayload: {
        reminderAction: {
          title: cleanTitle,
          time: parsedTime,
          scheduleType,
        },
        openScreen: 'reminders',
      },
    };
  }

  // 7. ACCESSIBILITY & DISPLAY VOICE CONTROLS
  if (/\b(?:giant|extra\s*large|biggest|largest)\s+(?:text|font|size)\b/i.test(query)) {
    return {
      intent: 'settings',
      responseText: `Switching to Giant text size for you, ${seniorName}.`,
      actionPayload: { accessibilityAction: { fontSize: 'extra-large' } },
    };
  }
  if (/\b(?:large|bigger|increase)\s+(?:text|font|size)\b/i.test(query)) {
    return {
      intent: 'settings',
      responseText: `Switching to Large text size for you, ${seniorName}.`,
      actionPayload: { accessibilityAction: { fontSize: 'large' } },
    };
  }
  if (/\b(?:regular|normal|standard|smaller|decrease)\s+(?:text|font|size)\b/i.test(query)) {
    return {
      intent: 'settings',
      responseText: `Switching to Regular text size for you, ${seniorName}.`,
      actionPayload: { accessibilityAction: { fontSize: 'normal' } },
    };
  }
  if (/\bhigh\s+contrast(?:\s+mode)?\b/i.test(query)) {
    return {
      intent: 'settings',
      responseText: `Enabling High Contrast display mode, ${seniorName}.`,
      actionPayload: { accessibilityAction: { contrastMode: 'high-contrast' } },
    };
  }
  if (/\b(?:soft\s+warm|warm)\s+(?:contrast|mode|theme)\b/i.test(query)) {
    return {
      intent: 'settings',
      responseText: `Switching to Soft Warm display mode, ${seniorName}.`,
      actionPayload: { accessibilityAction: { contrastMode: 'soft-warm' } },
    };
  }
  if (/\b(?:standard|normal|default)\s+(?:contrast|mode|theme)\b/i.test(query)) {
    return {
      intent: 'settings',
      responseText: `Switching back to Standard display contrast, ${seniorName}.`,
      actionPayload: { accessibilityAction: { contrastMode: 'standard' } },
    };
  }
  if (/\b(?:speak\s+slower|slow(?:er)?\s+voice|slow\s+down\s+(?:your\s+)?voice)\b/i.test(query)) {
    return {
      intent: 'settings',
      responseText: `I will speak slower and clearer for you now, ${seniorName}.`,
      actionPayload: { accessibilityAction: { voiceSpeed: 0.75 } },
    };
  }
  if (/\b(?:speak\s+faster|fast(?:er)?\s+voice|speed\s+up\s+(?:your\s+)?voice)\b/i.test(query)) {
    return {
      intent: 'settings',
      responseText: `I will speak a bit faster now, ${seniorName}.`,
      actionPayload: { accessibilityAction: { voiceSpeed: 1.15 } },
    };
  }
  if (/\bnormal\s+voice\s+speed\b/i.test(query)) {
    return {
      intent: 'settings',
      responseText: `Voice speed set back to normal, ${seniorName}.`,
      actionPayload: { accessibilityAction: { voiceSpeed: 0.95 } },
    };
  }

  // 8. GREETINGS, THANKS, WEATHER, LOCATION, TIME, DATE
  if (/^(?:thanks|thank\s+you|appreciate\s+it|you'?re\s+the\s+best)(?:\s+harmony)?[.!?]*$/i.test(query)) {
    return {
      intent: 'greeting',
      responseText: `You're very welcome, ${seniorName}! Let me know whenever you need anything.`,
    };
  }

  if (
    /\b(?:hello|good\s+morning|good\s+afternoon|good\s+evening|good\s+night|hi|hey)\b/i.test(query)
  ) {
    const firstName = context.currentUser?.name?.split(' ')[0] || 'there';
    const weather = getAdaptiveWeather(new Date());
    const greetingPeriod = weather.period === 'night' ? 'evening' : weather.period;

    return {
      intent: 'greeting',
      responseText: `Good ${greetingPeriod}, ${firstName}! It is currently ${weather.temperature} degrees and ${weather.condition.toLowerCase()} outside. The indoor temperature is set to ${context.ac.targetTemp} degrees. How can I help you today?`,
    };
  }

  if (
    query.includes('weather') ||
    query.includes('temperature outside') ||
    query.includes('how hot is it') ||
    query.includes('how cold is it') ||
    query.includes('is it sunny') ||
    query.includes('is it cold') ||
    query.includes('forecast')
  ) {
    const weather = getAdaptiveWeather(new Date());
    return {
      intent: 'status_query',
      responseText: `The outdoor weather is currently ${weather.temperature} degrees and ${weather.condition.toLowerCase()} (${weather.description}). Your indoor AC is set to ${context.ac.targetTemp} degrees.`,
    };
  }

  if (query.includes('camera') || query.includes('front door') || query.includes('doorbell')) {
    return {
      intent: 'camera',
      responseText: 'Opening your security cameras so you can check the front door and living room.',
      actionPayload: { openScreen: 'camera' },
    };
  }

  if (query.includes('where am i') || query.includes('location') || query.includes('address')) {
    return {
      intent: 'status_query',
      responseText: `You are safely inside your home at ${context.currentUser?.address || 'your residence'}. Your safe geofence is active.`,
      actionPayload: { openScreen: 'location' },
    };
  }

  // TIME & CLOCK INQUIRIES
  if (
    query.includes('what time') ||
    query.includes('the time') ||
    query.includes('time now') ||
    query.includes('current time') ||
    query.includes("what's the time") ||
    query.includes('tell me the time') ||
    query.includes('clock')
  ) {
    const timeStr = formatDeviceLocalTime();
    return {
      intent: 'status_query',
      responseText: `It is currently ${timeStr}, ${seniorName}.`,
    };
  }

  // DATE & CALENDAR INQUIRIES
  if (
    query.includes('what day') ||
    query.includes('what date') ||
    query.includes('the date') ||
    query.includes('what is today') ||
    query.includes("today's date") ||
    query.includes('which day')
  ) {
    const dateStr = formatDeviceLocalDate();
    return {
      intent: 'status_query',
      responseText: `Today is ${dateStr}, ${seniorName}.`,
    };
  }

  // Fallback with friendly suggestion
  return {
    intent: 'unknown',
    responseText: `I heard: "${rawTranscript}". You can ask me to check or mark your pills, turn lights on or off, set the AC between 60 and 90 degrees, add or complete a reminder, open any page, or call for help.`,
  };
}

/**
 * Main entry point: handles both single commands and compound multi-action commands
 * (e.g., "turn off the bedroom light and set AC to 72 degrees").
 */
export function parseElderlyVoiceCommand(
  rawTranscript: string,
  context: VoiceParserContext
): VoiceActionResult {
  const trimmed = rawTranscript.trim();
  const lower = trimmed.toLowerCase();

  // Check for compound commands joined by "and" / "then" / "also"
  // Never split inside reminder/medication creation titles (e.g. "remind me to buy milk and bread")
  const isCreationSentence =
    /\b(?:remind\s+me|add\s+(?:a\s+)?(?:new\s+)?(?:reminder|medication|medicine|pill)|set\s+(?:a\s+)?(?:daily\s+)?reminder)\b/i.test(
      lower
    );

  if (!isCreationSentence && /\b(?:and\s+then|and|then|also)\b/i.test(lower)) {
    const parts = trimmed
      .split(/\s+(?:and\s+then|and|then|also)\s+/i)
      .map((p) => p.trim())
      .filter((p) => p.length >= 3);

    if (parts.length >= 2 && parts.length <= 3) {
      const results = parts.map((part) => parseSingleVoiceCommand(part, context));
      const allActionable = results.every(
        (r) => r.intent !== 'unknown' && Boolean(r.actionPayload)
      );

      if (allActionable) {
        const primary = results[0];
        const extras = results
          .slice(1)
          .map((r) => r.actionPayload)
          .filter((p): p is VoiceActionPayload => Boolean(p));

        return {
          intent: primary.intent,
          responseText: results.map((r) => r.responseText).join(' '),
          clarificationNeeded: results.some((r) => r.clarificationNeeded),
          actionPayload: {
            ...primary.actionPayload,
            extraPayloads: extras,
          },
        };
      }
    }
  }

  return parseSingleVoiceCommand(trimmed, context);
}
