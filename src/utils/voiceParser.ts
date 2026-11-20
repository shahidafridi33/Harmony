import { ACControl, ActiveScreen, LightItem, MedicationItem, ReminderItem, UserRole } from '../types';
import { getAdaptiveWeather } from './weather';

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
    | 'unknown';
  responseText: string;
  actionPayload?: {
    lightAction?: { roomKey: string; turnOn: boolean; brightness?: number };
    allLightsAction?: { turnOn: boolean };
    acAction?: {
      targetTemp?: number;
      deltaTemp?: number;
      power?: boolean;
      fan?: 'on' | 'auto' | 'off';
    };
    reminderAction?: {
      title: string;
      time: string;
      scheduleType?: 'today' | 'daily';
    };
    addMedicationAction?: {
      name: string;
      dosage?: string;
      timing?: string;
      frequency?: string;
      instructions?: string;
    };
    medicationAction?: {
      medicationId?: string;
      markTaken?: boolean;
    };
    advanceDay?: boolean;
    emergencyTrigger?: boolean;
    openScreen?: string;
  };
}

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
    'show me',
    'how is',
    'how are',
    'any pills',
    'status of',
  ];

  return inquiryStarters.some(
    starter => cleaned === starter.trim() || cleaned.startsWith(starter) || cleaned.includes(` ${starter}`)
  );
}

export interface NavigationIntentMatch {
  screen: ActiveScreen;
  label: string;
  responseText: string;
}

/**
 * Detects explicit requests to open or navigate to any screen/page in HARMONY.
 * Avoids false positives for device control, adding reminders/meds, or status questions.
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

  // Never treat device control, creation, pill-taking, or urgent distress commands as pure page navigation
  const isActionCommand =
    /\b(?:turn\s+(?:on|off)|switch\s+(?:on|off)|dim|brighten|brightness|set\s+(?:the\s+)?(?:ac|air\s*condition|thermostat|temperature|temp|fan|a\s+reminder|reminder)|remind\s+me|add\s+(?:a\s+)?(?:new\s+)?(?:reminder|medication|medicine|pill|prescription|contact)|delete|remove|mark|unmark|took|taken|swallowed|mistake|undo|call\s+911|call\s+for\s+help|i\s+fell|fallen|send\s+ambulance|help\s+me|need\s+(?:emergency|help)|have\s+an?\s+emergency|medical\s+emergency)\b/i.test(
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
    (/\b(?:open|go\s+to|navigate\s+to|switch\s+to|take\s+me\s+to|show(?:\s+me)?|view|see|pull\s+up|page|screen|tab|section|contacts?)\b/i.test(
      cleaned
    ))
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

export function parseElderlyVoiceCommand(
  rawTranscript: string,
  context: {
    lights: LightItem[];
    ac: ACControl;
    medications: MedicationItem[];
    reminders: ReminderItem[];
    currentUser?: { name: string; address?: string };
  }
): VoiceActionResult {
  const query = rawTranscript.trim().toLowerCase();
  const seniorName = context.currentUser?.name?.split(' ')[0] || 'there';

  // 0. EXPLICIT PAGE / SCREEN NAVIGATION (e.g., "open camera page", "go to settings", "open emergency page")
  const navMatch = parseNavigationIntent(rawTranscript);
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
    query.includes('help me') ||
    query.includes('i had a fall') ||
    query.includes('i hurt myself') ||
    query.includes('call for help') ||
    query.includes('call caretaker') ||
    query.includes('call 911') ||
    query.includes('call doctor')
  ) {
    return {
      intent: query.includes('fell') ? 'fall' : 'emergency',
      responseText: 'Emergency alert activated! Contacting your caregiver and emergency contacts right now. Stay calm, help is on the way.',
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
  // CRITICAL DISTINCTION:
  // A) STATUS INQUIRIES ("Did I take my pills?", "Have I taken my medicine?", "Did I take my morning pills?")
  //    Must NEVER mark medication as taken or notify caregiver! Must report taken vs pending status truthfully.
  // B) AFFIRMATIVE ACTIONS ("I took my pills", "I just took my medicine", "Mark my pills as taken")
  //    Marks the medication as taken and notifies the caregiver.
  const mentionsMedication =
    query.includes('pill') ||
    query.includes('pills') ||
    query.includes('medication') ||
    query.includes('medications') ||
    query.includes('medicine') ||
    query.includes('medicines') ||
    query.includes('meds') ||
    context.medications.some(m => {
      const lower = m.name.toLowerCase();
      if (query.includes(lower)) return true;
      const parts = lower.split(/[\s()]+/);
      return parts.some(p => p.length >= 4 && query.includes(p));
    });

  const isMedicationInquiry =
    mentionsMedication &&
    (isQuestionOrInquiry(query) ||
      query.includes('did i') ||
      query.includes('have i') ||
      query.includes('do i') ||
      query.includes('should i') ||
      query.includes('what') ||
      query.includes('which') ||
      query.includes('when') ||
      query.includes('check') ||
      query.includes('status') ||
      query.endsWith('?'));

  if (isMedicationInquiry) {
    const taken = context.medications.filter(m => m.takenToday);
    const untaken = context.medications.filter(m => !m.takenToday);

    // Case A: Specific medication check by name (e.g. "Did I take my Lisinopril?", "Did I take Aspirin?")
    const specificMed = context.medications.find(m => {
      const lowerName = m.name.toLowerCase();
      if (query.includes(lowerName)) return true;
      const parts = lowerName.split(/[\s()]+/);
      return parts.some(part => part.length >= 4 && query.includes(part));
    });

    if (specificMed) {
      if (specificMed.takenToday) {
        return {
          intent: 'medication',
          responseText: `Yes, ${seniorName}! You already took your ${specificMed.name} ${specificMed.takenAt ? `at ${specificMed.takenAt}` : 'earlier today'}. You do not need to take it again.`,
          actionPayload: { openScreen: 'medications' },
        };
      } else {
        return {
          intent: 'medication',
          responseText: `No, ${seniorName}. You have NOT taken your ${specificMed.name} yet. It is scheduled for ${specificMed.timing}. I have opened your medications list on screen.`,
          actionPayload: { openScreen: 'medications' },
        };
      }
    }

    // Case B: Time-of-day inquiry (morning, afternoon, evening)
    const isMorningQuery = query.includes('morning') || query.includes('breakfast');
    const isAfternoonQuery = query.includes('afternoon') || query.includes('lunch');
    const isEveningQuery = query.includes('evening') || query.includes('dinner') || query.includes('night');

    if (isMorningQuery) {
      const morningMeds = context.medications.filter(m =>
        m.timing.toLowerCase().includes('morning') ||
        m.timing.toLowerCase().includes('breakfast') ||
        m.timing.toLowerCase().includes('8:00') ||
        m.timing.toLowerCase().includes('am')
      );
      const morningUntaken = morningMeds.filter(m => !m.takenToday);
      const morningTaken = morningMeds.filter(m => m.takenToday);

      if (morningMeds.length > 0 && morningUntaken.length === 0) {
        const otherPending = context.medications.filter(m => !m.takenToday);
        const nextNote = otherPending.length > 0 ? ` Your next pill is ${otherPending[0].name} scheduled for ${otherPending[0].timing}.` : ' All medications for today are completed!';
        return {
          intent: 'medication',
          responseText: `Yes, ${seniorName}! You have already taken your morning medication (${morningTaken.map(m => m.name).join(', ')}).${nextNote}`,
          actionPayload: { openScreen: 'medications' },
        };
      } else if (morningUntaken.length > 0) {
        return {
          intent: 'medication',
          responseText: `No, ${seniorName}. You have NOT taken your morning pills yet. You still need to take: ${morningUntaken.map(m => `${m.name} (${m.dosage})`).join(', ')}. Please take them with water.`,
          actionPayload: { openScreen: 'medications' },
        };
      }
    }

    if (isAfternoonQuery) {
      const afternoonMeds = context.medications.filter(m =>
        m.timing.toLowerCase().includes('afternoon') ||
        m.timing.toLowerCase().includes('lunch') ||
        m.timing.toLowerCase().includes('1:00')
      );
      const afternoonUntaken = afternoonMeds.filter(m => !m.takenToday);
      if (afternoonMeds.length > 0 && afternoonUntaken.length === 0) {
        return {
          intent: 'medication',
          responseText: 'Yes, your afternoon medication has already been taken today.',
          actionPayload: { openScreen: 'medications' },
        };
      } else if (afternoonUntaken.length > 0) {
        return {
          intent: 'medication',
          responseText: `No, ${seniorName}. You have NOT taken your afternoon medication yet. ${afternoonUntaken.map(m => `${m.name} (${m.timing})`).join(', ')} is still pending.`,
          actionPayload: { openScreen: 'medications' },
        };
      }
    }

    if (isEveningQuery) {
      const eveningMeds = context.medications.filter(m =>
        m.timing.toLowerCase().includes('evening') ||
        m.timing.toLowerCase().includes('dinner') ||
        m.timing.toLowerCase().includes('night') ||
        m.timing.toLowerCase().includes('7:00')
      );
      const eveningUntaken = eveningMeds.filter(m => !m.takenToday);
      if (eveningMeds.length > 0 && eveningUntaken.length === 0) {
        return {
          intent: 'medication',
          responseText: `Yes, ${seniorName}, your evening medication was already taken.`,
          actionPayload: { openScreen: 'medications' },
        };
      } else if (eveningUntaken.length > 0) {
        return {
          intent: 'medication',
          responseText: `No, ${seniorName}. You have NOT taken your evening medication yet. You still need to take ${eveningUntaken.map(m => m.name).join(', ')}.`,
          actionPayload: { openScreen: 'medications' },
        };
      }
    }

    // Case C: General Inquiry (e.g., "Did I take my pills?", "What pills do I have?", "Check my pills")
    if (untaken.length === 0) {
      return {
        intent: 'medication',
        responseText: `Yes, ${seniorName}! You have taken all your scheduled medications for today (${taken.map(m => m.name).join(', ')}). You are all up to date!`,
        actionPayload: { openScreen: 'medications' },
      };
    } else if (taken.length === 0) {
      return {
        intent: 'medication',
        responseText: `No, ${seniorName}. You have NOT taken your pills yet today. You have ${untaken.length} medications pending: ${untaken.map(m => `${m.name} scheduled for ${m.timing}`).join(', ')}. I have opened your schedule on screen.`,
        actionPayload: { openScreen: 'medications' },
      };
    } else {
      // Partial: some taken, some still pending
      const takenSummary = taken.map(m => `${m.name}${m.takenAt ? ` at ${m.takenAt}` : ''}`).join(', ');
      const pendingSummary = untaken.map(m => `${m.name} (${m.timing})`).join(', ');
      return {
        intent: 'medication',
        responseText: `You took ${takenSummary}. However, you still have NOT taken ${pendingSummary}. None of your pending pills have been marked as taken.`,
        actionPayload: { openScreen: 'medications' },
      };
    }
  }

  // 2.A. UNMARK / MISTAKE / NEGATION ACTIONS (High Priority)
  // Handles: "I marked it by mistake", "Unmark my medicine", "I didn't take my pills", "Mark as not taken", "Undo taken"
  const isMedicationUnmarkOrMistake =
    (mentionsMedication || query.includes('it') || query.includes('marked') || query.includes('pill')) &&
    (
      query.includes('unmark') ||
      query.includes('un-mark') ||
      query.includes('mistake') ||
      query.includes('accident') ||
      query.includes('wrong') ||
      query.includes("didn't take") ||
      query.includes('did not take') ||
      query.includes("haven't taken") ||
      query.includes('have not taken') ||
      query.includes('not taken') ||
      query.includes("didn't swallow") ||
      query.includes('did not swallow') ||
      query.includes("didn't drink") ||
      query.includes('did not drink') ||
      query.includes('never took') ||
      query.includes('undo') ||
      query.includes('reset') ||
      query.includes('cancel taken')
    );

  if (isMedicationUnmarkOrMistake) {
    // Check if a specific medication was named
    const specificMed = context.medications.find(m => {
      const lowerName = m.name.toLowerCase();
      if (query.includes(lowerName)) return true;
      const parts = lowerName.split(/[\s()]+/);
      return parts.some(part => part.length >= 4 && query.includes(part));
    });

    if (specificMed) {
      if (specificMed.takenToday) {
        return {
          intent: 'medication',
          responseText: `Understood, ${seniorName}. I have unmarked your ${specificMed.name} as taken. It is now marked as pending, and your caregiver has been updated.`,
          actionPayload: {
            medicationAction: { medicationId: specificMed.id, markTaken: false },
            openScreen: 'medications',
          },
        };
      } else {
        return {
          intent: 'medication',
          responseText: `${specificMed.name} is already marked as not taken, ${seniorName}. It remains pending on your schedule.`,
          actionPayload: { openScreen: 'medications' },
        };
      }
    }

    // If no specific medication was named, ask the senior which pill they mean
    const takenMeds = context.medications.filter(m => m.takenToday);
    if (takenMeds.length === 0) {
      return {
        intent: 'medication',
        responseText: `Don't worry, ${seniorName}. None of your medications are currently marked as taken. All of them are pending on your schedule.`,
        actionPayload: { openScreen: 'medications' },
      };
    } else {
      const takenNames = takenMeds.map(m => m.name).join(' and ');
      return {
        intent: 'medication',
        responseText: `Which pill did you mistakenly mark as taken, ${seniorName}? You currently have ${takenNames} marked as taken today.`,
        actionPayload: { openScreen: 'medications' },
      };
    }
  }

  // 2.B. EDIT / CHANGE MEDICATION SCHEDULE OR TIME
  const isMedicationEdit =
    mentionsMedication &&
    (
      query.includes('change time') ||
      query.includes('change schedule') ||
      query.includes('edit time') ||
      query.includes('edit medication') ||
      query.includes('edit medicine') ||
      query.includes('change medication') ||
      query.includes('reschedule') ||
      query.includes('update time') ||
      query.includes('modify time') ||
      query.includes('change pill')
    );

  if (isMedicationEdit) {
    const specificMed = context.medications.find(m => {
      const lowerName = m.name.toLowerCase();
      if (query.includes(lowerName)) return true;
      const parts = lowerName.split(/[\s()]+/);
      return parts.some(part => part.length >= 4 && query.includes(part));
    });

    if (specificMed) {
      return {
        intent: 'medication',
        responseText: `Opening your medication schedule, ${seniorName}. Tap the Edit button on ${specificMed.name} to change the scheduled time, dosage, or instructions.`,
        actionPayload: { openScreen: 'medications' },
      };
    }

    return {
      intent: 'medication',
      responseText: `Opening your medication schedule, ${seniorName}. You can tap the Edit button on any medication card to adjust the scheduled time, dosage, or instructions.`,
      actionPayload: { openScreen: 'medications' },
    };
  }

  // 2.C. Affirmative Action: Senior explicitly tells assistant they took their medication
  const hasNegativeKeyword =
    query.includes('unmark') ||
    query.includes('un-mark') ||
    query.includes('not') ||
    query.includes("didn't") ||
    query.includes('did not') ||
    query.includes("haven't") ||
    query.includes('have not') ||
    query.includes('mistake') ||
    query.includes('accident') ||
    query.includes('wrong') ||
    query.includes('never') ||
    query.includes('undo') ||
    query.includes('cancel') ||
    query.includes('change') ||
    query.includes('edit');

  const isMedicationAffirmation =
    !isMedicationInquiry &&
    !isMedicationUnmarkOrMistake &&
    !isMedicationEdit &&
    !hasNegativeKeyword &&
    mentionsMedication &&
    (
      query.includes('took my') ||
      query.includes('have taken') ||
      query.includes('just took') ||
      query.includes('drank my') ||
      query.includes('swallowed my') ||
      query.includes('finished my pills') ||
      query.includes('mark as taken') ||
      query.includes('mark taken') ||
      query.includes('mark it taken') ||
      query.startsWith('i took') ||
      query.startsWith('i have taken') ||
      query.startsWith('took ') ||
      (query.includes('taken today') && !query.includes('not taken today'))
    );

  if (isMedicationAffirmation) {
    // Check if a specific medication was named
    const specificMed = context.medications.find(m => {
      const lowerName = m.name.toLowerCase();
      if (query.includes(lowerName)) return true;
      const parts = lowerName.split(/[\s()]+/);
      return parts.some(part => part.length >= 4 && query.includes(part));
    });

    if (specificMed) {
      if (specificMed.takenToday) {
        return {
          intent: 'medication',
          responseText: `${specificMed.name} was already marked as taken ${specificMed.takenAt ? `at ${specificMed.takenAt}` : 'earlier today'}. You are good to go!`,
          actionPayload: { openScreen: 'medications' },
        };
      } else {
        return {
          intent: 'medication',
          responseText: `Great job, ${seniorName}! I marked your ${specificMed.name} as taken. Your caregiver will be notified.`,
          actionPayload: {
            medicationAction: { medicationId: specificMed.id, markTaken: true },
            openScreen: 'medications',
          },
        };
      }
    }

    // If only one medication is pending, mark it. If multiple are pending, ask which one.
    const untakenMeds = context.medications.filter(m => !m.takenToday);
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
    } else if (untakenMeds.length > 1) {
      const pendingNames = untakenMeds.map(m => m.name).join(' and ');
      return {
        intent: 'medication',
        responseText: `Which medication did you take, ${seniorName}? You have ${pendingNames} pending on your schedule.`,
        actionPayload: { openScreen: 'medications' },
      };
    } else {
      return {
        intent: 'medication',
        responseText: `All your medications for today have already been marked as taken! You are in great shape, ${seniorName}.`,
        actionPayload: { openScreen: 'medications' },
      };
    }
  }

  // 2.D. ADD MEDICATION TO LIST OR SCHEDULE (High Priority)
  // Handles: "add a medicine to my medication list", "add medication Lisinopril 10mg at 9am", "add a pill", etc.
  const isAddMedication =
    (/add.*(?:medication|medicine|pill|prescription)/i.test(query) ||
     /(?:to|into|on).*(?:medication|medicine|pill)\s*(?:list|schedule)/i.test(query) ||
     (/(?:new|add)\s*(?:medication|medicine|pill|prescription)/i.test(query)));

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

    const doseMatch = query.match(/(\d+\s*(?:mg|mcg|ml|tablets?|pills?|capsules?))/i);
    const parsedDosage = doseMatch ? doseMatch[1] : 'Prescribed dose';

    let cleanName = query
      .replace(/add (?:a )?(?:new )?(?:medicine|medication|pill|prescription) (?:to my medication list|to my medicine list|to my medications|to my medicines|to medication list|to medicine list|for me)?/gi, '')
      .replace(/(?:to my medication list|to my medicine list|to my medications|to my medicines|to medication list|to medicine list)/gi, '')
      .replace(/add (?:a )?(?:new )?/gi, '')
      .replace(/(?:at|for|by)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)/gi, '')
      .replace(/(\d+\s*(?:mg|mcg|ml|tablets?|pills?|capsules?))/gi, '')
      .replace(/\b(?:daily|every day|every morning|every night|tonight|today|tomorrow)\b/gi, '')
      .replace(/please/gi, '')
      .trim();

    cleanName = cleanName.replace(/^(?:a |an |the )/i, '').replace(/[\.,!]+$/, '').trim();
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

  // 3. LIGHTS STATUS INQUIRIES ("Are the lights on?", "Is the bedroom light on?", "Which lights are on?")
  const rooms: Array<{ key: 'bedroom' | 'bathroom' | 'kitchen' | 'living' | 'hallway'; aliases: string[] }> = [
    { key: 'bedroom', aliases: ['bedroom', 'bed room', 'sleeping room'] },
    { key: 'bathroom', aliases: ['bathroom', 'bath room', 'washroom', 'toilet', 'restroom'] },
    { key: 'kitchen', aliases: ['kitchen', 'cooking'] },
    { key: 'living', aliases: ['living', 'living room', 'hall', 'couch', 'lounge'] },
    { key: 'hallway', aliases: ['hallway', 'corridor', 'passage', 'entry'] },
  ];

  const isLightInquiry =
    (query.includes('light') || query.includes('lights')) &&
    (isQuestionOrInquiry(query) ||
      query.includes('are the') ||
      query.includes('is the') ||
      query.includes('did i leave') ||
      query.includes('which') ||
      query.includes('status') ||
      query.endsWith('?'));

  if (isLightInquiry) {
    const matchingRoom = rooms.find(r => r.aliases.some(alias => query.includes(alias)));
    if (matchingRoom) {
      const roomLight = context.lights.find(l => l.roomKey === matchingRoom.key);
      const isCurrentlyOn = roomLight?.isOn;
      return {
        intent: 'status_query',
        responseText: `The ${matchingRoom.key} light is currently turned ${isCurrentlyOn ? 'ON' : 'OFF'}.`,
        actionPayload: { openScreen: 'appliances' },
      };
    }

    const onLights = context.lights.filter(l => l.isOn);
    if (onLights.length === 0) {
      return {
        intent: 'status_query',
        responseText: 'All lights throughout the house are currently turned OFF.',
        actionPayload: { openScreen: 'appliances' },
      };
    } else {
      const names = onLights.map(l => l.name).join(', ');
      return {
        intent: 'status_query',
        responseText: `Currently, ${onLights.length} ${onLights.length === 1 ? 'light is' : 'lights are'} turned ON: ${names}.`,
        actionPayload: { openScreen: 'appliances' },
      };
    }
  }

  // 4. LIGHTS CONTROLS
  // Master all off / on
  if (
    (query.includes('all light') || query.includes('every light')) &&
    (query.includes('off') || query.includes('dark') || query.includes('turn off') || query.includes('shut'))
  ) {
    return {
      intent: 'light_control',
      responseText: `Turning off all house lights for you, ${seniorName}. Sleep well.`,
      actionPayload: {
        allLightsAction: { turnOn: false },
      },
    };
  }

  if (
    (query.includes('all light') || query.includes('every light')) &&
    (query.includes('on') || query.includes('turn on'))
  ) {
    return {
      intent: 'light_control',
      responseText: 'Turning on all the lights in the house.',
      actionPayload: {
        allLightsAction: { turnOn: true },
      },
    };
  }

  // Specific room light: bedroom, bathroom, kitchen, living, hallway
  for (const room of rooms) {
    const matchesRoom = room.aliases.some(alias => query.includes(alias));
    if (matchesRoom) {
      // Check for brightness or intensity adjustment
      const isBrightness =
        query.includes('intensity') ||
        query.includes('brightness') ||
        query.includes('dim') ||
        query.includes('brighten') ||
        query.includes('%') ||
        query.includes('percent');

      const numMatch = query.match(/(\d+)\s*(?:%|percent)?/);
      let requestedBrightness: number | undefined;
      if (numMatch) {
        const val = parseInt(numMatch[1], 10);
        if (!isNaN(val) && val >= 1 && val <= 100) {
          requestedBrightness = val;
        }
      }

      if (isBrightness && requestedBrightness !== undefined) {
        return {
          intent: 'light_control',
          responseText: `I have adjusted your ${room.key} light brightness to ${requestedBrightness} percent, ${seniorName}.`,
          actionPayload: {
            lightAction: { roomKey: room.key, turnOn: true, brightness: requestedBrightness },
          },
        };
      }

      const isTurnOff =
        query.includes('off') ||
        query.includes('shut') ||
        query.includes('kill') ||
        query.includes('dark');
      const isTurnOn =
        query.includes('on') ||
        query.includes('light up') ||
        query.includes('bright') ||
        query.includes('enable');

      if (isTurnOff) {
        return {
          intent: 'light_control',
          responseText: `I have turned off the ${room.key} light for you.`,
          actionPayload: {
            lightAction: { roomKey: room.key, turnOn: false },
          },
        };
      }
      if (isTurnOn || query.includes('light')) {
        return {
          intent: 'light_control',
          responseText: `Turning on the ${room.key} light right away.`,
          actionPayload: {
            lightAction: { roomKey: room.key, turnOn: true },
          },
        };
      }
    }
  }

  // General "Turn off the lights"
  if (query.includes('turn off light') || query.includes('lights off')) {
    return {
      intent: 'light_control',
      responseText: 'Turning off the lights for you.',
      actionPayload: {
        allLightsAction: { turnOn: false },
      },
    };
  }

  if (query.includes('turn on light') || query.includes('lights on')) {
    return {
      intent: 'light_control',
      responseText: 'Turning on the living room and hallway lights.',
      actionPayload: {
        lightAction: { roomKey: 'living', turnOn: true },
      },
    };
  }

  // 5. AIR CONDITIONER (AC) & TEMPERATURE CONTROLS & INQUIRIES
  const isACInquiry =
    (query.includes('ac') || query.includes('air conditioner') || query.includes('air conditioning') || query.includes('thermostat')) &&
    (isQuestionOrInquiry(query) ||
      query.includes('what is') ||
      query.includes('is the') ||
      query.includes('check') ||
      query.endsWith('?'));

  if (isACInquiry) {
    const status = context.ac.power
      ? `The air conditioner is currently turned ON and set to ${context.ac.targetTemp} degrees.`
      : `The air conditioner is currently turned OFF. The room temperature is ${context.ac.targetTemp} degrees.`;
    return {
      intent: 'status_query',
      responseText: status,
      actionPayload: { openScreen: 'appliances' },
    };
  }

  // Elderly speech: "I'm cold", "Make it warmer", "Set AC to 72", "Turn off the air"
  if (query.includes('too cold') || query.includes('freeze') || query.includes('warmer') || query.includes('heat up')) {
    const newTarget = Math.min(context.ac.targetTemp + 2, 82);
    return {
      intent: 'ac_control',
      responseText: `Making it warmer for you. Adjusting the temperature up to ${newTarget} degrees.`,
      actionPayload: {
        acAction: { targetTemp: newTarget, power: true },
      },
    };
  }

  if (query.includes('too hot') || query.includes('sweating') || query.includes('cooler') || query.includes('cool down')) {
    const newTarget = Math.max(context.ac.targetTemp - 2, 65);
    return {
      intent: 'ac_control',
      responseText: `Making it cooler for you. Adjusting the air conditioner down to ${newTarget} degrees.`,
      actionPayload: {
        acAction: { targetTemp: newTarget, power: true },
      },
    };
  }

  // Extract explicit temperature number e.g. "set temperature to 74" or "ac 70"
  const tempMatch =
    query.match(/(?:temperature|temp|ac|air conditioner).*?(\d{2})/i) ||
    query.match(/(\d{2})\s*(?:degrees|deg)/i);
  if (tempMatch && tempMatch[1]) {
    const target = parseInt(tempMatch[1], 10);
    if (target >= 60 && target <= 86) {
      return {
        intent: 'ac_control',
        responseText: `Setting the air conditioner temperature to ${target} degrees.`,
        actionPayload: {
          acAction: { targetTemp: target, power: true },
        },
      };
    }
  }

  if (query.includes('turn off') && (query.includes('ac') || query.includes('air conditioner') || query.includes('fan'))) {
    return {
      intent: 'ac_control',
      responseText: 'The air conditioner has been turned off.',
      actionPayload: {
        acAction: { power: false },
      },
    };
  }

  if ((query.includes('turn on') || query.includes('start')) && (query.includes('ac') || query.includes('air conditioner'))) {
    return {
      intent: 'ac_control',
      responseText: `The air conditioner is turned on and set to ${context.ac.targetTemp} degrees.`,
      actionPayload: {
        acAction: { power: true },
      },
    };
  }

  // Fan control: "set fan to auto", "turn on fan", "fan off"
  if (query.includes('fan')) {
    if (query.includes('auto')) {
      return {
        intent: 'ac_control',
        responseText: 'Air conditioner fan mode set to Automatic.',
        actionPayload: { acAction: { fan: 'auto', power: true } },
      };
    }
    if (query.includes('off')) {
      return {
        intent: 'ac_control',
        responseText: 'Air conditioner fan turned off.',
        actionPayload: { acAction: { fan: 'off' } },
      };
    }
    if (query.includes('on')) {
      return {
        intent: 'ac_control',
        responseText: 'Air conditioner fan set to continuous On.',
        actionPayload: { acAction: { fan: 'on', power: true } },
      };
    }
  }

  // 6. REMINDERS
  // "What are my reminders?", "Remind me to drink water"
  if (query.includes('what') && query.includes('reminder') || query.includes('check reminder')) {
    const active = context.reminders.filter(r => !r.completed);
    if (active.length === 0) {
      return {
        intent: 'reminder',
        responseText: `You have no pending reminders for today, ${seniorName}. Relax and enjoy your day.`,
        actionPayload: { openScreen: 'reminders' },
      };
    } else {
      const list = active.map(r => `${r.title} at ${r.time}`).join(', ');
      return {
        intent: 'reminder',
        responseText: `You have ${active.length} reminders: ${list}.`,
        actionPayload: { openScreen: 'reminders' },
      };
    }
  }

  if (
    !isAddMedication &&
    (query.includes('remind me') ||
      query.includes('add a reminder') ||
      query.includes('set a reminder') ||
      query.includes('new reminder') ||
      (query.includes('reminder') && (query.includes('create') || query.includes('make') || query.includes('add') || query.includes('set'))))
  ) {
    // Extract time e.g. "8:00 p.m.", "8 pm", "10:30 AM"
    const timeMatch = query.match(/(?:at|for|by)?\s*(\d{1,2}(?::\d{2})?)\s*(am|pm|a\.m\.|p\.m\.)/i);
    let parsedTime = '08:00 PM';
    if (timeMatch) {
      let rawHourMin = timeMatch[1];
      const isPM = /pm|p\.m\./i.test(timeMatch[2]);
      if (!rawHourMin.includes(':')) rawHourMin = `${rawHourMin}:00`;
      const [hStr, mStr] = rawHourMin.split(':');
      parsedTime = `${String(parseInt(hStr, 10)).padStart(2, '0')}:${mStr} ${isPM ? 'PM' : 'AM'}`;
    }

    let cleanTitle = query
      .replace(/add (?:a )?reminder (?:for me to|to)?/i, '')
      .replace(/remind me (?:for me to|to)?/i, '')
      .replace(/set (?:a )?(?:daily )?reminder (?:for me to|to)?/i, '')
      .replace(/please/i, '')
      .replace(/(?:at|for|by)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)/i, '')
      .replace(/\b(?:everyday|every\s*day|daily|each\s*day|every\s*morning|every\s*night|every\s*evening|every\s*afternoon|tonight|today|tomorrow|morning|afternoon|evening|night)\b/gi, '')
      .replace(/^(?:to|for me to|for me)\s+/i, '')
      .trim();

    const isDaily = /\b(?:everyday|every\s*day|daily|each\s*day|every\s*morning|every\s*night|every\s*evening|every\s*afternoon|recurring|repeat|repeating)\b/i.test(query);

    if (cleanTitle.length < 2 || /^(?:it|that|the same|something)$/i.test(cleanTitle)) {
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

  // 7. GREETINGS & WEATHER / GENERAL
  if (
    query.includes('hello') ||
    query.includes('good morning') ||
    query.includes('good afternoon') ||
    query.includes('good evening') ||
    query.includes('hi') ||
    query.includes('hey')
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

  // 8. TIME & CLOCK INQUIRIES (e.g. "What's the time now?", "What time is it?")
  if (
    query.includes('what time') ||
    query.includes('the time') ||
    query.includes('time now') ||
    query.includes('current time') ||
    query.includes("what's the time") ||
    query.includes('tell me the time') ||
    query.includes('clock')
  ) {
    const timeStr = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return {
      intent: 'status_query',
      responseText: `It is currently ${timeStr}, ${seniorName}.`,
    };
  }

  // 9. DATE & CALENDAR INQUIRIES (e.g. "What day is it today?", "What is today's date?")
  if (
    query.includes('what day') ||
    query.includes('what date') ||
    query.includes('the date') ||
    query.includes('what is today') ||
    query.includes("today's date") ||
    query.includes('which day')
  ) {
    const dateStr = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    return {
      intent: 'status_query',
      responseText: `Today is ${dateStr}, ${seniorName}.`,
    };
  }

  // Fallback with friendly suggestion
  return {
    intent: 'unknown',
    responseText: `I heard: "${rawTranscript}". You can ask me to check your pills, turn on or off the lights, adjust the air conditioner, add a reminder, or call for help.`,
  };
}
