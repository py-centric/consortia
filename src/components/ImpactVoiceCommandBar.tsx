import { Loader2, Mic, MicOff, Square, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  matchImpactSimulationVoiceCommand,
  type VoiceImpactSimulationAction,
} from '../utils/voiceCommandMatcher';

interface ImpactVoiceCommandBarProps {
  isOpen: boolean;
  onClose: () => void;
  onExecuteCommand: (action: VoiceImpactSimulationAction) => void;
  onRecordingStateChange?: (isRecording: boolean) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface BrowserSpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognitionLike;

function getBrowserSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function selectSupportedRecorderMime(): string {
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof MediaRecorder.isTypeSupported !== 'function'
  ) {
    return 'audio/webm';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        const commaIdx = reader.result.indexOf(',');
        resolve(commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : reader.result);
      } else {
        reject(new Error('Unable to encode recorded audio.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to encode audio clip.'));
    reader.readAsDataURL(blob);
  });
}

const QUICK_SIMULATION_PHRASES = [
  'Increase board diversity',
  'Divest high-risk assets',
  'Sustainability ESG audit',
  'Apply all reforms',
  'Reset baseline',
];

export function ImpactVoiceCommandBar({
  isOpen,
  onClose,
  onExecuteCommand,
  onRecordingStateChange,
}: ImpactVoiceCommandBarProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [barLevels, setBarLevels] = useState<[number, number, number, number, number]>([
    0.2, 0.28, 0.34, 0.28, 0.2,
  ]);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);
  const speechRecRef = useRef<BrowserSpeechRecognitionLike | null>(null);
  const speechInterimRef = useRef<string>('');

  const updateRecordingState = useCallback(
    (next: boolean) => {
      setIsRecording(next);
      onRecordingStateChange?.(next);
    },
    [onRecordingStateChange]
  );

  const teardownAudio = useCallback(() => {
    if (autoStopTimerRef.current !== null) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.onresult = null;
        speechRecRef.current.onerror = null;
        speechRecRef.current.onend = null;
        speechRecRef.current.abort();
      } catch {
        // Ignore teardown errors
      }
      speechRecRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => undefined);
      audioContextRef.current = null;
    }
    mediaRecorderRef.current = null;
    setBarLevels([0.2, 0.28, 0.34, 0.28, 0.2]);
  }, []);

  const handleRunTranscript = useCallback(
    (spokenText: string) => {
      const cleaned = spokenText.trim();
      setTranscript(cleaned);
      if (!cleaned) {
        setErrorMessage(
          'No simulation phrase detected. Try saying "Increase board diversity" or "Divest high-risk assets".'
        );
        return;
      }

      const matched = matchImpactSimulationVoiceCommand(cleaned);
      if (matched) {
        setErrorMessage(null);
        setStatusMessage(`Executed: ${matched.summaryLabel}`);
        onExecuteCommand(matched);
      } else {
        setErrorMessage(
          `Could not match "${cleaned}" to an Impact Simulation lever. Try "Increase board diversity", "Divest high-risk assets", or "Reset baseline".`
        );
      }
    },
    [onExecuteCommand]
  );

  const stopListening = useCallback(() => {
    updateRecordingState(false);
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
        return;
      } catch {
        // Fall through to cleanup
      }
    }
    const interim = speechInterimRef.current.trim();
    teardownAudio();
    if (interim) {
      handleRunTranscript(interim);
    }
  }, [handleRunTranscript, teardownAudio, updateRecordingState]);

  const startListening = useCallback(async () => {
    setErrorMessage(null);
    setStatusMessage('Requesting microphone access…');
    speechInterimRef.current = '';
    audioChunksRef.current = [];

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setStatusMessage(null);
      setErrorMessage(
        'Microphone API is unavailable in this browser. Type or select a simulation command below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const sampleLevels = () => {
          if (!audioContextRef.current) return;
          analyser.getByteFrequencyData(dataArray);
          const pick = (idx: number) =>
            Math.max(0.18, Math.min(1, (dataArray[idx] ?? 0) / 170));
          setBarLevels([pick(1), pick(3), pick(5), pick(7), pick(9)]);
          rafRef.current = window.requestAnimationFrame(sampleLevels);
        };
        sampleLevels();
      }

      const SpeechRec = getBrowserSpeechRecognition();
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.continuous = false;
          rec.interimResults = true;
          rec.lang = 'en-US';
          rec.onresult = (event) => {
            let combined = '';
            let hasFinal = false;
            for (let i = event.resultIndex; i < event.results.length; i += 1) {
              const res = event.results[i];
              const chunk = res?.[0]?.transcript ?? '';
              combined += chunk;
              if (res?.isFinal) hasFinal = true;
            }
            const cleaned = combined.trim();
            if (cleaned) {
              speechInterimRef.current = cleaned;
              setTranscript(cleaned);
              setStatusMessage(`Heard: "${cleaned}"`);
              if (hasFinal) {
                const matched = matchImpactSimulationVoiceCommand(cleaned);
                if (matched) {
                  updateRecordingState(false);
                  teardownAudio();
                  setErrorMessage(null);
                  setStatusMessage(`Executed: ${matched.summaryLabel}`);
                  onExecuteCommand(matched);
                }
              }
            }
          };
          rec.onerror = () => {
            // MediaRecorder fallback will handle transcription on stop
          };
          speechRecRef.current = rec;
          rec.start();
        } catch {
          speechRecRef.current = null;
        }
      }

      if (typeof MediaRecorder !== 'undefined') {
        const mimeType = selectSupportedRecorderMime();
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = () => {
          const capturedSpeech = speechInterimRef.current.trim();
          const recordedBlob = new Blob(audioChunksRef.current, {
            type: mimeType || 'audio/webm',
          });
          teardownAudio();

          if (capturedSpeech) {
            handleRunTranscript(capturedSpeech);
            return;
          }

          if (recordedBlob.size < 400) {
            setErrorMessage(
              'Recording too short. Speak clearly (e.g., "Increase board diversity") and tap Stop.'
            );
            setStatusMessage(null);
            return;
          }

          setIsTranscribing(true);
          setStatusMessage('Transcribing voice command…');
          void (async () => {
            try {
              const audioBase64 = await blobToBase64(recordedBlob);
              const resp = await fetch('/api/voice-transcribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  audioBase64,
                  mimeType: recordedBlob.type || 'audio/webm',
                }),
              });
              const payload = (await resp.json().catch(() => ({}))) as {
                transcript?: string;
                error?: string;
              };
              if (!resp.ok) {
                throw new Error(
                  payload.error || 'Voice transcription service unavailable.'
                );
              }
              if (payload.transcript?.trim()) {
                handleRunTranscript(payload.transcript.trim());
              } else {
                setErrorMessage(
                  'No clear speech detected. Try speaking again or enter a command below.'
                );
              }
            } catch (err) {
              setErrorMessage(
                err instanceof Error
                  ? err.message
                  : 'Unable to transcribe audio. Enter a simulation phrase below.'
              );
            } finally {
              setIsTranscribing(false);
            }
          })();
        };

        recorder.start(250);
      }

      updateRecordingState(true);
      setStatusMessage(
        'Listening - say "Increase board diversity" or "Divest high-risk assets"…'
      );

      autoStopTimerRef.current = window.setTimeout(() => {
        stopListening();
      }, 6500);
    } catch (err) {
      teardownAudio();
      updateRecordingState(false);
      setStatusMessage(null);
      const isDenied =
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      setErrorMessage(
        isDenied
          ? 'Microphone access was blocked. Allow microphone permission or type a command below.'
          : 'Could not access microphone. Enter or click a hands-free command below.'
      );
    }
  }, [
    handleRunTranscript,
    onExecuteCommand,
    stopListening,
    teardownAudio,
    updateRecordingState,
  ]);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 40);
    } else if (isRecording) {
      stopListening();
    }
  }, [isOpen, isRecording, stopListening]);

  useEffect(() => {
    return () => {
      teardownAudio();
    };
  }, [teardownAudio]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="impact-sim-voice-bar"
      role="region"
      aria-label="Hands-free Impact Simulation voice commands"
      className="rounded-2xl bg-slate-50/90 border border-indigo-200/80 px-4 py-3.5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div aria-hidden="true" className="flex items-center gap-1 h-5 shrink-0">
            {barLevels.map((lvl, idx) => (
              <span
                key={idx}
                className={`w-1 h-4 rounded-full origin-center transition-transform duration-100 ${
                  isRecording ? 'bg-rose-600' : 'bg-indigo-500/70'
                }`}
                style={{ transform: `scaleY(${lvl.toFixed(2)})` }}
              />
            ))}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-950">
              {isRecording
                ? 'Listening for Impact Simulation Command…'
                : isTranscribing
                  ? 'Transcribing Voice Command…'
                  : 'Hands-Free Impact Simulation Voice Control'}
            </div>
            <div className="text-[11px] text-slate-600 truncate">
              {statusMessage ||
                'Speak "Increase board diversity", "Divest high-risk assets", "Sustainability ESG audit", or "Reset baseline"'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isRecording ? (
            <button
              type="button"
              data-testid="impact-voice-mic-stop"
              onClick={stopListening}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" aria-hidden="true" />
              <span>Stop &amp; Run</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="impact-voice-mic-start"
              disabled={isTranscribing}
              onClick={() => void startListening()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {isTranscribing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Processing</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Start Listening</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            aria-label="Close voice command bar"
            onClick={() => {
              if (isRecording) stopListening();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          data-testid="impact-voice-error"
          className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-950"
        >
          <MicOff className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form
        className="flex flex-wrap sm:flex-nowrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          handleRunTranscript(transcript);
        }}
      >
        <label htmlFor="impact-voice-command-input" className="sr-only">
          Impact Simulation voice command transcript
        </label>
        <input
          ref={inputRef}
          id="impact-voice-command-input"
          data-testid="impact-voice-input"
          type="text"
          value={transcript}
          onChange={(e) => {
            setTranscript(e.target.value);
            if (errorMessage) setErrorMessage(null);
          }}
          placeholder='Say or enter e.g. "Increase board diversity" or "Divest high-risk assets"'
          className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-indigo-600"
        />
        <button
          type="submit"
          data-testid="impact-voice-submit"
          className="px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          Run Command
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
        <span>Voice phrases:</span>
        {QUICK_SIMULATION_PHRASES.map((phrase) => (
          <button
            key={phrase}
            type="button"
            data-testid={`impact-voice-preset-${phrase.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
            onClick={() => handleRunTranscript(phrase)}
            className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 text-slate-700 hover:text-indigo-900 font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            &ldquo;{phrase}&rdquo;
          </button>
        ))}
      </div>
    </div>
  );
}
