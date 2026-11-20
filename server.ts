import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '10mb' }));

// Allow Capacitor Android/iOS WebView origins to access /api/* when running as an installed APK
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (
    origin &&
    (origin === 'https://localhost' ||
      origin === 'http://localhost' ||
      origin === 'capacitor://localhost' ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('https://localhost:'))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// Initialize GoogleGenAI SDK with required telemetry header
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const assistantResponseSchema = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description: 'Warm, concise plain-English spoken reply (1-2 short sentences, no markdown).',
    },
    clarificationNeeded: {
      type: Type.BOOLEAN,
      description: 'True only if asking the user to clarify which pill or action.',
    },
    actions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            description: "One of: navigate, add_medication, add_reminder, complete_reminder, mark_medication, unmark_medication, turn_light_on, turn_light_off, set_light_brightness, set_ac_temp, set_ac_fan, set_ac_power, set_ac_mode, none",
          },
          screen: {
            type: Type.STRING,
            description: "Target page for navigate action: dashboard|reminders|appliances|medications|emergency|settings|location|camera|caregiver_overview",
          },
          reminderTitle: { type: Type.STRING },
          reminderTime: { type: Type.STRING, description: "12h format e.g. '06:00 PM'" },
          scheduleType: { type: Type.STRING, description: "'today' or 'daily'" },
          medicationId: { type: Type.STRING },
          medicationName: { type: Type.STRING },
          dosage: { type: Type.STRING },
          timing: { type: Type.STRING },
          frequency: { type: Type.STRING },
          instructions: { type: Type.STRING },
          roomKey: { type: Type.STRING, description: "bedroom|living|kitchen|hallway|bathroom|all" },
          brightness: { type: Type.NUMBER },
          targetTemp: { type: Type.NUMBER },
          fan: { type: Type.STRING, description: "on|auto|off" },
          power: { type: Type.BOOLEAN },
          mode: { type: Type.STRING, description: "cool|heat|eco" },
        },
        required: ['type'],
      },
    },
  },
  required: ['reply'],
};

const ACTION_INTENT_REGEX =
  /\b(?:open|navigate|go\s+to|switch\s+to|take\s+me\s+to|bring\s+me\s+to|pull\s+up|bring\s+up|show|view|page|screen|tab|camera|cameras|doorbell|front\s+door|location|map|gps|geofence|settings|preferences|profile|accessibility|pendant|appliances|dashboard|home\s+(?:page|screen)|caregiver|contacts|light|lights|lamp|brightness|dim|brighten|bedroom|living|kitchen|hallway|bathroom|ac|a\/c|air\s*condition|thermostat|temperature|temp|fan|cool|heat|eco|remind|reminder|reminders|everyday|every\s*day|daily|schedule|alarm|med|meds|medication|medications|medicine|medicines|pill|pills|tablet|prescription|aspirin|lisinopril|calcium|metformin|dose|dosage|took|taken|swallowed|mark|unmark|mistake|finish|finished|complete|completed|done|next\s*day|tomorrow)\b/i;

// Ultra-fast SSE Streaming Endpoint for General Q&A (no JSON schema overhead)
app.post('/api/assistant/stream', async (req, res) => {
  try {
    const { prompt, homeContext, conversationHistory } = req.body;
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const residentName = (homeContext?.userName || 'there').split(' ')[0];
    const currentTimeStr = homeContext?.currentTime || new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const currentDateStr = homeContext?.currentDate || new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const weatherStr = homeContext?.weather || 'Clear skies';

    const systemInstruction = `You are HARMONY, a warm, helpful voice assistant for ${residentName}. Time: ${currentTimeStr}, Date: ${currentDateStr}, Weather: ${weatherStr}. Reply clearly in 1 to 2 short plain-English sentences suitable for Text-to-Speech. Never use markdown, bullet points, or emojis.`;

    const contents: any[] = [];
    if (Array.isArray(conversationHistory) && conversationHistory.length > 0) {
      for (const msg of conversationHistory.slice(-4)) {
        if (msg && msg.text) {
          contents.push({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: String(msg.text) }],
          });
        }
      }
    }
    contents.push({ role: 'user', parts: [{ text: prompt }] });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const streamModel = async (model: string, thinkingLevel: ThinkingLevel) => {
      const stream = await ai.models.generateContentStream({
        model,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel },
        },
      });
      for await (const chunk of stream) {
        const piece = chunk.text;
        if (piece) {
          res.write(`data: ${JSON.stringify({ delta: piece })}\n\n`);
        }
      }
    };

    try {
      await streamModel('gemini-3.1-flash-lite', ThinkingLevel.MINIMAL);
    } catch (err: any) {
      console.warn('gemini-3.1-flash-lite stream error, falling back to gemini-4-hydrogen:', err?.message || err);
      await streamModel('gemini-4-hydrogen', ThinkingLevel.LOW);
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (error: any) {
    console.error('Error streaming AI voice response:', error);
    if (!res.headersSent) {
      return res.status(502).json({ error: error?.message || 'Failed to stream AI response' });
    }
    res.write(`data: ${JSON.stringify({ error: error?.message || 'Stream interrupted' })}\n\n`);
    res.end();
  }
});

// Universal Audio Transcription Endpoint (MediaRecorder fallback for browsers/WebViews without Web Speech API)
app.post('/api/assistant/transcribe', async (req, res) => {
  try {
    const { audioBase64, mimeType } = req.body;
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      return res.status(400).json({ error: 'Audio data is required' });
    }

    const cleanMime =
      typeof mimeType === 'string' && mimeType.startsWith('audio/')
        ? mimeType.split(';')[0].trim()
        : 'audio/webm';

    const audioPart = {
      inlineData: {
        mimeType: cleanMime,
        data: audioBase64,
      },
    };

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          audioPart,
          {
            text: 'Transcribe this spoken smart-home voice command accurately into plain text. Return only the spoken words with no commentary or markdown.',
          },
        ],
      },
    });

    const transcript = (response.text || '').replace(/[*#_~`]/g, '').trim();
    return res.json({ transcript });
  } catch (error: any) {
    console.error('Error transcribing voice audio:', error);
    return res.status(502).json({
      error: error?.message || 'Failed to transcribe audio',
    });
  }
});

// AI Voice Assistant Q&A, Multi-turn Disambiguation, and Smart Reasoning Endpoint
app.post('/api/assistant/chat', async (req, res) => {
  try {
    const { prompt, homeContext, conversationHistory } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const residentName = (homeContext?.userName || 'there').split(' ')[0];
    const currentTimeStr = homeContext?.currentTime || new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const currentDateStr = homeContext?.currentDate || new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const weatherStr = homeContext?.weather || 'Clear skies';
    const remindersStr = homeContext?.remindersSummary || 'No reminders pending';
    const lightsStr = homeContext?.activeLights || 'All lights off';

    const medsDetailList =
      Array.isArray(homeContext?.medications) && homeContext.medications.length > 0
        ? homeContext.medications
            .map((m: any) => `${m.id}: ${m.name} (${m.dosage}, ${m.timing}) [${m.takenToday ? `TAKEN ${m.takenAt || ''}` : 'PENDING'}]`)
            .join('; ')
        : homeContext?.medicationsSummary || 'None';

    const acObj = homeContext?.ac;
    const acStatusSummary = `${acObj?.power === false ? 'OFF' : 'ON'}, target ${acObj?.targetTemp || homeContext?.indoorTemp || 72}°F (now ${acObj?.currentTemp || 70}°F), fan ${(acObj?.fan || 'auto').toUpperCase()}, mode ${(acObj?.mode || 'cool').toUpperCase()}`;

    // Keep last 6 turns (3 exchanges) for multi-turn context with minimal token latency
    const contents: any[] = [];
    if (Array.isArray(conversationHistory) && conversationHistory.length > 0) {
      const recentHistory = conversationHistory.slice(-6);
      for (const msg of recentHistory) {
        if (msg && msg.text) {
          contents.push({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: String(msg.text) }],
          });
        }
      }
    }
    contents.push({
      role: 'user',
      parts: [{ text: prompt }],
    });

    const lastModelTurn = Array.isArray(conversationHistory) && conversationHistory.length > 0
      ? conversationHistory[conversationHistory.length - 1]
      : null;
    const needsStructuredActions =
      ACTION_INTENT_REGEX.test(prompt) ||
      Boolean(lastModelTurn && lastModelTurn.role === 'model' && String(lastModelTurn.text || '').includes('?'));

    let reply = '';
    let actions: any[] = [];
    let clarificationNeeded = false;

    const parseAiJson = (rawText: string) => {
      try {
        const parsed = JSON.parse(rawText);
        return {
          reply: parsed.reply || '',
          actions: Array.isArray(parsed.actions) ? parsed.actions : [],
          clarificationNeeded: Boolean(parsed.clarificationNeeded),
        };
      } catch {
        return { reply: rawText, actions: [], clarificationNeeded: false };
      }
    };

    const systemInstruction = needsStructuredActions
      ? `You are HARMONY, a warm, fast voice smart-home and health assistant for ${residentName}.
Context: Time ${currentTimeStr} | Date ${currentDateStr} | Weather ${weatherStr} | AC ${acStatusSummary} | Lights ${lightsStr} | Reminders: ${remindersStr} | Meds: ${medsDetailList}.
Rules:
- Reply in 1-2 short, warm plain-English sentences for Text-to-Speech. Never use markdown (*, #, -, emojis).
- Navigation: Whenever the user asks to open, view, show, or go to ANY app page/screen, you MUST emit {type:"navigate", screen} where screen is one of: "dashboard" (home), "camera" (cameras/doorbell/video), "reminders", "medications" (pills/medicine), "appliances" (lights/AC/thermostat), "location" (map/GPS/geofence), "emergency" (emergency/SOS/contacts), "settings" (preferences/profile/text size/pendant), or "caregiver_overview". Never claim you opened a page without emitting the navigate action.
- Reminders: To create a reminder, emit {type:"add_reminder", reminderTitle, reminderTime:"hh:mm AM/PM", scheduleType}. Use scheduleType:"daily" whenever user says everyday/every day/daily/repeat/recurring/every morning/evening/night; otherwise "today". To complete: {type:"complete_reminder", reminderTitle}.
- Medications: Adding a pill/medicine ALWAYS uses {type:"add_medication", medicationName, dosage, timing, frequency:"Daily", instructions:"Take with water"} and NEVER add_reminder. Taking a pill emits {type:"mark_medication", medicationId, medicationName} using exact ID from Meds. Mistakenly marked pill: if multiple taken and unnamed, ask which one (clarificationNeeded:true); else emit {type:"unmark_medication", medicationId, medicationName}.
- Smart Home: Lights -> turn_light_on / turn_light_off / set_light_brightness (with roomKey: bedroom|living|kitchen|hallway|bathroom|all and brightness 10-100). AC -> set_ac_power (power:bool), set_ac_temp (targetTemp:number, strictly limited to 60–90°F — if the user requests below 60 or above 90, clamp targetTemp to 60 or 90 and kindly tell them the safe limit is 60 to 90 degrees Fahrenheit), set_ac_fan (fan:on|auto|off), set_ac_mode (mode:cool|heat|eco).
- General Q&A: Answer clearly and concisely with actions:[].`
      : `You are HARMONY, a warm, helpful voice assistant for ${residentName}. Time: ${currentTimeStr}, Date: ${currentDateStr}, Weather: ${weatherStr}. Reply clearly in 1 to 2 short plain-English sentences for Text-to-Speech. Never use markdown, bullet points, or emojis.`;

    const buildConfig = (thinkingLevel: ThinkingLevel) =>
      needsStructuredActions
        ? {
            systemInstruction,
            thinkingConfig: { thinkingLevel },
            responseMimeType: 'application/json',
            responseSchema: assistantResponseSchema,
          }
        : {
            systemInstruction,
            thinkingConfig: { thinkingLevel },
          };

    // Primary: gemini-3.1-flash-lite with ThinkingLevel.MINIMAL for sub-second voice latency
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents,
        config: buildConfig(ThinkingLevel.MINIMAL),
      });

      if (needsStructuredActions) {
        const parsed = parseAiJson(response.text?.trim() || '');
        reply = parsed.reply;
        actions = parsed.actions;
        clarificationNeeded = parsed.clarificationNeeded;
      } else {
        reply = response.text?.trim() || '';
      }
    } catch (err: any) {
      console.warn('gemini-3.1-flash-lite error, falling back to gemini-4-hydrogen:', err?.message || err);
      try {
        const fallbackResponse = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: buildConfig(ThinkingLevel.LOW),
        });
        if (needsStructuredActions) {
          const parsed = parseAiJson(fallbackResponse.text?.trim() || '');
          reply = parsed.reply;
          actions = parsed.actions;
          clarificationNeeded = parsed.clarificationNeeded;
        } else {
          reply = fallbackResponse.text?.trim() || '';
        }
      } catch (fallbackErr: any) {
        console.error('Gemini fallback also failed:', fallbackErr);
        return res.status(502).json({
          error: fallbackErr?.message || 'Unable to reach AI assistant right now.',
        });
      }
    }

    // Strip any residual markdown asterisks or formatting so TTS sounds pristine
    let cleanSpeech = reply
      .replace(/[*#_~`]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    // Normalize and guarantee actions for lighting, AC, and Fan
    actions = actions.map((act: any) => {
      if (act.type === 'set_light_brightness') {
        if (typeof act.brightness !== 'number' || isNaN(act.brightness) || act.brightness <= 0) {
          const m = prompt.match(/(\d+)\s*(?:%|percent)?/);
          if (m) act.brightness = parseInt(m[1], 10);
          else act.brightness = 80;
        }
        act.brightness = Math.max(10, Math.min(100, act.brightness));
      }
      if (act.type === 'set_ac_fan' || act.fan !== undefined) {
        act.type = 'set_ac_fan';
        if (!act.fan || (act.fan !== 'on' && act.fan !== 'auto' && act.fan !== 'off')) {
          const lp = prompt.toLowerCase();
          if (lp.includes('auto')) act.fan = 'auto';
          else if (lp.includes('off')) act.fan = 'off';
          else act.fan = 'on';
        }
      }
      if (act.type === 'set_ac_power' || act.power !== undefined) {
        act.type = 'set_ac_power';
        if (typeof act.power !== 'boolean') {
          act.power = !prompt.toLowerCase().includes('off');
        }
      }
      if (act.type === 'set_ac_mode' || act.mode !== undefined) {
        act.type = 'set_ac_mode';
        if (!act.mode || (act.mode !== 'cool' && act.mode !== 'heat' && act.mode !== 'eco')) {
          const lp = prompt.toLowerCase();
          if (lp.includes('heat') || lp.includes('warm')) act.mode = 'heat';
          else if (lp.includes('eco')) act.mode = 'eco';
          else act.mode = 'cool';
        }
      }
      if (act.type === 'add_reminder') {
        if (!act.reminderTime && act.timing) {
          act.reminderTime = act.timing;
        }
        const isEveryday = /\b(?:everyday|every\s*day|daily|each\s*day|every\s*morning|every\s*night|every\s*evening|every\s*afternoon|recurring|repeat|repeating)\b/i.test(prompt);
        if (isEveryday) {
          act.scheduleType = 'daily';
        }
      }
      return act;
    });

    // Safety fallback: if prompt clearly asks for fan control and no fan action was generated
    const lowerP = prompt.toLowerCase();
    if (lowerP.includes('fan') && !actions.some((a: any) => a.type === 'set_ac_fan')) {
      let fSetting: 'on' | 'auto' | 'off' = 'on';
      if (lowerP.includes('auto')) fSetting = 'auto';
      else if (lowerP.includes('off')) fSetting = 'off';
      actions.push({ type: 'set_ac_fan', fan: fSetting });
    }

    // Safety check: Add Medication intent (CRITICAL: Never add medication as a reminder)
    const isAddMedicationIntent =
      (/add.*(?:medication|medicine|pill|prescription)/i.test(lowerP) ||
       /(?:to|into|on).*(?:medication|medicine|pill)\s*(?:list|schedule)/i.test(lowerP) ||
       (/(?:new|add)\s*(?:medication|medicine|pill|prescription)/i.test(lowerP)));

    if (isAddMedicationIntent) {
      // Discard any erroneous add_reminder actions generated by AI
      actions = actions.filter((a: any) => a.type !== 'add_reminder');

      if (!actions.some((a: any) => a.type === 'add_medication')) {
        // Extract dosage
        const doseMatch = prompt.match(/(\d+\s*(?:mg|mcg|ml|tablets?|pills?|capsules?))/i);
        const parsedDosage = doseMatch ? doseMatch[1] : 'Prescribed dose';

        // Extract time
        const timeMatch = prompt.match(/(?:at|for|by)?\s*(\d{1,2}(?::\d{2})?)\s*(am|pm|a\.m\.|p\.m\.)/i);
        let parsedTiming = '08:00 AM (Morning)';
        if (timeMatch) {
          let rawHourMin = timeMatch[1];
          const isPM = /pm|p\.m\./i.test(timeMatch[2]);
          if (!rawHourMin.includes(':')) rawHourMin = `${rawHourMin}:00`;
          const [hStr, mStr] = rawHourMin.split(':');
          const formatted = `${String(parseInt(hStr, 10)).padStart(2, '0')}:${mStr} ${isPM ? 'PM' : 'AM'}`;
          parsedTiming = `${formatted} (${isPM ? 'Evening' : 'Morning'})`;
        }

        // Extract clean medication name
        let cleanMedName = prompt
          .replace(/add (?:a )?(?:new )?(?:medicine|medication|pill|prescription) (?:to my medication list|to my medicine list|to my medications|to my medicines|to medication list|to medicine list|for me)?/gi, '')
          .replace(/(?:to my medication list|to my medicine list|to my medications|to my medicines|to medication list|to medicine list)/gi, '')
          .replace(/add (?:a )?(?:new )?/gi, '')
          .replace(/(?:at|for|by)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)/gi, '')
          .replace(/(\d+\s*(?:mg|mcg|ml|tablets?|pills?|capsules?))/gi, '')
          .replace(/\b(?:daily|every day|every morning|every night|tonight|today|tomorrow)\b/gi, '')
          .replace(/please/gi, '')
          .trim();

        cleanMedName = cleanMedName.replace(/^(?:a |an |the )/i, '').replace(/[\.,!]+$/, '').trim();
        if (cleanMedName.length < 2 || /^(?:medicine|medication|pill)$/i.test(cleanMedName)) {
          cleanMedName = 'New Medication';
        } else {
          cleanMedName = cleanMedName.charAt(0).toUpperCase() + cleanMedName.slice(1);
        }

        actions.push({
          type: 'add_medication',
          medicationName: cleanMedName,
          dosage: parsedDosage,
          timing: parsedTiming,
          frequency: 'Daily',
          instructions: 'Take with water',
        });

        cleanSpeech = `I have added ${cleanMedName} to your medication list, ${residentName}.`;
      }
    }

    // Safety fallback: Reminder creation
    const isReminderCreation =
      !isAddMedicationIntent &&
      (lowerP.includes('remind me') || lowerP.includes('add a reminder') || lowerP.includes('set a reminder') || lowerP.includes('new reminder') || (lowerP.includes('reminder') && (lowerP.includes('create') || lowerP.includes('make') || lowerP.includes('add') || lowerP.includes('set')))) &&
      !lowerP.includes('what are') && !lowerP.includes('check reminder');

    if (isReminderCreation && !actions.some((a: any) => a.type === 'add_reminder')) {
      // Extract time e.g. "8:00 p.m.", "8:00pm", "8 pm", "10:30 AM"
      const timeMatch = prompt.match(/(?:at|for|by)?\s*(\d{1,2}(?::\d{2})?)\s*(am|pm|a\.m\.|p\.m\.)/i);
      let parsedTime = '08:00 PM';
      if (timeMatch) {
        let rawHourMin = timeMatch[1];
        const isPM = /pm|p\.m\./i.test(timeMatch[2]);
        if (!rawHourMin.includes(':')) {
          rawHourMin = `${rawHourMin}:00`;
        }
        const [hStr, mStr] = rawHourMin.split(':');
        const hNum = parseInt(hStr, 10);
        const formattedHour = String(hNum).padStart(2, '0');
        parsedTime = `${formattedHour}:${mStr} ${isPM ? 'PM' : 'AM'}`;
      }

      // Extract clean title
      let cleanTitle = prompt
        .replace(/add a reminder (?:for me to|to)?/i, '')
        .replace(/remind me (?:for me to|to)?/i, '')
        .replace(/set (?:a )?(?:daily )?reminder (?:for me to|to)?/i, '')
        .replace(/please/i, '')
        .replace(/(?:at|for|by)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)/i, '')
        .replace(/\b(?:everyday|every\s*day|daily|each\s*day|every\s*morning|every\s*night|every\s*evening|every\s*afternoon|tonight|today|tomorrow|morning|afternoon|evening|night)\b/gi, '')
        .replace(/^(?:to|for me to|for me)\s+/i, '')
        .trim();

      const isDaily = /\b(?:everyday|every\s*day|daily|each\s*day|every\s*morning|every\s*night|every\s*evening|every\s*afternoon|recurring|repeat|repeating)\b/i.test(prompt);

      // If user said "remind me everyday" without a new title, inherit title from previous reminder in context
      const existingReminders = Array.isArray(homeContext?.reminders) ? homeContext.reminders : [];
      if (cleanTitle.length < 2 || /^(?:it|that|the same|something)$/i.test(cleanTitle)) {
        if (existingReminders.length > 0) {
          const lastRem = existingReminders[existingReminders.length - 1];
          cleanTitle = lastRem.title;
          parsedTime = lastRem.time || parsedTime;
        } else {
          cleanTitle = 'Personal Reminder';
        }
      } else {
        cleanTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
      }

      const scheduleType = isDaily ? 'daily' : 'today';
      actions.push({
        type: 'add_reminder',
        reminderTitle: cleanTitle,
        reminderTime: parsedTime,
        scheduleType,
      });
    }

    // Safety fallback: Medication taken affirmative action
    const isMedNegation = /didn't|did not|haven't|have not|unmark|mistake|wrong|cancel|not taken/i.test(lowerP);
    const isMedInquiry = lowerP.endsWith('?') || /did i|have i|do i|should i|what|which|when|status|check/i.test(lowerP);
    const isMedAffirmative =
      !isMedNegation &&
      !isMedInquiry &&
      (/took|taken|swallowed|drank|mark.*taken/i.test(lowerP)) &&
      (/pill|pills|med|meds|medication|medicine|aspirin|lisinopril|calcium/i.test(lowerP));

    if (isMedAffirmative && !actions.some((a: any) => a.type === 'mark_medication')) {
      const meds = Array.isArray(homeContext?.medications) ? homeContext.medications : [];
      // Match by name first
      let matched = meds.find((m: any) => {
        const lowerName = (m.name || '').toLowerCase();
        return lowerP.includes(lowerName) || lowerName.split(/\s+/).some((part: string) => part.length >= 4 && lowerP.includes(part));
      });
      // If not named specifically, pick first untaken medication
      if (!matched) {
        matched = meds.find((m: any) => !m.takenToday);
      }
      if (matched) {
        actions.push({
          type: 'mark_medication',
          medicationId: matched.id,
          medicationName: matched.name,
        });
      }
    }

    // Safety fallback: Screen navigation intent (guarantees page actually opens if user or AI indicated navigation)
    const validScreens = new Set([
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
    actions = actions.map((act: any) => {
      if (act.type === 'navigate' && typeof act.screen === 'string') {
        const s = act.screen.toLowerCase().trim();
        if (s === 'home' || s === 'main') act.screen = 'dashboard';
        else if (s === 'cameras' || s === 'cam' || s === 'doorbell') act.screen = 'camera';
        else if (s === 'meds' || s === 'pills' || s === 'medicine' || s === 'medication') act.screen = 'medications';
        else if (s === 'reminder') act.screen = 'reminders';
        else if (s === 'lights' || s === 'ac' || s === 'thermostat' || s === 'appliance') act.screen = 'appliances';
        else if (s === 'map' || s === 'gps') act.screen = 'location';
        else if (s === 'sos' || s === 'contacts') act.screen = 'emergency';
        else if (s === 'setting' || s === 'preferences' || s === 'profile') act.screen = 'settings';
        else if (s === 'caregiver') act.screen = 'caregiver_overview';
        else act.screen = s;
      }
      return act;
    });

    const hasValidNavigate = actions.some((a: any) => a.type === 'navigate' && validScreens.has(a.screen));
    const hasMutatingAction = actions.some((a: any) => a.type && a.type !== 'none' && a.type !== 'navigate');
    if (!hasValidNavigate && !hasMutatingAction) {
      const wantsNav =
        /\b(?:open|go\s+to|navigate\s+to|switch\s+to|take\s+me\s+to|bring\s+me\s+to|pull\s+up|bring\s+up|show\s+(?:me\s+)?(?:the\s+)?|view)\b/i.test(lowerP) ||
        /\b(?:opening|opened|taking\s+you\s+to|switching\s+to|navigating\s+to)\b/i.test(cleanSpeech.toLowerCase());
      if (wantsNav) {
        const combined = `${lowerP} ${cleanSpeech.toLowerCase()}`;
        let inferredScreen: string | null = null;
        if (/\b(?:caregiver\s+(?:dashboard|overview|portal))\b/i.test(combined)) inferredScreen = 'caregiver_overview';
        else if (/\b(?:camera|cameras|doorbell|front\s+door|front\s+porch|video\s+feed|live\s+feed)\b/i.test(combined)) inferredScreen = 'camera';
        else if (/\b(?:location|map|gps|geofence|safe\s+zone)\b/i.test(combined)) inferredScreen = 'location';
        else if (/\b(?:medication|medications|medicine|medicines|meds|pills?)\b/i.test(combined)) inferredScreen = 'medications';
        else if (/\b(?:reminder|reminders|schedule)\b/i.test(combined)) inferredScreen = 'reminders';
        else if (/\b(?:appliance|appliances|lights?|lighting|thermostat|climate)\b/i.test(combined)) inferredScreen = 'appliances';
        else if (/\b(?:emergency|sos|contacts?)\b/i.test(combined)) inferredScreen = 'emergency';
        else if (/\b(?:settings?|preferences?|profile|accessibility|pendant|font\s+size|text\s+size)\b/i.test(combined)) inferredScreen = 'settings';
        else if (/\b(?:home\s+(?:page|screen)|dashboard|main\s+screen)\b/i.test(combined)) inferredScreen = 'dashboard';

        if (inferredScreen) {
          actions.push({ type: 'navigate', screen: inferredScreen });
        }
      }
    }

    return res.json({
      reply: cleanSpeech || `It is currently ${currentTimeStr}, ${residentName}. How can I assist you?`,
      actions,
      clarificationNeeded,
    });
  } catch (error: any) {
    console.error('Error generating AI voice response:', error);
    return res.status(500).json({
      error: error.message || 'Failed to process AI response',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Home Full-Stack Server running on port ${PORT}`);
  });
}

startServer();
