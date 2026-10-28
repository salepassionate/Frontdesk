'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

// SpeechRecognition type declarations for browsers that support it
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

interface ISpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => ISpeechRecognition;
    webkitSpeechRecognition?: new () => ISpeechRecognition;
    _jarvisActiveUtterance?: SpeechSynthesisUtterance | null;
  }
}

export type JarvisVoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';
export type JarvisPersona = 'jarvis' | 'friday' | 'executive';
export type JarvisVoiceCommand = 'approve' | 'reject' | 'minimize';

/** Synthesizes authentic Jarvis sci-fi chimes via Web Audio API oscillators without external asset files */
export function playJarvisChime(
  type: 'wake' | 'thinking' | 'success' | 'alert' | 'test',
  externalCtx?: AudioContext | null,
) {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = externalCtx || new AudioContextClass();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;

    if (type === 'wake') {
      // Ascending double harmonic chime (520Hz -> 780Hz) at clear 0.35 audible gain
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.14);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } else if (type === 'test') {
      // Melodic 4-tone harmonic confirmation (C5 -> E5 -> G5 -> C6)
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const start = now + idx * 0.08;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.35, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.22);
      });
    } else if (type === 'success') {
      // Triad harmonic resolution (440Hz -> 660Hz -> 880Hz)
      [440, 660, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const start = now + idx * 0.08;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.35, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.22);
      });
    } else if (type === 'thinking') {
      // Subtle rhythmic double-ping
      [580, 720].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const start = now + idx * 0.12;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.25, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.14);
      });
    } else if (type === 'alert') {
      // Downward alert tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.18);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  } catch (err) {
    console.warn('Audio chime notice:', err);
  }
}

/** Robust asynchronous system voice loader that waits for browser voices to populate */
export async function getSystemVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const list = window.speechSynthesis.getVoices();
  if (list && list.length > 0) return list;

  return new Promise((resolve) => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      try {
        window.speechSynthesis.removeEventListener('voiceschanged', finish);
      } catch {
        // Ignore
      }
      resolve(window.speechSynthesis.getVoices() || []);
    };

    window.speechSynthesis.addEventListener('voiceschanged', finish);
    setTimeout(finish, 400);
  });
}

/** Intelligently selects the highest quality installed voice for the chosen persona */
export function selectBestVoice(
  voices: SpeechSynthesisVoice[],
  persona: JarvisPersona,
): SpeechSynthesisVoice | undefined {
  if (!voices || voices.length === 0) return undefined;

  if (persona === 'friday') {
    // Warm, clear female AI
    return (
      voices.find((v) => /zira/i.test(v.name)) ||
      voices.find((v) => /jenny/i.test(v.name)) ||
      voices.find((v) => /aria/i.test(v.name)) ||
      voices.find((v) => /samantha/i.test(v.name)) ||
      voices.find((v) => /victoria/i.test(v.name)) ||
      voices.find((v) => /female/i.test(v.name) && v.lang.startsWith('en')) ||
      voices.find((v) => v.lang.startsWith('en-US')) ||
      voices.find((v) => v.lang.startsWith('en')) ||
      voices[0]
    );
  }

  if (persona === 'executive') {
    // Crisp executive advisor
    return (
      voices.find((v) => /david/i.test(v.name)) ||
      voices.find((v) => /george/i.test(v.name)) ||
      voices.find((v) => /guy/i.test(v.name)) ||
      voices.find((v) => /mark/i.test(v.name)) ||
      voices.find((v) => v.lang.startsWith('en-US')) ||
      voices.find((v) => v.lang.startsWith('en')) ||
      voices[0]
    );
  }

  // Jarvis: Resonant executive male advisor
  return (
    voices.find((v) => /david/i.test(v.name)) ||
    voices.find((v) => /daniel/i.test(v.name)) ||
    voices.find((v) => /arthur/i.test(v.name)) ||
    voices.find((v) => /george/i.test(v.name)) ||
    voices.find((v) => /guy/i.test(v.name)) ||
    voices.find((v) => /male/i.test(v.name) && v.lang.startsWith('en')) ||
    voices.find((v) => v.lang.startsWith('en-US')) ||
    voices.find((v) => v.lang.startsWith('en')) ||
    voices[0]
  );
}

export function useJarvisVoice({
  onUserSpoke,
  onVoiceCommand,
}: {
  onUserSpoke: (transcript: string) => Promise<string | void>;
  onVoiceCommand?: (command: JarvisVoiceCommand) => void;
}) {
  const [state, setState] = useState<JarvisVoiceState>('idle');
  const [transcript, setTranscript] = useState('');
  const [jarvisReply, setJarvisReply] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [supported, setSupported] = useState(true);
  const [persona, setPersona] = useState<JarvisPersona>('jarvis');
  const [continuous, setContinuous] = useState(true);
  const [micStatus, setMicStatus] = useState<'idle' | 'prompt' | 'granted' | 'denied'>('idle');
  const [micError, setMicError] = useState<string | null>(null);
  const [activeVoiceName, setActiveVoiceName] = useState<string>('Loading system voice...');

  const recognitionRef = useRef<ISpeechRecognition | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const isSpeakingRef = useRef(false);
  const isThinkingRef = useRef(false);
  const activeUtterancesRef = useRef<SpeechSynthesisUtterance[]>([]);
  const shouldListenRef = useRef(false);

  // Pre-load voices on component mount & inspect active voice
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      void getSystemVoices().then((voices) => {
        const chosen = selectBestVoice(voices, persona);
        if (chosen) {
          setActiveVoiceName(`${chosen.name} (${chosen.lang})`);
        } else {
          setActiveVoiceName('System Default Voice');
        }
      });
    }
  }, [persona]);

  // Load saved persona preference
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('jarvis_persona') as JarvisPersona | null;
      if (saved && ['jarvis', 'friday', 'executive'].includes(saved)) {
        setPersona(saved);
      }
    }
  }, []);

  // Check speech synthesis and recognition support
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hasRec = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
      const hasSynth = 'speechSynthesis' in window;
      setSupported(hasRec && hasSynth);
    }
  }, []);

  // Audio level visualizer loop
  const updateAudioMeter = useCallback(() => {
    if (analyserRef.current && !isSpeakingRef.current) {
      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
      analyserRef.current.getByteFrequencyData(dataArray);

      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
      }
      const avg = sum / dataArray.length;
      const normalized = Math.min(1, avg / 45);
      setAudioLevel(normalized);
    } else if (isSpeakingRef.current) {
      // Dynamic oscillation while Jarvis speaks
      const t = Date.now() / 120;
      const wave = (Math.sin(t) + Math.cos(t * 1.5) + 2) / 4;
      setAudioLevel(0.45 + wave * 0.45);
    }
    animFrameRef.current = requestAnimationFrame(updateAudioMeter);
  }, []);

  // Stop speech synthesis on demand
  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      isSpeakingRef.current = false;
      window.speechSynthesis.cancel();
      activeUtterancesRef.current = [];
      window._jarvisActiveUtterance = null;
      if (shouldListenRef.current && recognitionRef.current) {
        setState('listening');
        try {
          recognitionRef.current.start();
        } catch {
          // Ignore if already active
        }
      } else {
        setState('idle');
      }
    }
  }, []);

  // Bulletproof Speech Synthesis
  const speak = useCallback(
    async (text: string): Promise<void> => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }

      // 1. Clean markdown, emojis, symbols to smooth spoken prose
      const cleanText = text
        .replace(/###?\s*/g, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/_([^_]+)_/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/<[^>]*>/g, '')
        .replace(/[#*~_`•|⚡🎙️🚀📸✨📊✅💡⚠️🔊]/g, '')
        .replace(/\n+/g, '. ')
        .replace(/\s+/g, ' ')
        .trim();

      if (!cleanText) return;

      // 2. Fetch available voices asynchronously
      const voices = await getSystemVoices();
      const selectedVoice = selectBestVoice(voices, persona);
      if (selectedVoice) {
        setActiveVoiceName(`${selectedVoice.name} (${selectedVoice.lang})`);
      }

      // 3. Temporarily PAUSE microphone recognition during speech output
      // This is CRITICAL to prevent acoustic ducking / interference in Windows & Chrome
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }

      // 4. Split sentences so Chromium never drops long texts
      const rawChunks = cleanText.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [cleanText];
      const chunks = rawChunks.map((c) => c.trim()).filter(Boolean);
      if (chunks.length === 0) return;

      // Resume speech synthesis engine if paused
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {
        // Ignore
      }

      return new Promise<void>((resolve) => {
        let chunkIndex = 0;
        isSpeakingRef.current = true;
        setState('speaking');

        let keepAliveTimer: NodeJS.Timeout | null = null;

        const cleanupAndFinish = () => {
          if (keepAliveTimer) {
            clearInterval(keepAliveTimer);
            keepAliveTimer = null;
          }
          isSpeakingRef.current = false;
          activeUtterancesRef.current = [];
          window._jarvisActiveUtterance = null;

          // Resume listening if Voice Mode is active
          if (shouldListenRef.current) {
            setState('listening');
            if (recognitionRef.current && continuous) {
              try {
                recognitionRef.current.start();
              } catch {
                // Ignore
              }
            }
          } else {
            setState('idle');
          }
          resolve();
        };

        // Chromium keepalive: calls resume() every 3.5s to prevent 15-second speech silence bug
        keepAliveTimer = setInterval(() => {
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            if (window.speechSynthesis.speaking) {
              window.speechSynthesis.pause();
              window.speechSynthesis.resume();
            } else if (!isSpeakingRef.current) {
              if (keepAliveTimer) clearInterval(keepAliveTimer);
            }
          }
        }, 3500);

        const speakNextChunk = () => {
          if (chunkIndex >= chunks.length || !isSpeakingRef.current) {
            cleanupAndFinish();
            return;
          }

          const currentSentence = chunks[chunkIndex++];
          const utterance = new SpeechSynthesisUtterance(currentSentence);
          activeUtterancesRef.current.push(utterance);
          // Global anchor prevents Chromium v8 engine garbage collection mid-speech
          window._jarvisActiveUtterance = utterance;

          if (selectedVoice) {
            utterance.voice = selectedVoice;
            utterance.lang = selectedVoice.lang || 'en-US';
          } else {
            utterance.lang = 'en-US';
          }

          utterance.volume = 1.0;
          utterance.pitch = persona === 'friday' ? 1.05 : 0.98;
          utterance.rate = 1.02;

          utterance.onstart = () => {
            isSpeakingRef.current = true;
            setState('speaking');
          };

          utterance.onend = () => {
            speakNextChunk();
          };

          utterance.onerror = (e) => {
            console.warn('[Jarvis Voice] Utterance notice:', e);
            speakNextChunk();
          };

          try {
            window.speechSynthesis.resume();
            window.speechSynthesis.speak(utterance);
          } catch (err) {
            console.error('[Jarvis Voice] Speak error:', err);
            speakNextChunk();
          }
        };

        speakNextChunk();
      });
    },
    [continuous, persona],
  );

  // Start Voice Mode - Audible Chime -> Spoken Greeting -> Microphone Active
  const startJarvis = useCallback(async () => {
    if (typeof window === 'undefined') return;

    try {
      shouldListenRef.current = true;

      // 1. AudioContext initialization on direct user click gesture
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      let audioCtx = audioContextRef.current;
      if (AudioContextClass) {
        if (!audioCtx || audioCtx.state === 'closed') {
          audioCtx = new AudioContextClass();
          audioContextRef.current = audioCtx;
        }
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }
        playJarvisChime('wake', audioCtx);
      }

      // 2. Play greeting and await it BEFORE enabling microphone
      // This guarantees the owner hears Jarvis loud and clear without mic ducking!
      const welcome =
        persona === 'friday'
          ? 'Friday online. Store telemetry and live tools synchronized. How can I assist you today?'
          : 'Jarvis online. Systems active and store live data synchronized. How can I assist you, sir?';
      setJarvisReply(welcome);
      await speak(welcome);

      // 3. Speech Recognition Setup - activates smoothly AFTER greeting finishes
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRec) {
        setSupported(false);
      } else {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';

        rec.onstart = () => {
          if (!isSpeakingRef.current) {
            setState('listening');
          }
          setMicStatus('granted');
          setMicError(null);
        };

        rec.onresult = async (event: SpeechRecognitionEvent) => {
          let interim = '';
          let final = '';

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal) {
              final += res[0].transcript;
            } else {
              interim += res[0].transcript;
            }
          }

          const currentSpoken = (final || interim).trim();
          setTranscript(currentSpoken);

          // When user finishes speaking
          if (final.trim() && !isSpeakingRef.current && !isThinkingRef.current) {
            const lower = final.toLowerCase().trim();

            // Verbal command: Action Approval
            if (
              lower.includes('approve') ||
              lower.includes('confirm') ||
              lower.includes('yes do it') ||
              lower.includes('execute') ||
              lower.includes('apply changes')
            ) {
              if (onVoiceCommand) {
                onVoiceCommand('approve');
                playJarvisChime('success', audioContextRef.current);
                await speak('Executing proposal now, sir.');
                return;
              }
            }

            // Verbal command: Action Rejection
            if (
              lower.includes('reject') ||
              lower.includes('cancel that') ||
              lower.includes('discard') ||
              lower.includes("don't do that")
            ) {
              if (onVoiceCommand) {
                onVoiceCommand('reject');
                playJarvisChime('alert', audioContextRef.current);
                await speak('Proposal cancelled, sir.');
                return;
              }
            }

            // Verbal command: Dismiss / Sleep
            if (
              lower.includes('goodbye jarvis') ||
              lower.includes('jarvis sleep') ||
              lower.includes('minimize') ||
              lower.includes('close voice')
            ) {
              if (onVoiceCommand) {
                onVoiceCommand('minimize');
                await speak('Standing by in background, sir.');
                return;
              }
            }

            // Standard conversational turn
            setState('thinking');
            isThinkingRef.current = true;
            playJarvisChime('thinking', audioContextRef.current);

            try {
              rec.stop();
            } catch {
              // Ignore
            }

            try {
              const reply = await onUserSpoke(final.trim());
              if (reply && shouldListenRef.current) {
                setJarvisReply(reply);
                await speak(reply);
              }
            } finally {
              isThinkingRef.current = false;
            }
          }
        };

        rec.onerror = (e: SpeechRecognitionErrorEvent) => {
          if (e.error === 'not-allowed') {
            setMicStatus('denied');
            setMicError('Microphone permission blocked. Please click the mic icon in your address bar to allow.');
          } else if (e.error !== 'no-speech') {
            console.warn('[Jarvis Voice] Speech recognition notice:', e.error);
          }
        };

        rec.onend = () => {
          if (shouldListenRef.current && !isSpeakingRef.current && !isThinkingRef.current) {
            try {
              rec.start();
            } catch {
              // Ignore
            }
          }
        };

        recognitionRef.current = rec;
        try {
          rec.start();
        } catch {
          // Ignore
        }
      }

      // 4. Non-blocking audio stream for real-time visualizer
      if (navigator?.mediaDevices?.getUserMedia) {
        setMicStatus('prompt');
        navigator.mediaDevices
          .getUserMedia({ audio: true })
          .then((stream) => {
            mediaStreamRef.current = stream;
            setMicStatus('granted');
            if (audioContextRef.current) {
              const source = audioContextRef.current.createMediaStreamSource(stream);
              const analyser = audioContextRef.current.createAnalyser();
              analyser.fftSize = 64;
              source.connect(analyser);
              analyserRef.current = analyser;
              animFrameRef.current = requestAnimationFrame(updateAudioMeter);
            }
          })
          .catch((err) => {
            console.warn('[Jarvis Voice] getUserMedia notice:', err.name || err);
            if (err.name === 'NotAllowedError') {
              setMicStatus('denied');
              setMicError('Microphone permission blocked. Please allow mic in your browser address bar.');
            }
          });
      }
    } catch (err) {
      console.error('[Jarvis Voice] Error in startJarvis:', err);
    }
  }, [onUserSpoke, onVoiceCommand, persona, speak, updateAudioMeter]);

  // Stop Voice Mode completely
  const stopJarvis = useCallback(() => {
    shouldListenRef.current = false;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    stopSpeaking();
    setState('idle');
    setAudioLevel(0);
  }, [stopSpeaking]);

  const switchPersona = useCallback((newPersona: JarvisPersona) => {
    setPersona(newPersona);
    if (typeof window !== 'undefined') {
      localStorage.setItem('jarvis_persona', newPersona);
    }
  }, []);

  // Explicit voice & audio diagnostic test
  const testVoice = useCallback(async (): Promise<{ voiceName: string; ok: boolean }> => {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    let audioCtx = audioContextRef.current;
    if (AudioContextClass) {
      if (!audioCtx || audioCtx.state === 'closed') {
        audioCtx = new AudioContextClass();
        audioContextRef.current = audioCtx;
      }
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      playJarvisChime('test', audioCtx);
    }

    const voices = await getSystemVoices();
    const selectedVoice = selectBestVoice(voices, persona);
    const resolvedName = selectedVoice ? `${selectedVoice.name} (${selectedVoice.lang})` : 'System Default Voice';
    setActiveVoiceName(resolvedName);

    const testMsg =
      persona === 'friday'
        ? 'Friday voice audio output verified and operational.'
        : 'Jarvis audio synthesizer operating at one hundred percent efficiency, sir.';

    setJarvisReply(testMsg);
    await speak(testMsg);

    return { voiceName: resolvedName, ok: true };
  }, [persona, speak]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopJarvis();
    };
  }, [stopJarvis]);

  return {
    state,
    transcript,
    jarvisReply,
    audioLevel,
    supported,
    persona,
    continuous,
    micStatus,
    micError,
    activeVoiceName,
    isSpeaking: state === 'speaking',
    isListening: state === 'listening',
    isThinking: state === 'thinking',
    startJarvis,
    stopJarvis,
    stopSpeaking,
    speak,
    testVoice,
    switchPersona,
    setContinuous,
  };
}
