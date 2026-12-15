import { ArrowUpRight, Loader2, Mic, MicOff, Square, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  resolveVoiceSearchCommand,
  type VoiceCandidateMatch,
  type VoiceCommandAction,
  type VoiceImpactSimulationAction,
} from '../utils/voiceCommandMatcher';

interface VoiceSearchControlProps {
  corporations: Corporation[];
  activeCorporation: Corporation;
  onSelectCorporation: (corporationId: string) => void;
  onJumpToEntity: (corporationId: string, entityId: string) => void;
  onTriggerImpactSimulation?: (action: VoiceImpactSimulationAction) => void;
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
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return 'audio/webm';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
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
        reject(new Error('Unable to read recorded audio data.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to encode recorded audio clip.'));
    reader.readAsDataURL(blob);
  });
}

const SAMPLE_VOICE_COMMANDS = [
  'Switch to SoftBank',
  'Find Waymo',
  'Increase board diversity',
  'Divest high-risk assets',
];

export function VoiceSearchControl({
  corporations,
  activeCorporation,
  onSelectCorporation,
  onJumpToEntity,
  onTriggerImpactSimulation,
}: VoiceSearchControlProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [queryText, setQueryText] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [barLevels, setBarLevels] = useState<[number, number, number, number, number]>([
    0.18, 0.24, 0.3, 0.24, 0.18,
  ]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);
  const speechRecRef = useRef<BrowserSpeechRecognitionLike | null>(null);
  const speechInterimRef = useRef<string>('');

  const resolution = useMemo(
    () => resolveVoiceSearchCommand(queryText, corporations, activeCorporation.id),
    [queryText, corporations, activeCorporation.id]
  );

  const teardownAudioResources = useCallback(() => {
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
        // Ignore speech recognition teardown errors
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
    setBarLevels([0.18, 0.24, 0.3, 0.24, 0.18]);
  }, []);

  const executeAction = useCallback(
    (action: VoiceCommandAction) => {
      if (action.kind === 'switch-corporation') {
        onSelectCorporation(action.corporation.id);
        setStatusMessage(`Switched to ${action.corporation.name}`);
      } else if (action.kind === 'impact-simulation') {
        onTriggerImpactSimulation?.(action);
        setStatusMessage(action.summaryLabel);
      } else {
        onJumpToEntity(action.corporation.id, action.entity.id);
        setStatusMessage(
          `Located ${action.entity.name} (${action.corporation.shortName})`
        );
      }
      setErrorMessage(null);
      setIsOpen(false);
    },
    [onJumpToEntity, onSelectCorporation, onTriggerImpactSimulation]
  );

  const executeTranscript = useCallback(
    (spokenText: string) => {
      const trimmed = spokenText.trim();
      setQueryText(trimmed);
      if (!trimmed) {
        setErrorMessage('No spoken company or entity name detected. Try speaking again.');
        return;
      }

      const resolved = resolveVoiceSearchCommand(
        trimmed,
        corporations,
        activeCorporation.id
      );

      if (resolved.primaryAction && resolved.primaryAction.confidence >= 72) {
        executeAction(resolved.primaryAction);
        return;
      }

      if (resolved.candidates.length > 0) {
        setStatusMessage(
          `Heard "${trimmed}" - select a matching company or entity below.`
        );
        setErrorMessage(null);
      } else {
        setErrorMessage(
          `No corporation or entity matched "${trimmed}". Try saying a company or executive name.`
        );
      }
    },
    [activeCorporation.id, corporations, executeAction]
  );

  const stopMicrophoneRecording = useCallback(() => {
    setIsRecording(false);
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
        return;
      } catch {
        // Fall through to cleanup if recorder cannot stop cleanly
      }
    }
    const fallbackInterim = speechInterimRef.current.trim();
    teardownAudioResources();
    if (fallbackInterim) {
      executeTranscript(fallbackInterim);
    }
  }, [executeTranscript, teardownAudioResources]);

  const startMicrophoneRecording = useCallback(async () => {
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
        'Microphone API is unavailable in this browser context. Enter a voice command below.'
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

      // Live Web Audio API frequency level analyzer
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const freqData = new Uint8Array(analyser.frequencyBinCount);

        const sampleLevels = () => {
          analyser.getByteFrequencyData(freqData);
          const pick = (idx: number) =>
            Math.max(0.16, Math.min(1, (freqData[idx] ?? 0) / 210));
          setBarLevels([pick(2), pick(5), pick(8), pick(12), pick(16)]);
          rafRef.current = window.requestAnimationFrame(sampleLevels);
        };
        rafRef.current = window.requestAnimationFrame(sampleLevels);
      }

      // Optional parallel browser SpeechRecognition for instant interim feedback
      const SpeechRecCtor = getBrowserSpeechRecognition();
      if (SpeechRecCtor) {
        try {
          const rec = new SpeechRecCtor();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = 'en-US';
          rec.onresult = (event: SpeechRecognitionEventLike) => {
            let combined = '';
            for (let i = 0; i < event.results.length; i += 1) {
              const transcriptPiece = event.results[i]?.[0]?.transcript ?? '';
              combined += `${transcriptPiece} `;
            }
            const clean = combined.trim();
            if (clean) {
              speechInterimRef.current = clean;
              setQueryText(clean);
            }
          };
          rec.start();
          speechRecRef.current = rec;
        } catch {
          // SpeechRecognition may fail in headless browsers; MediaRecorder handles capture
        }
      }

      if (typeof MediaRecorder !== 'undefined') {
        const mimeType = selectSupportedRecorderMime();
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (event: BlobEvent) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = async () => {
          const capturedMime = recorder.mimeType || mimeType || 'audio/webm';
          const chunks = [...audioChunksRef.current];
          const interimTranscript = speechInterimRef.current.trim();
          teardownAudioResources();

          // If browser SpeechRecognition already captured a confident match, execute immediately
          if (interimTranscript.length >= 2) {
            const quickCheck = resolveVoiceSearchCommand(
              interimTranscript,
              corporations,
              activeCorporation.id
            );
            if (quickCheck.primaryAction && quickCheck.primaryAction.confidence >= 80) {
              executeAction(quickCheck.primaryAction);
              return;
            }
          }

          const blob = new Blob(chunks, { type: capturedMime });
          if (blob.size < 120) {
            if (interimTranscript) {
              executeTranscript(interimTranscript);
            } else {
              setStatusMessage(null);
              setErrorMessage('Recording was too short. Speak a company or entity name.');
            }
            return;
          }

          setIsTranscribing(true);
          setStatusMessage('Transcribing spoken command…');
          try {
            const audioBase64 = await blobToBase64(blob);
            const response = await fetch('/api/voice-transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64,
                mimeType: capturedMime,
              }),
            });

            const payload = (await response.json().catch(() => ({}))) as {
              transcript?: string;
              error?: string;
            };

            if (!response.ok) {
              if (interimTranscript) {
                executeTranscript(interimTranscript);
                return;
              }
              throw new Error(
                payload.error || `Voice transcription failed (${response.status}).`
              );
            }

            const finalText = (payload.transcript ?? '').trim() || interimTranscript;
            setStatusMessage(null);
            executeTranscript(finalText);
          } catch (err) {
            setStatusMessage(null);
            setErrorMessage(
              err instanceof Error
                ? err.message
                : 'Unable to transcribe audio clip. You can also submit your query below.'
            );
          } finally {
            setIsTranscribing(false);
          }
        };

        recorder.start(250);
      }

      setIsRecording(true);
      setStatusMessage('Listening via Microphone… speak a company or entity name');

      autoStopTimerRef.current = window.setTimeout(() => {
        stopMicrophoneRecording();
      }, 6000);
    } catch (err) {
      teardownAudioResources();
      setIsRecording(false);
      setStatusMessage(null);
      const isDenied =
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      setErrorMessage(
        isDenied
          ? 'Microphone permission was denied. Allow microphone access or type a voice command below.'
          : err instanceof Error
            ? `Microphone unavailable: ${err.message}`
            : 'Unable to access microphone device.'
      );
    }
  }, [
    activeCorporation.id,
    corporations,
    executeAction,
    executeTranscript,
    stopMicrophoneRecording,
    teardownAudioResources,
  ]);

  useEffect(() => {
    return () => {
      teardownAudioResources();
    };
  }, [teardownAudioResources]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isRecording) {
          stopMicrophoneRecording();
        }
        setIsOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        if (isRecording) {
          stopMicrophoneRecording();
        }
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen, isRecording, stopMicrophoneRecording]);

  const handleSelectCandidate = (candidate: VoiceCandidateMatch) => {
    if (candidate.kind === 'impact-simulation' && candidate.impactAction) {
      executeAction(candidate.impactAction);
      return;
    }
    if (candidate.kind === 'corporation') {
      onSelectCorporation(candidate.corporationId);
    } else if (candidate.entityId) {
      onJumpToEntity(candidate.corporationId, candidate.entityId);
    }
    setErrorMessage(null);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        data-testid="topbar-voice-search-btn"
        aria-label="Voice search corporations or entities"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => {
          setIsOpen((prev) => {
            const next = !prev;
            if (!next && isRecording) {
              stopMicrophoneRecording();
            }
            if (next) {
              window.setTimeout(() => inputRef.current?.focus(), 40);
            }
            return next;
          });
        }}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 cursor-pointer ${
          isRecording
            ? 'bg-rose-600 text-white shadow-sm'
            : isOpen
              ? 'bg-indigo-600/14 text-indigo-950 ring-1 ring-indigo-500/25'
              : 'm3-expressive-btn-tonal'
        }`}
      >
        <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="hidden lg:inline">
          {isRecording ? 'Listening…' : 'Voice Search'}
        </span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Voice-controlled corporate search"
          data-testid="voice-search-popover"
          className="absolute right-0 top-full mt-2 w-[340px] sm:w-[390px] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.24)] ring-1 ring-slate-900/5 p-4 z-50 text-left"
        >
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/80">
            <div className="min-w-0">
              <div className="text-sm font-display font-bold text-slate-950">
                Voice-Controlled Search &amp; Simulation
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Speak a company, entity, or Impact Simulation command like &ldquo;Increase board diversity&rdquo; or &ldquo;Divest high-risk assets&rdquo;.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close voice search"
              onClick={() => {
                if (isRecording) stopMicrophoneRecording();
                setIsOpen(false);
              }}
              className="p-1 rounded-full text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Microphone Capture & Live Web Audio Level Meter */}
          <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                aria-hidden="true"
                className="flex items-center gap-1 h-6 px-1.5 shrink-0"
              >
                {barLevels.map((lvl, idx) => (
                  <span
                    key={idx}
                    className={`w-1 h-5 rounded-full origin-center transition-transform duration-100 ${
                      isRecording ? 'bg-rose-600' : 'bg-indigo-400/70'
                    }`}
                    style={{ transform: `scaleY(${lvl.toFixed(2)})` }}
                  />
                ))}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  {isRecording
                    ? 'Microphone Active'
                    : isTranscribing
                      ? 'Transcribing Audio…'
                      : 'Microphone Ready'}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {statusMessage || 'Say e.g. "Increase board diversity" or "Switch to SoftBank"'}
                </div>
              </div>
            </div>

            {isRecording ? (
              <button
                type="button"
                data-testid="voice-mic-stop-btn"
                onClick={stopMicrophoneRecording}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                <span>Stop &amp; Match</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="voice-mic-start-btn"
                disabled={isTranscribing}
                onClick={() => void startMicrophoneRecording()}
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
                    <span>Speak Name</span>
                  </>
                )}
              </button>
            )}
          </div>

          {errorMessage && (
            <div
              role="alert"
              data-testid="voice-search-error"
              className="mt-2.5 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200/90 flex items-start gap-2 text-xs text-amber-950"
            >
              <MicOff className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Voice Transcript / Command Input */}
          <form
            className="mt-3 flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              executeTranscript(queryText);
            }}
          >
            <label htmlFor="voice-command-input" className="sr-only">
              Spoken transcript or voice command
            </label>
            <input
              ref={inputRef}
              id="voice-command-input"
              data-testid="voice-command-input"
              type="text"
              value={queryText}
              onChange={(e) => {
                setQueryText(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder='Say "Increase board diversity" or "Switch to Toyota"'
              className="flex-1 min-w-0 px-3 py-1.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-indigo-600"
            />
            <button
              type="button"
              data-testid="voice-command-submit"
              onClick={() => executeTranscript(queryText)}
              className="px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Go
            </button>
          </form>

          {/* Quick Sample Spoken Phrases */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
            <span>Try saying:</span>
            {SAMPLE_VOICE_COMMANDS.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => executeTranscript(phrase)}
                className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-800 font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                &ldquo;{phrase}&rdquo;
              </button>
            ))}
          </div>

          {/* Live Ranked Corporation & Entity Matches */}
          {resolution.candidates.length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-slate-200/80">
              <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
                <span>Matched commands, corporations &amp; entities</span>
                <span className="font-mono tabular-nums">{resolution.candidates.length}</span>
              </div>
              <ul className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                {resolution.candidates.map((cand) => (
                  <li key={cand.id}>
                    <button
                      type="button"
                      data-testid={`voice-candidate-${cand.id}`}
                      onClick={() => handleSelectCandidate(cand)}
                      className="w-full py-2 px-2 rounded-lg hover:bg-indigo-50/70 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {cand.label}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {cand.sublabel}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                          {cand.score}%
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
