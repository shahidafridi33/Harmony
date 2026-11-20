/**
 * Web Audio API synthesizer for tactile clicks, emergency sirens, and medication chimes.
 * Manages consistent, locked Text-To-Speech voices across sessions for elderly clarity.
 */

class AudioSynthesizer {
  private ctx: AudioContext | null = null;
  private lockedVoice: SpeechSynthesisVoice | null = null;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private voiceInitialized: boolean = false;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      // Initialize voice on load
      this.initVoice();

      // Listen for async voices population event in browsers (Chrome/Safari)
      if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
        window.speechSynthesis.onvoiceschanged = () => {
          this.initVoice();
        };
      }
    }
  }

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // Soft tactile click for senior UI feedback
  playClick() {
    try {
      const ctx = this.initCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.05);

      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch {
      // Audio autoplay policy fallback
    }
  }

  // Pleasant success chime for taking medication or completing tasks
  playSuccessChime() {
    try {
      const ctx = this.initCtx();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startTime = ctx.currentTime + index * 0.1;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0.15, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.35);
      });
    } catch {
      // Audio fallback
    }
  }

  // Emergency countdown warning beep
  playWarningBeep() {
    try {
      const ctx = this.initCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.setValueAtTime(600, ctx.currentTime + 0.1);

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch {
      // Audio fallback
    }
  }

  // Loud alarm tone when SOS is active
  playSosSiren() {
    try {
      const ctx = this.initCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(750, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(950, ctx.currentTime + 0.25);
      osc.frequency.linearRampToValueAtTime(750, ctx.currentTime + 0.5);

      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch {
      // Audio fallback
    }
  }

  /**
   * Deterministically locks in a single, high-clarity voice and stores the selection
   * so the voice assistant sounds identical every single time without changing.
   */
  private initVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;

    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return this.lockedVoice;

    // 1. Check if we already have a locked voice that exists in the current voice list
    if (this.lockedVoice) {
      const stillValid = voices.find(v => v.voiceURI === this.lockedVoice?.voiceURI);
      if (stillValid) {
        this.lockedVoice = stillValid;
        return stillValid;
      }
    }

    // 2. Check persistent storage for previously locked voice URI
    try {
      const savedURI = localStorage.getItem('senior_assistant_voice_uri');
      if (savedURI) {
        const found = voices.find(v => v.voiceURI === savedURI);
        if (found) {
          this.lockedVoice = found;
          this.voiceInitialized = true;
          return found;
        }
      }
    } catch {
      // Ignore storage errors in restricted iframes
    }

    // 3. Deterministic priority ranking for a consistent, warm, natural English voice
    const englishVoices = voices.filter(v => v.lang.startsWith('en'));

    const preferredCandidate =
      // Standard natural US voices
      englishVoices.find(v => v.lang === 'en-US' && v.name.includes('Google') && !v.name.includes('UK')) ||
      englishVoices.find(v => v.lang === 'en-US' && v.name.includes('Natural')) ||
      englishVoices.find(v => v.name.includes('Samantha')) ||
      englishVoices.find(v => v.name.includes('Alex')) ||
      englishVoices.find(v => v.lang === 'en-US' && v.default) ||
      englishVoices.find(v => v.lang === 'en-US') ||
      englishVoices[0] ||
      voices[0];

    if (preferredCandidate) {
      this.lockedVoice = preferredCandidate;
      this.voiceInitialized = true;
      try {
        localStorage.setItem('senior_assistant_voice_uri', preferredCandidate.voiceURI);
        localStorage.setItem('senior_assistant_voice_name', preferredCandidate.name);
      } catch {
        // Storage fallback
      }
    }

    return this.lockedVoice;
  }

  // Text-To-Speech with elderly-friendly rate, native Android TTS support, and GC protection
  speak(text: string, rate: number = 0.9) {
    if (typeof window === 'undefined' || !text.trim()) return;

    // Prefer native Android TextToSpeech when running inside the HARMONY Android APK
    const nativeVoice = (window as any).HarmonyNativeVoice;
    if (nativeVoice && typeof nativeVoice.speak === 'function') {
      try {
        nativeVoice.speak(text, rate);
        return;
      } catch {
        // Fall through to browser speechSynthesis
      }
    }

    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();

      // Ensure voice is determined
      const voice = this.lockedVoice || this.initVoice();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = rate; // slightly slower for elderly clarity
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      utterance.lang = voice ? voice.lang : 'en-US';

      if (voice) {
        utterance.voice = voice;
      }

      // Retain utterance reference in class instance to prevent browser GC from prematurely canceling speech
      this.activeUtterance = utterance;
      utterance.onend = () => {
        this.activeUtterance = null;
      };
      utterance.onerror = () => {
        this.activeUtterance = null;
      };

      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('Speech synthesis error', e);
    }
  }

  stopSpeech() {
    if (typeof window === 'undefined') return;
    const nativeVoice = (window as any).HarmonyNativeVoice;
    if (nativeVoice && typeof nativeVoice.stopSpeaking === 'function') {
      try {
        nativeVoice.stopSpeaking();
      } catch {
        // ignore
      }
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      this.activeUtterance = null;
    }
  }

  // Return the currently locked voice name for UI transparency if needed
  getLockedVoiceName(): string {
    return this.lockedVoice ? this.lockedVoice.name : 'Standard Clear Assistant';
  }
}

export const soundFx = new AudioSynthesizer();
