import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  X,
  Volume2,
  Send,
  Sparkles,
  ArrowLeft,
  HelpCircle,
  AlertCircle,
  RotateCcw,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { useSmartHome } from '../context/SmartHomeContext';
import { soundFx } from '../utils/audio';
import { getAdaptiveWeather } from '../utils/weather';
import {
  parseElderlyVoiceCommand,
  parseNavigationIntent,
  VoiceActionPayload,
} from '../utils/voiceParser';
import { AC_MAX_TEMP, AC_MIN_TEMP, ActiveScreen } from '../types';
import { formatDeviceLocalDate, formatDeviceLocalTime } from '../utils/timeSort';

const VALID_SCREENS: ReadonlySet<string> = new Set([
  'dashboard',
  'reminders',
  'appliances',
  'medications',
  'emergency',
  'settings',
  'location',
  'camera',
  'caregiver_overview',
]);

export const VoiceAssistantModal: React.FC = () => {
  const {
    isVoiceModalOpen,
    setIsVoiceModalOpen,
    setActiveScreen,
    role,
    contrastMode,
    setContrastMode,
    setFontSize,
    voiceSpeed,
    setVoiceSpeed,
    currentUser,
    lights,
    ac,
    medications,
    reminders,
    addReminder,
    editReminder,
    deleteReminder,
    toggleReminder,
    addMedication,
    deleteMedication,
    unmarkMedicationTaken,
    markMedicationTaken,
    toggleLight,
    setLightBrightness,
    setAllLights,
    updateAC,
    triggerEmergencyAlert,
    transitionToNextDay,
  } = useSmartHome();

  const [isListening, setIsListening] = useState(false);
  const [liveSpeech, setLiveSpeech] = useState('');
  const [typedText, setTypedText] = useState('');
  const [lastQuery, setLastQuery] = useState('');
  const [lastResponse, setLastResponse] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hasSpeechRecognition, setHasSpeechRecognition] = useState(false);
  const [micVolume, setMicVolume] = useState<number>(0); // 0 to 100 for live waveform

  // Multi-turn conversation history for intelligent context and disambiguation
  const [conversationHistory, setConversationHistory] = useState<
    Array<{ role: 'user' | 'model'; text: string }>
  >([]);
  const historyRef = useRef<Array<{ role: 'user' | 'model'; text: string }>>([]);
  useEffect(() => {
    historyRef.current = conversationHistory;
  }, [conversationHistory]);

  const recognitionRef = useRef<any>(null);
  const transcriptRef = useRef<string>('');
  const silenceTimerRef = useRef<any>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const awaitingClarificationRef = useRef<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const navCloseTimerRef = useRef<number | null>(null);
  const activeEngineRef = useRef<'none' | 'native_android' | 'web_speech' | 'media_recorder'>('none');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recorderCanceledRef = useRef<boolean>(false);
  const recorderMaxTimerRef = useRef<number | null>(null);
  const submitCommandRef = useRef<(text: string) => void>(() => {});
  const startMediaRecorderRef = useRef<() => Promise<void>>(async () => {});

  // Stop mic audio stream and volume analyser
  const cleanupAudioStream = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (recorderMaxTimerRef.current) {
      window.clearTimeout(recorderMaxTimerRef.current);
      recorderMaxTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      try {
        audioContextRef.current.close();
      } catch {
        // ignore
      }
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    setMicVolume(0);
  }, []);

  // Safe close handler that stops audio & recognition across all engines
  const handleClose = useCallback(() => {
    soundFx.playClick();
    soundFx.stopSpeech();
    if (navCloseTimerRef.current) {
      window.clearTimeout(navCloseTimerRef.current);
      navCloseTimerRef.current = null;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (activeEngineRef.current === 'native_android') {
      try {
        (window as any).HarmonyNativeVoice?.cancelListening?.();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      recorderCanceledRef.current = true;
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
      mediaRecorderRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort?.();
        recognitionRef.current.stop?.();
      } catch {
        // ignore
      }
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    activeEngineRef.current = 'none';
    cleanupAudioStream();
    setIsListening(false);
    setIsProcessing(false);
    setLiveSpeech('');
    setErrorMessage(null);
    setIsVoiceModalOpen(false);
  }, [setIsVoiceModalOpen, cleanupAudioStream]);

  // Navigate to a target app screen immediately, and optionally close modal after a short beat without cutting off speech
  const navigateToScreen = useCallback(
    (rawScreen: string, autoCloseModal = false) => {
      const normalized = rawScreen.toLowerCase().trim();
      if (!VALID_SCREENS.has(normalized)) return;

      const resolvedScreen: ActiveScreen =
        normalized === 'dashboard' && role === 'caregiver'
          ? 'caregiver_overview'
          : (normalized as ActiveScreen);

      setActiveScreen(resolvedScreen);

      if (navCloseTimerRef.current) {
        window.clearTimeout(navCloseTimerRef.current);
        navCloseTimerRef.current = null;
      }

      if (autoCloseModal) {
        navCloseTimerRef.current = window.setTimeout(() => {
          navCloseTimerRef.current = null;
          setIsVoiceModalOpen(false);
        }, 900);
      }
    },
    [role, setActiveScreen, setIsVoiceModalOpen]
  );

  // Global ESC key listener to exit modal anytime
  useEffect(() => {
    if (!isVoiceModalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isVoiceModalOpen, handleClose]);

  // Check voice input capabilities on mount (Native Android Bridge, Web Speech API, or MediaRecorder)
  useEffect(() => {
    const hasNativeAndroid = Boolean(
      (window as any).HarmonyNativeVoice &&
        typeof (window as any).HarmonyNativeVoice.startListening === 'function'
    );
    const hasWebSpeech = Boolean(
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    );
    const hasMediaRecorder = Boolean(
      typeof MediaRecorder !== 'undefined' &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === 'function'
    );

    setHasSpeechRecognition(hasNativeAndroid || hasWebSpeech || hasMediaRecorder);
  }, []);

  // Register global listener for Native Android SpeechRecognizer events
  useEffect(() => {
    (window as any).__onHarmonyNativeVoice = (type: string, payload: string) => {
      if (type === 'start') {
        activeEngineRef.current = 'native_android';
        setIsListening(true);
        setErrorMessage(null);
      } else if (type === 'volume') {
        const vol = parseInt(payload, 10);
        if (!Number.isNaN(vol)) {
          setMicVolume(Math.max(0, Math.min(100, vol)));
        }
      } else if (type === 'partial') {
        if (payload) {
          transcriptRef.current = payload;
          setLiveSpeech(payload);
        }
      } else if (type === 'result') {
        const spoken = (payload || '').trim();
        transcriptRef.current = '';
        setLiveSpeech('');
        setIsListening(false);
        setMicVolume(0);
        activeEngineRef.current = 'none';
        if (spoken) {
          submitCommandRef.current(spoken);
        }
      } else if (type === 'error') {
        const pendingPartial = transcriptRef.current.trim();
        if (payload === 'not-allowed') {
          setErrorMessage(
            'Microphone permission was denied. Please enable Microphone permission for HARMONY in your phone Settings → Apps → HARMONY → Permissions, then tap the mic again.'
          );
        } else if (payload === 'no-speech') {
          if (pendingPartial) {
            transcriptRef.current = '';
            setLiveSpeech('');
            submitCommandRef.current(pendingPartial);
          } else {
            setErrorMessage('No speech heard. Please tap the microphone and speak clearly.');
          }
        } else if (payload === 'unavailable') {
          // Automatically fall back to MediaRecorder + AI transcription if Android has no speech service
          activeEngineRef.current = 'none';
          setIsListening(false);
          setMicVolume(0);
          startMediaRecorderRef.current();
          return;
        } else if (payload === 'network') {
          if (pendingPartial) {
            transcriptRef.current = '';
            setLiveSpeech('');
            submitCommandRef.current(pendingPartial);
          } else {
            setErrorMessage(
              'Speech recognition needs an active connection or offline voice pack. You can also type or tap a quick command below.'
            );
          }
        } else if (payload && payload !== 'aborted') {
          setErrorMessage('Could not capture voice right now. Please tap the microphone to try again.');
        }
        setIsListening(false);
        setMicVolume(0);
        activeEngineRef.current = 'none';
      } else if (type === 'end') {
        if (activeEngineRef.current === 'native_android') {
          const pendingPartial = transcriptRef.current.trim();
          transcriptRef.current = '';
          setLiveSpeech('');
          activeEngineRef.current = 'none';
          setIsListening(false);
          setMicVolume(0);
          if (pendingPartial) {
            submitCommandRef.current(pendingPartial);
          }
        }
      }
    };

    return () => {
      if ((window as any).__onHarmonyNativeVoice) {
        delete (window as any).__onHarmonyNativeVoice;
      }
    };
  }, []);

  // Cleanup on unmount or when modal closes
  useEffect(() => {
    if (!isVoiceModalOpen) {
      cleanupAudioStream();
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      if (navCloseTimerRef.current) {
        window.clearTimeout(navCloseTimerRef.current);
        navCloseTimerRef.current = null;
      }
    }
  }, [isVoiceModalOpen, cleanupAudioStream]);

  // Process and execute spoken or typed command
  const submitCommand = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;

      // Clear live speech and typed text
      setTypedText('');
      setLiveSpeech('');
      transcriptRef.current = '';
      setLastQuery(cleaned);
      setErrorMessage(null);

      // Cancel any pending auto-close timer when a new command arrives
      if (navCloseTimerRef.current) {
        window.clearTimeout(navCloseTimerRef.current);
        navCloseTimerRef.current = null;
      }

      // Conversational exit commands
      const lower = cleaned.toLowerCase();
      if (lower === 'back to home' || lower === 'go home' || lower === 'return home') {
        navigateToScreen('dashboard', true);
        const homeReply = 'Taking you to the home screen.';
        setLastResponse(homeReply);
        setConversationHistory((prev) => [
          ...prev,
          { role: 'user', text: cleaned },
          { role: 'model', text: homeReply },
        ]);
        soundFx.speak(homeReply, voiceSpeed);
        return;
      }
      if (
        lower === 'close' ||
        lower === 'exit' ||
        lower === 'go back' ||
        lower === 'quit' ||
        lower === 'done' ||
        lower === 'bye' ||
        lower === 'close voice assistant' ||
        lower === 'exit voice assistant'
      ) {
        soundFx.speak('Closing voice assistant.', voiceSpeed);
        setTimeout(() => {
          handleClose();
        }, 600);
        return;
      }

      // 0.5 Instant client-side explicit page/screen navigation (including "open emergency page" without false SOS)
      const explicitNav = parseNavigationIntent(cleaned, role);
      if (explicitNav) {
        navigateToScreen(explicitNav.screen, true);
        awaitingClarificationRef.current = false;
        setLastResponse(explicitNav.responseText);
        setConversationHistory((prev) => [
          ...prev,
          { role: 'user', text: cleaned },
          { role: 'model', text: explicitNav.responseText },
        ]);
        soundFx.speak(explicitNav.responseText, voiceSpeed);
        return;
      }

      // 1. Critical safety emergency voice triggers
      const isEmergencyTrigger =
        lower.includes('emergency') ||
        lower.includes('call 911') ||
        lower.includes('call for help') ||
        lower.includes('i fell') ||
        lower.includes('fallen') ||
        lower.includes('send ambulance') ||
        lower === 'help' ||
        lower === 'help me';

      if (isEmergencyTrigger) {
        navigateToScreen('emergency', false);
        triggerEmergencyAlert('voice_emergency');
        const emergencyReply = `Emergency alert activated, ${currentUser?.name || 'Arthur'}. Help has been requested and your caregiver has been notified with your exact location.`;
        setLastResponse(emergencyReply);
        setConversationHistory((prev) => [
          ...prev,
          { role: 'user', text: cleaned },
          { role: 'model', text: emergencyReply },
        ]);
        soundFx.speak(emergencyReply, voiceSpeed);
        return;
      }

      // Helper to apply a single structured local action payload (independent checks so multi-action payloads all execute!)
      const applyLocalPayload = (
        p: VoiceActionPayload,
        intent: ReturnType<typeof parseElderlyVoiceCommand>['intent']
      ) => {
        if (p.addMedicationAction) {
          addMedication({
            name: p.addMedicationAction.name,
            dosage: p.addMedicationAction.dosage || 'Prescribed dose',
            timing: p.addMedicationAction.timing || '08:00 AM (Morning)',
            frequency: p.addMedicationAction.frequency || 'Daily',
            instructions: p.addMedicationAction.instructions || 'Take with water',
            pillColor: 'purple',
            pillsRemaining: 30,
          });
        }

        if (p.deleteMedicationAction) {
          deleteMedication(p.deleteMedicationAction.medicationId);
        }

        if (p.reminderAction) {
          const isDaily =
            /\b(?:everyday|every\s*day|daily|each\s*day|every\s*morning|every\s*night|every\s*evening|every\s*afternoon|recurring|repeat|repeating)\b/i.test(
              cleaned
            ) || p.reminderAction.scheduleType === 'daily';
          const schedType: 'today' | 'daily' = isDaily ? 'daily' : 'today';
          const title = p.reminderAction.title;
          const time = p.reminderAction.time;

          // Match Web AI behavior: if upgrading an existing today reminder to daily, edit it in place
          const existingToday = reminders.find(
            (r) =>
              !r.completed &&
              (r.title.toLowerCase() === title.toLowerCase() ||
                (title.length >= 4 && r.title.toLowerCase().includes(title.toLowerCase())) ||
                r.time === time)
          );

          if (existingToday && schedType === 'daily') {
            editReminder(existingToday.id, {
              scheduleType: 'daily',
              dateLabel: 'Daily',
            });
          } else {
            addReminder({
              title,
              time,
              scheduleType: schedType,
              dateLabel: schedType === 'daily' ? 'Daily' : 'Today',
              category: 'general',
              priority: 'normal',
            });
          }
        }

        if (p.completeReminderAction) {
          const targetRem = reminders.find((r) => r.id === p.completeReminderAction?.reminderId);
          if (targetRem && !targetRem.completed) {
            toggleReminder(targetRem.id);
          }
        }

        if (p.editReminderAction) {
          editReminder(p.editReminderAction.reminderId, p.editReminderAction.updates);
        }

        if (p.deleteReminderAction) {
          deleteReminder(p.deleteReminderAction.reminderId);
        }

        if (p.allLightsAction) {
          if (typeof p.allLightsAction.brightness === 'number') {
            const bVal = Math.max(10, Math.min(100, Math.round(p.allLightsAction.brightness)));
            for (const l of lights) {
              setLightBrightness(l.id, bVal);
            }
          } else {
            setAllLights(p.allLightsAction.turnOn);
          }
        }

        if (p.lightAction) {
          const light = lights.find((l) => l.roomKey === p.lightAction?.roomKey);
          if (light) {
            if (typeof p.lightAction.brightness === 'number') {
              setLightBrightness(
                light.id,
                Math.max(10, Math.min(100, Math.round(p.lightAction.brightness)))
              );
            } else if (light.isOn !== p.lightAction.turnOn) {
              toggleLight(light.id);
            }
          }
        }

        if (p.acAction) {
          const safeAcUpdates = { ...p.acAction };
          if (typeof safeAcUpdates.targetTemp === 'number') {
            safeAcUpdates.targetTemp = Math.min(
              Math.max(Math.round(safeAcUpdates.targetTemp), AC_MIN_TEMP),
              AC_MAX_TEMP
            );
          }
          updateAC(safeAcUpdates);
        }

        if (p.medicationAction) {
          const ids =
            p.medicationAction.medicationIds && p.medicationAction.medicationIds.length > 0
              ? p.medicationAction.medicationIds
              : p.medicationAction.medicationId
              ? [p.medicationAction.medicationId]
              : [];

          for (const medId of ids) {
            if (p.medicationAction.markTaken === false) {
              unmarkMedicationTaken(medId);
            } else {
              markMedicationTaken(medId);
            }
          }
        }

        if (p.accessibilityAction) {
          if (p.accessibilityAction.fontSize) {
            setFontSize(p.accessibilityAction.fontSize);
          }
          if (p.accessibilityAction.contrastMode) {
            setContrastMode(p.accessibilityAction.contrastMode);
          }
          if (typeof p.accessibilityAction.voiceSpeed === 'number') {
            setVoiceSpeed(p.accessibilityAction.voiceSpeed);
          }
        }

        if (p.emergencyTrigger) {
          triggerEmergencyAlert('voice_emergency');
        }

        if (p.advanceDay) {
          transitionToNextDay({ isSimulated: false });
        }

        if (p.openScreen) {
          const isExplicitNav = intent === 'navigation' || intent === 'camera';
          navigateToScreen(p.openScreen, isExplicitNav);
        }

        if (Array.isArray(p.extraPayloads)) {
          for (const extra of p.extraPayloads) {
            applyLocalPayload(extra, intent);
          }
        }
      };

      // Helper to execute a local parsed payload immediately
      const executeLocalResult = (localResult: ReturnType<typeof parseElderlyVoiceCommand>) => {
        if (localResult.actionPayload) {
          applyLocalPayload(localResult.actionPayload, localResult.intent);
        }
        awaitingClarificationRef.current = Boolean(localResult.clarificationNeeded);
        setConversationHistory((prev) => [
          ...prev,
          { role: 'user', text: cleaned },
          { role: 'model', text: localResult.responseText },
        ]);
        setLastResponse(localResult.responseText);
        const nextSpeechSpeed =
          localResult.actionPayload?.accessibilityAction?.voiceSpeed ?? voiceSpeed;
        soundFx.speak(localResult.responseText, nextSpeechSpeed);
      };

      const parserContext = {
        lights,
        ac,
        medications,
        reminders,
        currentUser,
        role,
        conversationHistory: historyRef.current,
      };

      const apiBase = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '').replace(
        /\/+$/,
        ''
      );
      const isOfflineNativeApk =
        !apiBase &&
        Boolean(
          (window as any).HarmonyNativeVoice ||
            (window as any).Capacitor?.isNativePlatform?.()
        );

      // On Android APK without a configured remote API server, execute immediately on-device (<2ms) with full action parity
      if (isOfflineNativeApk) {
        const localNative = parseElderlyVoiceCommand(cleaned, parserContext);
        executeLocalResult(localNative);
        return;
      }

      // 1.5 Instant client-side fast-path (<5ms) for deterministic single-intent smart-home/time/weather/med-status commands
      const isSimpleSingleIntent =
        !awaitingClarificationRef.current &&
        cleaned.length <= 90 &&
        !/\band\b|\bthen\b|\balso\b/i.test(lower);

      if (isSimpleSingleIntent) {
        const isInstantGreeting =
          /^(?:hi|hello|hey|good morning|good afternoon|good evening|good night|thanks|thank you)(?:\s+harmony)?[.!?]*$/i.test(
            lower
          );
        const isInstantTimeOrWeather =
          /\b(?:what(?:'s| is) the time|what time is it|current time|what day is it|today'?s date|what(?:'s| is) the weather|weather outside|how(?:'s| is) the weather)\b/i.test(
            lower
          );
        const isInstantDeviceControl =
          /\b(?:turn\s+(?:on|off|up|down)|turn\s+[\w\s]{1,25}\s+(?:on|off|up|down)|switch\s+(?:on|off)|switch\s+[\w\s]{1,25}\s+(?:on|off)|dim|brighten|brightness|set\s+(?:the\s+)?(?:ac|a\/c|air\s*condition(?:er|ing)?|thermostat|temperature|temp|fan|all\s+lights)|make\s+it\s+(?:cooler|warmer|colder|hotter|\d{2})|cool\s+mode|heat\s+mode|heating\s+mode|eco\s+mode|lights?\s+(?:on|off|out)|(?:ac|a\/c|fan)\s+(?:on|off|auto))\b/i.test(
            lower
          );
        const isInstantMedStatus =
          /^(?:did i take|have i taken|what are my|check my)\s+(?:my\s+)?(?:morning\s+|afternoon\s+|evening\s+)?(?:pills?|meds?|medications?|medicine)\??$/i.test(
            lower
          );

        if (
          isInstantGreeting ||
          isInstantTimeOrWeather ||
          isInstantDeviceControl ||
          isInstantMedStatus
        ) {
          const localFast = parseElderlyVoiceCommand(cleaned, parserContext);
          if (localFast.intent !== 'unknown') {
            executeLocalResult(localFast);
            return;
          }
        }
      }

      // Abort any stale in-flight request before starting a new one
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 12000);

      setLastResponse('');
      setIsProcessing(true);

      // 2. Query fast Gemini AI endpoint with conversation history and home context
      const weather = getAdaptiveWeather();
      const homeContext = {
        userName: currentUser?.name || 'there',
        currentTime: formatDeviceLocalTime(),
        currentDate: formatDeviceLocalDate(),
        weather: `${weather.temperature}°F, ${weather.condition}`,
        indoorTemp: ac?.targetTemp || 72,
        ac: {
          power: ac?.power ?? true,
          currentTemp: ac?.currentTemp ?? 70,
          targetTemp: ac?.targetTemp ?? 72,
          fan: ac?.fan ?? 'auto',
          mode: ac?.mode ?? 'cool',
          room: ac?.room ?? 'Living Room & Master Suite',
        },
        medications: medications.map((m) => ({
          id: m.id,
          name: m.name,
          dosage: m.dosage,
          timing: m.timing,
          takenToday: m.takenToday,
          takenAt: m.takenAt,
          instructions: m.instructions,
        })),
        reminders: reminders.map((r) => ({
          id: r.id,
          title: r.title,
          time: r.time,
          scheduleType: r.scheduleType,
          completed: r.completed,
        })),
        lights: lights.map((l) => ({
          id: l.id,
          name: l.name,
          roomKey: l.roomKey,
          isOn: l.isOn,
          brightness: l.brightness,
        })),
        remindersSummary: reminders.map((r) => `${r.title} at ${r.time}`).join(', ') || 'No reminders pending',
        activeLights: lights.filter((l) => l.isOn).map((l) => `${l.name} (${l.brightness}%)`).join(', ') || 'All lights off',
      };

      const actionIntentRegex =
        /\b(?:open|navigate|go\s+to|switch\s+to|take\s+me\s+to|bring\s+me\s+to|pull\s+up|bring\s+up|show|view|page|screen|tab|camera|cameras|doorbell|front\s+door|location|map|gps|geofence|settings|preferences|profile|accessibility|pendant|appliances|dashboard|home\s+(?:page|screen)|caregiver|contacts|light|lights|lamp|brightness|dim|brighten|bedroom|living|kitchen|hallway|bathroom|ac|a\/c|air\s*condition|thermostat|temperature|temp|fan|cool|heat|eco|remind|reminder|reminders|everyday|every\s*day|daily|schedule|alarm|med|meds|medication|medications|medicine|medicines|pill|pills|tablet|prescription|aspirin|lisinopril|calcium|metformin|dose|dosage|took|taken|swallowed|mark|unmark|mistake|finish|finished|complete|completed|done|next\s*day|tomorrow)\b/i;

      const lastTurn = historyRef.current[historyRef.current.length - 1];
      const needsStructuredActions =
        awaitingClarificationRef.current ||
        actionIntentRegex.test(cleaned) ||
        Boolean(lastTurn && lastTurn.role === 'model' && lastTurn.text.includes('?'));

      if (!needsStructuredActions) {
        // Ultra-fast SSE streaming for pure general Q&A
        fetch(`${apiBase}/api/assistant/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            prompt: cleaned,
            homeContext,
            conversationHistory: historyRef.current,
          }),
        })
          .then(async (res) => {
            window.clearTimeout(timeoutId);
            if (!res.ok || !res.body) throw new Error('Stream failed');

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            let fullText = '';

            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n');
              buffer = lines.pop() || '';
              for (const line of lines) {
                const trimmedLine = line.trim();
                if (!trimmedLine.startsWith('data:')) continue;
                const payloadStr = trimmedLine.slice(5).trim();
                if (!payloadStr) continue;
                try {
                  const evt = JSON.parse(payloadStr);
                  if (evt.error) throw new Error(evt.error);
                  if (evt.delta) {
                    fullText += evt.delta;
                    const cleanedLive = fullText.replace(/[*#_~`]/g, '').replace(/\s+/g, ' ').trimStart();
                    setLastResponse(cleanedLive);
                  }
                } catch {
                  // ignore partial JSON frames
                }
              }
            }

            const finalReply = fullText.replace(/[*#_~`]/g, '').replace(/\s+/g, ' ').trim();
            if (!finalReply) throw new Error('Empty stream reply');

            awaitingClarificationRef.current = false;
            setLastResponse(finalReply);
            setConversationHistory((prev) => [
              ...prev,
              { role: 'user', text: cleaned },
              { role: 'model', text: finalReply },
            ]);
            soundFx.speak(finalReply, voiceSpeed);
          })
          .catch((err) => {
            window.clearTimeout(timeoutId);
            if (abortControllerRef.current !== controller) return;
            console.warn('Stream error, using local fallback:', err);
            const localResult = parseElderlyVoiceCommand(cleaned, parserContext);
            executeLocalResult(localResult);
          })
          .finally(() => {
            window.clearTimeout(timeoutId);
            if (abortControllerRef.current === controller) {
              abortControllerRef.current = null;
              setIsProcessing(false);
            }
          });
        return;
      }

      fetch(`${apiBase}/api/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: cleaned,
          homeContext,
          conversationHistory: historyRef.current,
        }),
      })
        .then(async (res) => {
          window.clearTimeout(timeoutId);
          if (!res.ok) throw new Error('AI assistant call failed');
          const data = await res.json();
          const reply = data.reply || `I heard you, ${currentUser?.name?.split(' ')[0] || 'there'}.`;
          const actions = Array.isArray(data.actions) ? data.actions : [];
          awaitingClarificationRef.current = Boolean(data.clarificationNeeded);

          // Helper to resolve medication from either ID or Name
          const resolveMed = (id?: string, name?: string) => {
            if (id) {
              const byId = medications.find(
                (m) => m.id === id || m.id.replace(/[-_]/g, '') === id.replace(/[-_]/g, '')
              );
              if (byId) return byId;
            }
            if (name) {
              const lower = name.toLowerCase().trim();
              const byName = medications.find((m) => {
                const mLower = m.name.toLowerCase();
                return mLower.includes(lower) || lower.includes(mLower);
              });
              if (byName) return byName;
            }
            return undefined;
          };

          // Helper to extract reminder title and time from prompt
          const parseReminderFromPrompt = (text: string) => {
            const timeMatch = text.match(/(?:at|for|by)?\s*(\d{1,2}(?::\d{2})?)\s*(am|pm|a\.m\.|p\.m\.)/i);
            let parsedTime = '08:00 PM';
            if (timeMatch) {
              let rawHourMin = timeMatch[1];
              const isPM = /pm|p\.m\./i.test(timeMatch[2]);
              if (!rawHourMin.includes(':')) rawHourMin = `${rawHourMin}:00`;
              const [hStr, mStr] = rawHourMin.split(':');
              parsedTime = `${String(parseInt(hStr, 10)).padStart(2, '0')}:${mStr} ${isPM ? 'PM' : 'AM'}`;
            }

            let cleanTitle = text
              .replace(/add (?:a )?reminder (?:for me to|to)?/i, '')
              .replace(/remind me (?:for me to|to)?/i, '')
              .replace(/set (?:a )?(?:daily )?reminder (?:for me to|to)?/i, '')
              .replace(/please/i, '')
              .replace(/(?:at|for|by)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)/i, '')
              .replace(/\b(?:everyday|every\s*day|daily|each\s*day|every\s*morning|every\s*night|every\s*evening|every\s*afternoon|tonight|today|tomorrow|morning|afternoon|evening|night)\b/gi, '')
              .replace(/^(?:to|for me to|for me)\s+/i, '')
              .trim();

            const isDaily = /\b(?:everyday|every\s*day|daily|each\s*day|every\s*morning|every\s*night|every\s*evening|every\s*afternoon|recurring|repeat|repeating)\b/i.test(text);

            if (cleanTitle.length < 2 || /^(?:it|that|the same|something)$/i.test(cleanTitle)) {
              if (reminders.length > 0) {
                const lastRem = reminders[reminders.length - 1];
                cleanTitle = lastRem.title;
                parsedTime = lastRem.time || parsedTime;
              } else {
                cleanTitle = 'Personal Reminder';
              }
            } else {
              cleanTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
            }

            const schedType: 'today' | 'daily' = isDaily ? 'daily' : 'today';
            return { title: cleanTitle, time: parsedTime, scheduleType: schedType };
          };

          // Helper to extract medication details from prompt
          const parseMedicationFromPrompt = (text: string) => {
            const timeMatch = text.match(/(?:at|for|by)?\s*(\d{1,2}(?::\d{2})?)\s*(am|pm|a\.m\.|p\.m\.)/i);
            let parsedTiming = '08:00 AM (Morning)';
            if (timeMatch) {
              let rawHourMin = timeMatch[1];
              const isPM = /pm|p\.m\./i.test(timeMatch[2]);
              if (!rawHourMin.includes(':')) rawHourMin = `${rawHourMin}:00`;
              const [hStr, mStr] = rawHourMin.split(':');
              const formatted = `${String(parseInt(hStr, 10)).padStart(2, '0')}:${mStr} ${isPM ? 'PM' : 'AM'}`;
              parsedTiming = `${formatted} (${isPM ? 'Evening' : 'Morning'})`;
            }

            const doseMatch = text.match(/(\d+\s*(?:mg|mcg|ml|tablets?|pills?|capsules?))/i);
            const parsedDosage = doseMatch ? doseMatch[1] : 'Prescribed dose';

            let cleanName = text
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

            return { name: cleanName, dosage: parsedDosage, timing: parsedTiming };
          };

          // Execute any structured device & navigation actions returned by AI
          let navigatedViaAction = false;
          for (const action of actions) {
            if (action.type === 'navigate' && typeof action.screen === 'string') {
              navigatedViaAction = true;
              const isPureNav = actions.every((a: any) => a.type === 'navigate' || a.type === 'none');
              navigateToScreen(action.screen, isPureNav);
            } else if (action.type === 'add_medication') {
              const parsed = parseMedicationFromPrompt(cleaned);
              const name = action.medicationName || parsed.name;
              const dosage = action.dosage || parsed.dosage;
              const timing = action.timing || parsed.timing;
              const frequency = action.frequency || 'Daily';
              const instructions = action.instructions || 'Take with water';
              addMedication({
                name,
                dosage,
                timing,
                frequency,
                instructions,
                pillColor: 'purple',
                pillsRemaining: 30,
              });
            } else if (action.type === 'add_reminder') {
              const parsed = parseReminderFromPrompt(cleaned);
              const title = action.reminderTitle || parsed.title;
              const time = action.reminderTime || action.timing || parsed.time;
              const isDaily =
                /\b(?:everyday|every\s*day|daily|each\s*day|every\s*morning|every\s*night|every\s*evening|every\s*afternoon|recurring|repeat|repeating)\b/i.test(cleaned) ||
                action.scheduleType === 'daily' ||
                parsed.scheduleType === 'daily';
              const scheduleType: 'today' | 'daily' = isDaily ? 'daily' : 'today';

              // If a today reminder already exists with the same title or time (e.g. from prior turn), update it to daily
              const existingToday = reminders.find(
                (r) =>
                  !r.completed &&
                  (r.title.toLowerCase() === title.toLowerCase() ||
                    (title.length >= 4 && r.title.toLowerCase().includes(title.toLowerCase())) ||
                    r.time === time)
              );

              if (existingToday && scheduleType === 'daily') {
                editReminder(existingToday.id, {
                  scheduleType: 'daily',
                  dateLabel: 'Daily',
                });
              } else {
                addReminder({
                  title,
                  time,
                  scheduleType,
                  dateLabel: scheduleType === 'daily' ? 'Daily' : 'Today',
                  category: 'general',
                  priority: 'normal',
                });
              }
            } else if (action.type === 'complete_reminder') {
              const targetTitle = (action.reminderTitle || '').toLowerCase();
              const found = reminders.find(
                (r) => r.title.toLowerCase().includes(targetTitle) || targetTitle.includes(r.title.toLowerCase())
              );
              if (found && !found.completed) {
                toggleReminder(found.id);
              }
            } else if (action.type === 'unmark_medication') {
              const target = resolveMed(action.medicationId, action.medicationName) || medications.find((m) => m.takenToday);
              if (target && target.takenToday) {
                unmarkMedicationTaken(target.id);
              }
            } else if (action.type === 'mark_medication') {
              const target = resolveMed(action.medicationId, action.medicationName) || medications.find((m) => !m.takenToday);
              if (target && !target.takenToday) {
                markMedicationTaken(target.id);
              }
            } else if (action.type === 'turn_light_off') {
              if (action.roomKey === 'all') {
                setAllLights(false);
              } else if (action.roomKey) {
                const light = lights.find((l) => l.roomKey === action.roomKey);
                if (light && light.isOn) toggleLight(light.id);
              }
            } else if (action.type === 'turn_light_on') {
              if (action.roomKey === 'all') {
                setAllLights(true);
              } else if (action.roomKey) {
                const light = lights.find((l) => l.roomKey === action.roomKey);
                if (light && !light.isOn) toggleLight(light.id);
              }
            } else if (
              action.type === 'set_light_brightness' ||
              action.type === 'adjust_brightness' ||
              typeof action.brightness === 'number'
            ) {
              let bVal =
                typeof action.brightness === 'number' && action.brightness > 0
                  ? action.brightness
                  : undefined;
              if (bVal === undefined) {
                const match = cleaned.match(/(\d+)\s*(?:%|percent)?/);
                if (match) bVal = parseInt(match[1], 10);
              }
              if (bVal === undefined) bVal = 80;
              bVal = Math.max(10, Math.min(100, bVal));
              const rKey = action.roomKey || 'bedroom';
              if (rKey === 'all') {
                for (const l of lights) {
                  setLightBrightness(l.id, bVal);
                }
              } else {
                const found = lights.find((l) => l.roomKey === rKey || l.id === rKey);
                if (found) {
                  setLightBrightness(found.id, bVal);
                }
              }
            } else if (
              action.type === 'set_ac_fan' ||
              action.fan !== undefined
            ) {
              const fanVal: 'on' | 'auto' | 'off' =
                action.fan === 'on' || action.fan === 'auto' || action.fan === 'off'
                  ? action.fan
                  : 'on';
              updateAC({ fan: fanVal, ...(fanVal === 'on' || fanVal === 'auto' ? { power: true } : {}) });
            } else if (
              action.type === 'set_ac_power' ||
              action.power !== undefined
            ) {
              const pVal = typeof action.power === 'boolean' ? action.power : true;
              updateAC({ power: pVal });
            } else if (
              action.type === 'set_ac_mode' ||
              action.mode !== undefined
            ) {
              const mVal: 'cool' | 'heat' | 'eco' =
                action.mode === 'cool' || action.mode === 'heat' || action.mode === 'eco'
                  ? action.mode
                  : 'cool';
              updateAC({ mode: mVal, power: true });
            } else if (
              action.type === 'set_ac_temp' &&
              typeof action.targetTemp === 'number'
            ) {
              const clampedTemp = Math.min(
                Math.max(Math.round(action.targetTemp), AC_MIN_TEMP),
                AC_MAX_TEMP
              );
              updateAC({ targetTemp: clampedTemp, power: true });
            }
          }

          // Safety guarantee: Medication addition imperative (never route to reminders)
          const lowerCleaned = cleaned.toLowerCase();
          const isAddMedicationIntent =
            (/add.*(?:medication|medicine|pill|prescription)/i.test(lowerCleaned) ||
             /(?:to|into|on).*(?:medication|medicine|pill)\s*(?:list|schedule)/i.test(lowerCleaned) ||
             (/(?:new|add)\s*(?:medication|medicine|pill|prescription)/i.test(lowerCleaned)));

          const hasAddMedicationAction = actions.some((a: any) => a.type === 'add_medication');
          if (isAddMedicationIntent && !hasAddMedicationAction) {
            const parsed = parseMedicationFromPrompt(cleaned);
            addMedication({
              name: parsed.name,
              dosage: parsed.dosage,
              timing: parsed.timing,
              frequency: 'Daily',
              instructions: 'Take with water',
              pillColor: 'purple',
              pillsRemaining: 30,
            });
          }

          // Safety guarantee 1: Reminder creation imperative
          const hasAddReminderAction = actions.some((a: any) => a.type === 'add_reminder');
          const isAddReminderIntent =
            !isAddMedicationIntent &&
            (lowerCleaned.includes('remind me') ||
              lowerCleaned.includes('add a reminder') ||
              lowerCleaned.includes('set a reminder') ||
              lowerCleaned.includes('new reminder') ||
              (lowerCleaned.includes('reminder') &&
                (lowerCleaned.includes('create') ||
                  lowerCleaned.includes('make') ||
                  lowerCleaned.includes('add') ||
                  lowerCleaned.includes('set')))) &&
            !lowerCleaned.includes('what are') &&
            !lowerCleaned.includes('check');

          if (isAddReminderIntent && !hasAddReminderAction) {
            const parsed = parseReminderFromPrompt(cleaned);
            addReminder({
              title: parsed.title,
              time: parsed.time,
              scheduleType: parsed.scheduleType,
              dateLabel: parsed.scheduleType === 'daily' ? 'Daily' : 'Today',
              category: 'general',
              priority: 'normal',
            });
          }

          // Safety guarantee 2: Affirmative medication taken statement
          const isNegation = /didn't|did not|haven't|have not|unmark|mistake|wrong|cancel|not taken/i.test(lowerCleaned);
          const isInquiry = lowerCleaned.endsWith('?') || /did i|have i|do i|should i|what|which|when|status|check/i.test(lowerCleaned);
          const isAffirmativeMed =
            !isNegation &&
            !isInquiry &&
            /took|taken|swallowed|drank|mark.*taken/i.test(lowerCleaned) &&
            /pill|pills|med|meds|medication|medicine|aspirin|lisinopril|calcium/i.test(lowerCleaned);

          if (isAffirmativeMed && !actions.some((a: any) => a.type === 'mark_medication')) {
            const targetMed =
              medications.find(
                (m) =>
                  lowerCleaned.includes(m.name.toLowerCase()) ||
                  m.name.toLowerCase().split(/\s+/).some((p) => p.length >= 4 && lowerCleaned.includes(p))
              ) || medications.find((m) => !m.takenToday);

            if (targetMed && !targetMed.takenToday) {
              markMedicationTaken(targetMed.id);
            }
          }

          // Safety guarantee 3: If AI said it opened a screen/page without emitting navigate, honor it
          if (!navigatedViaAction) {
            const fallbackNav = parseNavigationIntent(cleaned, role);
            if (fallbackNav) {
              navigateToScreen(fallbackNav.screen, actions.length === 0);
            }
          }

          // Maintain conversation thread for intelligent follow-ups and disambiguation
          setConversationHistory((prev) => [
            ...prev,
            { role: 'user', text: cleaned },
            { role: 'model', text: reply },
          ]);

          setLastResponse(reply);
          soundFx.speak(reply, voiceSpeed);
        })
        .catch((err) => {
          window.clearTimeout(timeoutId);
          // If superseded by a newer request or modal closed, do nothing
          if (abortControllerRef.current !== controller) return;
          console.warn('AI chat error, using local fallback:', err);
          const localResult = parseElderlyVoiceCommand(cleaned, parserContext);
          executeLocalResult(localResult);
        })
        .finally(() => {
          window.clearTimeout(timeoutId);
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
            setIsProcessing(false);
          }
        });
    },
    [
      voiceSpeed,
      setVoiceSpeed,
      setContrastMode,
      setFontSize,
      handleClose,
      navigateToScreen,
      role,
      currentUser,
      lights,
      ac,
      medications,
      reminders,
      addReminder,
      editReminder,
      deleteReminder,
      toggleReminder,
      addMedication,
      deleteMedication,
      unmarkMedicationTaken,
      markMedicationTaken,
      toggleLight,
      setLightBrightness,
      setAllLights,
      updateAC,
      triggerEmergencyAlert,
      transitionToNextDay,
    ]
  );

  // Keep ref pointed at the latest submitCommand for native Android callbacks
  useEffect(() => {
    submitCommandRef.current = submitCommand;
  }, [submitCommand]);

  // Tier 3 Fallback: Record microphone audio via MediaRecorder & transcribe via /api/assistant/transcribe
  const startMediaRecorderFallback = useCallback(async () => {
    if (
      typeof MediaRecorder === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setErrorMessage(
        'Microphone recording is not available on this device. Please tap any quick command below or type your request.'
      );
      setIsListening(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // Live volume meter from the active recorder stream
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        audioContextRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const updateVolume = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
          const avg = sum / dataArray.length;
          setMicVolume(Math.min(100, Math.round((avg / 128) * 100)));
          animationFrameRef.current = requestAnimationFrame(updateVolume);
        };
        updateVolume();
      }

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenMime = preferredTypes.find((t) => {
        try {
          return MediaRecorder.isTypeSupported(t);
        } catch {
          return false;
        }
      });

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      recordedChunksRef.current = [];
      recorderCanceledRef.current = false;
      mediaRecorderRef.current = recorder;
      activeEngineRef.current = 'media_recorder';

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const wasCanceled = recorderCanceledRef.current;
        const chunks = recordedChunksRef.current;
        recordedChunksRef.current = [];
        mediaRecorderRef.current = null;
        activeEngineRef.current = 'none';
        cleanupAudioStream();
        setIsListening(false);

        if (wasCanceled || chunks.length === 0) return;

        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 400) {
          setErrorMessage('Recording was too short. Tap the microphone, speak clearly, then tap Done.');
          return;
        }

        setIsProcessing(true);
        setLiveSpeech('Transcribing your voice...');
        try {
          const base64Audio = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = typeof reader.result === 'string' ? reader.result : '';
              const base64Part = result.includes(',') ? result.split(',')[1] : result;
              resolve(base64Part);
            };
            reader.onerror = () => reject(new Error('Failed to read audio'));
            reader.readAsDataURL(blob);
          });

          const apiBase = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '').replace(/\/+$/, '');
          const resp = await fetch(`${apiBase}/api/assistant/transcribe`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64Audio,
              mimeType: blob.type || 'audio/webm',
            }),
          });

          if (!resp.ok) throw new Error('Transcription failed');
          const data = await resp.json();
          const spoken = (data.transcript || '').trim();
          setLiveSpeech('');
          setIsProcessing(false);

          if (spoken) {
            submitCommandRef.current(spoken);
          } else {
            setErrorMessage('No speech heard. Please tap the microphone, speak clearly, and tap Done.');
          }
        } catch (err) {
          console.warn('Audio transcription fallback error:', err);
          setLiveSpeech('');
          setIsProcessing(false);
          setErrorMessage(
            'Could not transcribe voice recording. Make sure you are connected to the internet, or type your command below.'
          );
        }
      };

      recorder.start();
      setIsListening(true);
      setErrorMessage(null);
      setLiveSpeech('Recording... Speak now, then tap Done.');

      // Safety auto-stop after 12 seconds so recordings stay fast
      recorderMaxTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      }, 12000);
    } catch (err: any) {
      console.warn('MediaRecorder mic access error:', err);
      cleanupAudioStream();
      setIsListening(false);
      activeEngineRef.current = 'none';
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setErrorMessage(
          'Microphone permission is blocked. Please allow Microphone access for HARMONY in your device or browser settings, then tap the mic again.'
        );
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        setErrorMessage('No microphone found on this device. You can type or tap the quick commands below.');
      } else {
        setErrorMessage('Could not access microphone. Please tap again or type your command below.');
      }
    }
  }, [cleanupAudioStream]);

  useEffect(() => {
    startMediaRecorderRef.current = startMediaRecorderFallback;
  }, [startMediaRecorderFallback]);

  // Stop listening and finalize captured speech across all engines
  const stopListening = useCallback(() => {
    soundFx.playClick();
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    if (activeEngineRef.current === 'native_android') {
      try {
        (window as any).HarmonyNativeVoice?.stopListening?.();
      } catch {
        // ignore
      }
      // Keep waiting briefly for Android onResults; fallback if already captured partial
      const partial = transcriptRef.current.trim();
      setTimeout(() => {
        if (activeEngineRef.current === 'native_android') {
          activeEngineRef.current = 'none';
          setIsListening(false);
          setMicVolume(0);
          if (partial) {
            transcriptRef.current = '';
            setLiveSpeech('');
            submitCommand(partial);
          }
        }
      }, 700);
      return;
    }

    if (activeEngineRef.current === 'media_recorder') {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      } else {
        cleanupAudioStream();
        setIsListening(false);
        activeEngineRef.current = 'none';
      }
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    activeEngineRef.current = 'none';
    cleanupAudioStream();
    setIsListening(false);

    const pendingText = transcriptRef.current.trim();
    if (pendingText) {
      transcriptRef.current = '';
      submitCommand(pendingText);
    }
  }, [cleanupAudioStream, submitCommand]);

  // Start listening: Tier 1 Native Android -> Tier 2 Web Speech API -> Tier 3 MediaRecorder + Gemini Transcribe
  const startListening = async () => {
    soundFx.playClick();
    soundFx.stopSpeech();
    setErrorMessage(null);
    setLiveSpeech('');
    transcriptRef.current = '';

    if (navCloseTimerRef.current) {
      window.clearTimeout(navCloseTimerRef.current);
      navCloseTimerRef.current = null;
    }

    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    // TIER 1: Native Android SpeechRecognizer bridge (HARMONY Android APK)
    // Never opens getUserMedia so Android's hardware microphone is not locked!
    const nativeVoice = (window as any).HarmonyNativeVoice;
    if (nativeVoice && typeof nativeVoice.startListening === 'function') {
      try {
        activeEngineRef.current = 'native_android';
        setIsListening(true);
        nativeVoice.startListening();
        return;
      } catch (err) {
        console.warn('Native Android voice start error, falling back:', err);
        activeEngineRef.current = 'none';
        setIsListening(false);
      }
    }

    // TIER 2: Browser Web Speech API (Chrome / Edge / Android Chrome PWA)
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      // TIER 3: Universal MediaRecorder + Gemini Transcribe fallback (Firefox / Safari / WebViews without SpeechRecognition)
      await startMediaRecorderFallback();
      return;
    }

    // CRITICAL FOR ANDROID CHROME / MOBILE:
    // Opening getUserMedia simultaneously on mobile locks the Android hardware mic away from SpeechRecognition.
    // Only open a separate getUserMedia waveform analyser on desktop browsers!
    const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (!isMobileDevice && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const audioCtx = new AudioCtx();
          audioContextRef.current = audioCtx;
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          analyserRef.current = analyser;

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const updateVolume = () => {
            if (!analyserRef.current) return;
            analyserRef.current.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
              sum += dataArray[i];
            }
            const avg = sum / dataArray.length;
            const normalized = Math.min(100, Math.round((avg / 128) * 100));
            setMicVolume(normalized);
            animationFrameRef.current = requestAnimationFrame(updateVolume);
          };
          updateVolume();
        }
      } catch (err: any) {
        console.warn('Microphone permission or hardware access notice:', err);
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setErrorMessage(
            'Microphone access is blocked by your browser. Please click the lock or microphone icon in your address bar and choose "Allow", then tap the mic again.'
          );
          setIsListening(false);
          cleanupAudioStream();
          return;
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          setErrorMessage('No microphone found on this device. You can type or tap the quick commands below.');
          setIsListening(false);
          cleanupAudioStream();
          return;
        }
      }
    }

    try {
      const recognition = new SpeechRecognition();
      // Mobile Chrome SpeechRecognition works reliably with single-utterance mode (continuous=false)
      recognition.continuous = !isMobileDevice;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      recognition.maxAlternatives = 1;
      activeEngineRef.current = 'web_speech';

      recognition.onstart = () => {
        setIsListening(true);
        setErrorMessage(null);
      };

      recognition.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          if (item.isFinal) {
            finalTranscript += item[0].transcript;
          } else {
            interimTranscript += item[0].transcript;
          }
        }

        const currentText = (finalTranscript + ' ' + interimTranscript).trim();
        transcriptRef.current = currentText;
        setLiveSpeech(currentText);
        if (isMobileDevice && currentText) {
          setMicVolume(45);
        }

        // Auto-submit after 1.6s of silence once words have been spoken (desktop continuous mode)
        if (!isMobileDevice) {
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
          }
          if (currentText.length >= 3) {
            silenceTimerRef.current = setTimeout(() => {
              stopListening();
            }, 1600);
          }
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition notice/error:', event.error);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorMessage(
            'Microphone access was denied. Please allow microphone permissions in your browser or phone settings.'
          );
          cleanupAudioStream();
          setIsListening(false);
          activeEngineRef.current = 'none';
        } else if (event.error === 'no-speech') {
          if (!transcriptRef.current.trim()) {
            setErrorMessage('No speech heard yet. Please speak clearly into your microphone.');
          }
        } else if (event.error === 'network' || event.error === 'audio-capture') {
          // Fall back to MediaRecorder + Gemini transcription on WebViews where Google Web Speech fails
          cleanupAudioStream();
          setIsListening(false);
          activeEngineRef.current = 'none';
          startMediaRecorderFallback();
        } else if (event.error !== 'aborted') {
          setErrorMessage(`Speech recognition notice: ${event.error}. You can also type or tap below.`);
          cleanupAudioStream();
          setIsListening(false);
          activeEngineRef.current = 'none';
        }
      };

      recognition.onend = () => {
        const captured = transcriptRef.current.trim();
        transcriptRef.current = '';
        activeEngineRef.current = 'none';
        cleanupAudioStream();
        setIsListening(false);
        if (captured) {
          submitCommand(captured);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.warn('Recognition start error, falling back to MediaRecorder:', err);
      cleanupAudioStream();
      setIsListening(false);
      activeEngineRef.current = 'none';
      await startMediaRecorderFallback();
    }
  };

  const replayAudio = () => {
    if (lastResponse) {
      soundFx.speak(lastResponse, voiceSpeed);
    }
  };

  if (!isVoiceModalOpen) return null;

  const isHighContrast = contrastMode === 'high-contrast';

  const commonSeniorPhrases = [
    { label: '🕒 "What\'s the time now?"', text: "What's the time now?" },
    { label: '💊 "Did I take my pills?"', text: 'Did I take my pills?' },
    { label: '↺ "I marked pill by mistake"', text: 'I marked my medicine by mistake' },
    { label: '🌤️ "What is the weather?"', text: 'What is the weather outside?' },
    { label: '💡 "Turn off bedroom light"', text: 'Turn off bedroom light' },
    { label: '❄️ "Set AC to 72 degrees"', text: 'Set temperature to 72 degrees' },
    { label: '⏰ "Remind me to drink water"', text: 'Remind me to drink water' },
    { label: '🚨 "I need emergency help"', text: 'Emergency help me please' },
  ];

  const displayedUtterance = isListening && liveSpeech ? liveSpeech : lastQuery;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-150"
      onClick={handleClose}
    >
      {/* Modal Dialog Container - responsive sizing with fixed header & footer so close button never scrolls off */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg my-auto rounded-3xl shadow-2xl transition-all flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden ${
          isHighContrast
            ? 'bg-black text-white border-2 border-yellow-300 ring-2 ring-yellow-400/20'
            : 'bg-white text-slate-900 border border-slate-200'
        }`}
      >
        {/* Pinned Sticky Header - Always in view with large accessible Close button */}
        <div
          className={`shrink-0 px-4 sm:px-6 py-3.5 flex items-center justify-between border-b ${
            isHighContrast
              ? 'border-yellow-300/40 bg-zinc-950'
              : 'border-slate-200 bg-slate-50/80 backdrop-blur-sm'
          }`}
        >
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                isHighContrast
                  ? 'bg-yellow-400 text-black'
                  : 'bg-blue-100 text-blue-700'
              }`}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="voice-modal-title"
                className={`text-lg sm:text-xl font-black tracking-tight truncate ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-900'
                }`}
              >
                Voice Assistant
              </h2>
              <p
                className={`text-xs truncate ${
                  isHighContrast ? 'text-zinc-200 font-bold' : 'text-slate-700 font-semibold'
                }`}
              >
                {isListening ? 'Listening now... speak clearly' : 'Tap microphone to speak or pick a command'}
              </p>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            {conversationHistory.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setConversationHistory([]);
                  setLastQuery('');
                  setLastResponse('');
                }}
                className={`min-w-[44px] min-h-[44px] px-3 py-2 rounded-2xl flex items-center justify-center gap-1.5 transition-all active:scale-95 shrink-0 cursor-pointer ${
                  isHighContrast
                    ? 'bg-zinc-800 text-yellow-300 border border-yellow-300/50 hover:bg-zinc-700 font-bold'
                    : 'bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold'
                }`}
                title="Start a new conversation"
                aria-label="Start new conversation"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-wide hidden xs:inline">New Topic</span>
              </button>
            )}

            {/* Prominent Header Close Button */}
            <button
              type="button"
              onClick={handleClose}
              className={`min-w-[44px] min-h-[44px] px-3 py-2 rounded-2xl flex items-center justify-center gap-1.5 transition-all active:scale-95 shrink-0 cursor-pointer ${
                isHighContrast
                  ? 'bg-yellow-400 text-black font-extrabold hover:bg-yellow-300 border border-yellow-300 shadow-md'
                  : 'bg-slate-200 hover:bg-slate-300 text-slate-800 shadow-sm'
              }`}
              aria-label="Exit Voice Assistant"
              title="Exit Voice Assistant"
            >
              <X className="w-5 h-5 shrink-0" strokeWidth={2.8} />
              <span className="text-xs font-bold uppercase tracking-wide hidden xs:inline">Close</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Central Microphone Touch Zone */}
          <div className="flex flex-col items-center justify-center text-center pt-2 pb-1">
            <div className="relative mb-3 sm:mb-4 flex items-center justify-center">
              {isListening && (
                <>
                  <div className="absolute inset-0 rounded-full bg-red-500/30 animate-ping" />
                  <div className="absolute -inset-4 rounded-full border-2 border-red-400/50 animate-pulse" />
                  <div className="absolute -inset-8 rounded-full border border-red-400/20 animate-pulse" />
                </>
              )}
              <button
                type="button"
                onClick={isListening ? stopListening : startListening}
                className={`relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-full flex flex-col items-center justify-center shadow-xl transition-all active:scale-95 cursor-pointer ${
                  isListening
                    ? 'bg-red-600 text-white shadow-red-500/50 scale-105 ring-4 ring-red-400/50'
                    : isHighContrast
                    ? 'bg-yellow-400 text-black font-black hover:bg-yellow-300 shadow-yellow-400/40 ring-4 ring-yellow-400/30'
                    : 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-500/40 ring-4 ring-blue-500/20'
                }`}
                aria-label={isListening ? 'Done speaking - Process command' : 'Start speaking voice command'}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-8 h-8 sm:w-9 sm:h-9 mb-1 animate-pulse" />
                    <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider">
                      Done / Stop
                    </span>
                  </>
                ) : (
                  <>
                    <Mic className="w-8 h-8 sm:w-9 sm:h-9 mb-1" />
                    <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider">
                      Tap to Speak
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Microphone Status Guidance */}
            <p
              className={`text-xs sm:text-sm font-semibold max-w-xs transition-colors ${
                isListening
                  ? isHighContrast
                    ? 'text-yellow-300 font-black'
                    : 'text-red-700 font-extrabold'
                  : isHighContrast
                  ? 'text-zinc-200 font-bold'
                  : 'text-slate-800 font-bold'
              }`}
            >
              {isListening
                ? 'Listening to your voice... Speak clearly or tap "Done" when finished.'
                : 'Tap the microphone and tell me what you need.'}
            </p>

            {/* Live Reactive Audio Waveform Visualizer */}
            {isListening && (
              <div
                className={`flex items-end justify-center gap-1.5 mt-3 h-8 px-4 py-1 rounded-full border ${
                  isHighContrast
                    ? 'bg-zinc-900 border-red-500/50'
                    : 'bg-red-50 border-red-200'
                }`}
              >
                {[12, 24, 18, 30, 20, 16, 26].map((baseHeight, idx) => {
                  // Dynamically calculate wave height based on mic volume
                  const dynamicHeight = Math.max(
                    6,
                    Math.min(28, Math.round(baseHeight * 0.3 + (micVolume / 100) * baseHeight * 1.2))
                  );
                  return (
                    <span
                      key={idx}
                      className="w-1.5 bg-red-500 rounded-full transition-all duration-75"
                      style={{
                        height: `${dynamicHeight}px`,
                      }}
                    />
                  );
                })}
                <span
                  className={`text-[10px] font-bold ml-1.5 ${
                    isHighContrast ? 'text-red-400 font-black' : 'text-red-700'
                  }`}
                >
                  {micVolume > 5 ? 'Voice Detected' : 'Listening...'}
                </span>
              </div>
            )}

            {/* Error Message & Permission Help Banner */}
            {errorMessage && (
              <div
                role="alert"
                className={`mt-3 p-3.5 rounded-2xl w-full text-left transition-all border flex items-start gap-2.5 ${
                  isHighContrast
                    ? 'bg-zinc-950 border-yellow-300 text-yellow-300'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-bold leading-snug">{errorMessage}</p>
                  <button
                    type="button"
                    onClick={startListening}
                    className={`mt-2 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 ${
                      isHighContrast
                        ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                        : 'bg-amber-600 hover:bg-amber-700 text-white'
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Try Microphone Again</span>
                  </button>
                </div>
              </div>
            )}

            {/* Current or Last Spoken / Submitted Query */}
            {displayedUtterance && (
              <div
                className={`mt-3 p-3.5 rounded-2xl w-full text-left transition-all ${
                  isHighContrast
                    ? 'bg-zinc-900 border-2 border-yellow-300 text-white'
                    : 'bg-slate-50 border border-slate-300 text-slate-900'
                }`}
              >
                <span
                  className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider block mb-1 ${
                    isHighContrast ? 'text-yellow-300' : 'text-blue-700'
                  }`}
                >
                  {isListening ? 'Hearing in real-time:' : 'You said:'}
                </span>
                <p className="text-sm sm:text-base font-bold leading-relaxed break-words">
                  "{displayedUtterance}"
                </p>
                {isListening && (
                  <button
                    type="button"
                    onClick={stopListening}
                    className={`mt-2 text-xs font-black hover:underline cursor-pointer flex items-center gap-1 ${
                      isHighContrast ? 'text-yellow-300' : 'text-blue-700 font-extrabold'
                    }`}
                  >
                    <span>✓ Tap here if finished speaking</span>
                  </button>
                )}
              </div>
            )}

            {/* Immediate Thinking Indicator before first token arrives */}
            {isProcessing && !lastResponse && (
              <div
                className={`mt-3 p-4 rounded-2xl w-full text-left flex items-center gap-3 animate-pulse ${
                  isHighContrast
                    ? 'bg-zinc-900 border-2 border-yellow-300 text-yellow-300'
                    : 'bg-blue-50 border border-blue-200 text-blue-800'
                }`}
              >
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                <span className="text-sm font-bold">Replying...</span>
              </div>
            )}

            {/* Assistant Response Box (streams live as tokens arrive) */}
            {lastResponse && (
              <div
                className={`mt-3 p-4 rounded-2xl w-full text-left transition-all animate-in slide-in-from-bottom-2 duration-200 ${
                  isHighContrast
                    ? 'bg-zinc-900 border-2 border-yellow-300 text-white'
                    : 'bg-blue-50 border border-blue-200 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <span
                    className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                      isHighContrast ? 'text-yellow-300' : 'text-blue-700'
                    }`}
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    Assistant Response
                  </span>
                  {isProcessing ? (
                    <span className={`flex items-center gap-1 text-xs font-bold ${isHighContrast ? 'text-yellow-300' : 'text-blue-600'}`}>
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> Typing...
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={replayAudio}
                      className={`flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                        isHighContrast
                          ? 'text-yellow-300 hover:bg-yellow-400/20 underline'
                          : 'text-blue-700 hover:bg-blue-100 hover:underline'
                      }`}
                    >
                      <Volume2 className="w-4 h-4 shrink-0" /> Repeat Spoken Audio
                    </button>
                  )}
                </div>
                <p className="text-sm sm:text-base font-bold leading-relaxed break-words">
                  {lastResponse}
                </p>
              </div>
            )}
          </div>

          {/* Text input fallback for typing or editing voice commands */}
          <div className="pt-1">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitCommand(typedText);
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <input
                type="text"
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder="Or type a command (e.g. 'I marked my pill by mistake')"
                className={`flex-1 min-h-[46px] px-3.5 rounded-xl border text-sm font-bold focus:outline-none focus:ring-2 ${
                  isHighContrast
                    ? 'bg-zinc-900 border-yellow-300 text-white placeholder-zinc-400 focus:ring-yellow-300'
                    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-blue-500'
                }`}
              />
              <button
                type="submit"
                disabled={!typedText.trim() || isProcessing}
                className={`min-h-[46px] px-5 rounded-xl font-black text-sm flex items-center justify-center gap-2 disabled:opacity-50 transition-all active:scale-95 shrink-0 cursor-pointer ${
                  isHighContrast
                    ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                    : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
                }`}
              >
                {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{isProcessing ? 'Replying...' : 'Send'}</span>
              </button>
            </form>
          </div>

          {/* Common Senior Quick Suggestions */}
          <div className="pt-1">
            <div className="flex items-center gap-1.5 mb-2.5">
              <HelpCircle
                className={`w-4 h-4 shrink-0 ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-700'
                }`}
              />
              <span
                className={`text-xs font-bold uppercase tracking-wider ${
                  isHighContrast ? 'text-yellow-300' : 'text-slate-800'
                }`}
              >
                Or tap one to execute instantly:
              </span>
            </div>

            {/* Responsive grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
              {commonSeniorPhrases.map((phrase, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => submitCommand(phrase.text)}
                  className={`p-3 rounded-xl text-left text-xs sm:text-sm font-bold transition-all active:scale-95 border min-h-[46px] flex items-center cursor-pointer ${
                    isHighContrast
                      ? 'bg-zinc-900 border-yellow-300/60 text-white hover:bg-zinc-800 hover:border-yellow-300 active:bg-yellow-400 active:text-black'
                      : 'bg-slate-50 border-slate-300 text-slate-900 hover:bg-blue-50 hover:border-blue-400 hover:text-blue-900'
                  }`}
                >
                  <span className="leading-snug">{phrase.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Pinned Sticky Footer */}
        <div
          className={`shrink-0 px-4 sm:px-6 py-3.5 border-t flex flex-col xs:flex-row items-center justify-between gap-2.5 ${
            isHighContrast
              ? 'border-yellow-300/40 bg-zinc-950'
              : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div
            className={`flex items-center gap-1.5 text-xs ${
              isHighContrast ? 'text-zinc-200 font-bold' : 'text-slate-700 font-semibold'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                isListening
                  ? 'bg-red-500 animate-ping'
                  : hasSpeechRecognition
                  ? 'bg-green-500'
                  : 'bg-amber-500'
              }`}
            />
            <span
              className={`text-xs truncate font-bold ${
                isHighContrast ? 'text-zinc-200' : 'text-slate-800'
              }`}
            >
              {isListening
                ? 'Recording voice...'
                : hasSpeechRecognition
                ? 'Microphone ready'
                : 'Text & Quick Mode ready'}
            </span>
          </div>

          {/* Primary Big Exit Button */}
          <button
            type="button"
            onClick={handleClose}
            className={`w-full xs:w-auto min-h-[46px] px-5 py-2.5 rounded-2xl flex items-center justify-center gap-2 font-bold text-sm sm:text-base transition-all active:scale-95 shadow-md cursor-pointer ${
              isHighContrast
                ? 'bg-yellow-400 text-black hover:bg-yellow-300 border-2 border-yellow-300'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            <ArrowLeft className="w-5 h-5 shrink-0" />
            <span>Return to Dashboard</span>
          </button>
        </div>
      </div>
    </div>
  );
};
