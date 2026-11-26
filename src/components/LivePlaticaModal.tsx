import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Mic, MicOff, Phone, Volume2, X } from 'lucide-react';
import type { CardId, CardState, EligibilityResult, Sexo } from '../types';
import {
  buildFamilyShareText,
  compartirGuiaFamilia,
  crearRecordatorioICS,
  llamarLineaBienestar,
  stopSpeaking,
} from '../utils/actions';

interface LivePlaticaModalProps {
  edad: number;
  sexo: Sexo;
  elegibilidad: EligibilityResult;
  cartas: CardState[];
  onOpenScanner: (cardId: CardId) => void;
  onMarkAllSent: () => void;
  onClose: () => void;
}

interface PendingToolCall {
  id: string;
  name: 'crearRecordatorio' | 'llamarBienestar' | 'compartirGuia' | 'abrirEscaner';
  args: Record<string, unknown>;
  preguntaConfirmacion: string;
}

type LiveStatus = 'connecting' | 'ready' | 'error';

function float32ToBase64Pcm16(samples: Float32Array, sourceRate: number): string {
  const targetRate = 16000;
  let resampled: Float32Array;

  if (sourceRate === targetRate) {
    resampled = samples;
  } else {
    const ratio = sourceRate / targetRate;
    const targetLength = Math.max(1, Math.round(samples.length / ratio));
    resampled = new Float32Array(targetLength);
    for (let i = 0; i < targetLength; i += 1) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = samples[idx] ?? 0;
      const s1 = samples[Math.min(idx + 1, samples.length - 1)] ?? s0;
      resampled[i] = s0 + (s1 - s0) * frac;
    }
  }

  const bytes = new Uint8Array(resampled.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < resampled.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, resampled[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }

  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLen = binary.length;
  const sampleCount = Math.floor(byteLen / 2);
  const bytes = new Uint8Array(sampleCount * 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

function buildConfirmationQuestion(
  name: PendingToolCall['name'],
  args: Record<string, unknown>
): string {
  if (name === 'crearRecordatorio') {
    const dias = Number(args.diasDesdeHoy || 7);
    const motivo = String(args.motivo || 'revisar el registro de su pensión');
    return `¿Quiere que guarde un recordatorio en ${dias} días para "${motivo}"?`;
  }
  if (name === 'llamarBienestar') {
    return '¿Quiere abrir la llamada gratis a la Línea del Bienestar (800 639 42 64)?';
  }
  if (name === 'compartirGuia') {
    return '¿Quiere enviar sus 4 cartas y pasos a su familia ahora?';
  }
  const cartaNombres: Record<string, string> = {
    ine: '1 La INE',
    curp: '2 La CURP',
    acta: '3 El Acta',
    recibo: '4 El Recibo',
  };
  const carta = String(args.carta || 'ine');
  return `¿Quiere abrir la cámara para revisar la carta ${cartaNombres[carta] || carta}?`;
}

function appendTranscriptChunk(prev: string, chunk: string): string {
  const cleanChunk = chunk.trim();
  if (!cleanChunk) return prev;
  if (!prev) return cleanChunk;
  if (chunk.startsWith(' ') || /[.,!?¡¿]$/.test(prev)) {
    return `${prev} ${cleanChunk}`.replace(/\s+/g, ' ').trim();
  }
  return `${prev}${chunk}`.replace(/\s+/g, ' ').trim();
}

export function LivePlaticaModal({
  edad,
  sexo,
  elegibilidad,
  cartas,
  onOpenScanner,
  onMarkAllSent,
  onClose,
}: LivePlaticaModalProps) {
  const [status, setStatus] = useState<LiveStatus>('connecting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [userSpeaking, setUserSpeaking] = useState(false);
  const [assistantSpeaking, setAssistantSpeaking] = useState(false);
  const [userTranscript, setUserTranscript] = useState('');
  const [assistantTranscript, setAssistantTranscript] = useState('');
  const [pendingTool, setPendingTool] = useState<PendingToolCall | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const micMutedRef = useRef(false);
  const statusRef = useRef<LiveStatus>('connecting');
  const streamRef = useRef<MediaStream | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const userTurnDoneRef = useRef(false);
  const assistantTurnDoneRef = useRef(false);
  const userSpeakTimerRef = useRef<number | null>(null);
  const assistantSpeakTimerRef = useRef<number | null>(null);
  const isClosingRef = useRef(false);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const stopQueuedOutputAudio = useCallback(() => {
    for (const source of activeSourcesRef.current) {
      try {
        source.stop();
      } catch {
        // Ignore
      }
    }
    activeSourcesRef.current.clear();
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    setAssistantSpeaking(false);
  }, []);

  const cleanupAll = useCallback(() => {
    isClosingRef.current = true;
    stopQueuedOutputAudio();

    if (userSpeakTimerRef.current) {
      window.clearTimeout(userSpeakTimerRef.current);
      userSpeakTimerRef.current = null;
    }
    if (assistantSpeakTimerRef.current) {
      window.clearTimeout(assistantSpeakTimerRef.current);
      assistantSpeakTimerRef.current = null;
    }

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore
        }
      }
      streamRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      try {
        void inputAudioCtxRef.current.close();
      } catch {
        // Ignore
      }
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current) {
      try {
        void outputAudioCtxRef.current.close();
      } catch {
        // Ignore
      }
      outputAudioCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        if (
          wsRef.current.readyState === WebSocket.OPEN ||
          wsRef.current.readyState === WebSocket.CONNECTING
        ) {
          wsRef.current.close();
        }
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }
  }, [stopQueuedOutputAudio]);

  const playIncomingPcm = useCallback((base64Audio: string) => {
    const outCtx = outputAudioCtxRef.current;
    if (!outCtx) return;

    try {
      if (outCtx.state === 'suspended') {
        void outCtx.resume();
      }
      const samples = base64Pcm16ToFloat32(base64Audio);
      if (samples.length === 0) return;

      const buffer = outCtx.createBuffer(1, samples.length, 24000);
      buffer.getChannelData(0).set(samples);

      const source = outCtx.createBufferSource();
      source.buffer = buffer;
      source.connect(outCtx.destination);

      const now = outCtx.currentTime;
      const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
      nextStartTimeRef.current = startAt + buffer.duration;

      activeSourcesRef.current.add(source);
      source.onended = () => {
        activeSourcesRef.current.delete(source);
        if (activeSourcesRef.current.size === 0) {
          setAssistantSpeaking(false);
        }
      };

      setAssistantSpeaking(true);
      if (assistantSpeakTimerRef.current) {
        window.clearTimeout(assistantSpeakTimerRef.current);
      }
      assistantSpeakTimerRef.current = window.setTimeout(() => {
        if (activeSourcesRef.current.size === 0) {
          setAssistantSpeaking(false);
        }
      }, Math.ceil(buffer.duration * 1000) + 400);

      source.start(startAt);
    } catch {
      // Ignore malformed audio chunk
    }
  }, []);

  useEffect(() => {
    stopSpeaking();
    isClosingRef.current = false;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (
      typeof WebSocket === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      !AudioCtx
    ) {
      setStatus('error');
      setErrorMsg(
        'Su navegador no permite plática por voz en vivo. Puede usar el micrófono normal.'
      );
      return;
    }

    let cancelled = false;

    async function startLiveSession() {
      try {
        const outCtx = new AudioCtx!({ sampleRate: 24000 });
        if (outCtx.state === 'suspended') {
          await outCtx.resume();
        }
        if (cancelled) {
          void outCtx.close();
          return;
        }
        outputAudioCtxRef.current = outCtx;
        nextStartTimeRef.current = outCtx.currentTime;

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const inCtx = new AudioCtx!({ sampleRate: 16000 });
        if (inCtx.state === 'suspended') {
          await inCtx.resume();
        }
        if (cancelled) {
          void inCtx.close();
          return;
        }
        inputAudioCtxRef.current = inCtx;

        const source = inCtx.createMediaStreamSource(stream);
        const processor = inCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (event) => {
          if (
            isClosingRef.current ||
            micMutedRef.current ||
            statusRef.current !== 'ready' ||
            !wsRef.current ||
            wsRef.current.readyState !== WebSocket.OPEN
          ) {
            return;
          }

          const channelData = event.inputBuffer.getChannelData(0);
          let sumSq = 0;
          for (let i = 0; i < channelData.length; i += 4) {
            sumSq += channelData[i] * channelData[i];
          }
          const rms = Math.sqrt(sumSq / Math.max(1, channelData.length / 4));
          if (rms > 0.018) {
            setUserSpeaking(true);
            if (userSpeakTimerRef.current) {
              window.clearTimeout(userSpeakTimerRef.current);
            }
            userSpeakTimerRef.current = window.setTimeout(() => {
              setUserSpeaking(false);
            }, 350);
          }

          const base64Audio = float32ToBase64Pcm16(channelData, inCtx.sampleRate);
          wsRef.current.send(JSON.stringify({ type: 'audio', data: base64Audio }));
        };

        source.connect(processor);
        processor.connect(inCtx.destination);

        const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${wsProto}//${window.location.host}/live?edad=${encodeURIComponent(
          String(edad)
        )}&sexo=${encodeURIComponent(sexo)}`;

        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onmessage = (event) => {
          if (isClosingRef.current) return;
          try {
            const msg = JSON.parse(String(event.data)) as {
              type?: string;
              data?: string;
              text?: string;
              message?: string;
              calls?: Array<{
                id?: string;
                name?: string;
                args?: Record<string, unknown>;
              }>;
            };

            if (msg.type === 'ready') {
              statusRef.current = 'ready';
              setStatus('ready');
            } else if (msg.type === 'audio' && msg.data) {
              playIncomingPcm(msg.data);
            } else if (msg.type === 'inputTranscript' && msg.text) {
              setUserTranscript((prev) => {
                const next = userTurnDoneRef.current
                  ? msg.text!.trim()
                  : appendTranscriptChunk(prev, msg.text!);
                userTurnDoneRef.current = false;
                return next;
              });
            } else if (msg.type === 'outputTranscript' && msg.text) {
              setAssistantTranscript((prev) => {
                const next = assistantTurnDoneRef.current
                  ? msg.text!.trim()
                  : appendTranscriptChunk(prev, msg.text!);
                assistantTurnDoneRef.current = false;
                return next;
              });
            } else if (msg.type === 'interrupted') {
              stopQueuedOutputAudio();
              assistantTurnDoneRef.current = true;
            } else if (msg.type === 'turnComplete') {
              userTurnDoneRef.current = true;
              assistantTurnDoneRef.current = true;
            } else if (msg.type === 'toolCall' && msg.calls?.length) {
              const call = msg.calls[0];
              if (
                call.id &&
                (call.name === 'crearRecordatorio' ||
                  call.name === 'llamarBienestar' ||
                  call.name === 'compartirGuia' ||
                  call.name === 'abrirEscaner')
              ) {
                const args = call.args || {};
                setPendingTool({
                  id: call.id,
                  name: call.name,
                  args,
                  preguntaConfirmacion: buildConfirmationQuestion(call.name, args),
                });
              }
            } else if (msg.type === 'error') {
              statusRef.current = 'error';
              setStatus('error');
              setErrorMsg(
                msg.message ||
                  'No pudimos mantener la plática en vivo. Puede usar el micrófono normal.'
              );
              cleanupAll();
            }
          } catch {
            // Ignore malformed message
          }
        };

        ws.onerror = () => {
          if (isClosingRef.current) return;
          statusRef.current = 'error';
          setStatus('error');
          setErrorMsg(
            'No pudimos conectarnos a la plática en vivo. Puede usar el micrófono normal.'
          );
          cleanupAll();
        };

        ws.onclose = () => {
          if (isClosingRef.current) return;
          if (statusRef.current !== 'error') {
            statusRef.current = 'error';
            setStatus('error');
            setErrorMsg(
              'La conexión de voz terminó. Puede regresar o iniciar una nueva plática.'
            );
            cleanupAll();
          }
        };
      } catch (err) {
        if (cancelled) return;
        const isDenied =
          err instanceof DOMException &&
          (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
        statusRef.current = 'error';
        setStatus('error');
        setErrorMsg(
          isDenied
            ? 'No tenemos permiso para usar su micrófono. Puede activarlo en Safari o usar el micrófono normal.'
            : 'No pudimos abrir el micrófono en este aparato. Puede usar el micrófono normal o escribir su pregunta.'
        );
        cleanupAll();
      }
    }

    void startLiveSession();

    return () => {
      cancelled = true;
      cleanupAll();
    };
  }, [cleanupAll, edad, playIncomingPcm, sexo, stopQueuedOutputAudio]);

  async function handleConfirmTool() {
    if (!pendingTool) return;
    const call = pendingTool;
    setPendingTool(null);

    if (call.name === 'abrirEscaner') {
      const rawCarta = String(call.args.carta || 'ine');
      const validCarta: CardId =
        rawCarta === 'curp' || rawCarta === 'acta' || rawCarta === 'recibo'
          ? rawCarta
          : 'ine';

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'toolResponse',
            id: call.id,
            name: call.name,
            response: { ok: true, confirmado: true, carta: validCarta },
          })
        );
      }
      cleanupAll();
      onClose();
      onOpenScanner(validCarta);
      return;
    }

    if (call.name === 'crearRecordatorio') {
      const motivo = String(call.args.motivo || 'Revisar registro Pensión Bienestar');
      const dias = Number(call.args.diasDesdeHoy || 7);
      crearRecordatorioICS(motivo, dias);
      setActionFeedback('Listo: guardamos el recordatorio en su calendario.');
    } else if (call.name === 'llamarBienestar') {
      setActionFeedback('Abriendo llamada gratis al 800 639 42 64…');
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'toolResponse',
            id: call.id,
            name: call.name,
            response: { ok: true, confirmado: true },
          })
        );
      }
      llamarLineaBienestar();
      return;
    } else if (call.name === 'compartirGuia') {
      const texto =
        typeof call.args.texto === 'string' && call.args.texto.trim().length > 0
          ? `${call.args.texto.trim()}\n\n${buildFamilyShareText(elegibilidad, cartas)}`
          : buildFamilyShareText(elegibilidad, cartas);
      await compartirGuiaFamilia(texto);
      onMarkAllSent();
      setActionFeedback('Sus 4 cartas quedaron marcadas como ENVIADA.');
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'toolResponse',
          id: call.id,
          name: call.name,
          response: { ok: true, confirmado: true },
        })
      );
    }
  }

  function handleRejectTool() {
    if (!pendingTool) return;
    const call = pendingTool;
    setPendingTool(null);
    setActionFeedback('De acuerdo, no hicimos esa acción.');
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'toolResponse',
          id: call.id,
          name: call.name,
          response: {
            ok: false,
            confirmado: false,
            mensaje: 'La persona prefirió no hacerlo por ahora.',
          },
        })
      );
    }
  }

  function handleTerminar() {
    cleanupAll();
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FBF4E4] text-[#1A1A1A] flex flex-col items-center overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-platica-titulo"
    >
      <div className="w-full max-w-[480px] min-h-dvh flex flex-col justify-between p-4 gap-4">
        {/* Encabezado */}
        <div className="flex items-center justify-between gap-2 border-b-4 border-[#1A1A1A] pb-3">
          <div>
            <p className="text-sm font-bold text-[#1D4E9E]">
              ✦ Plática en vivo con Gemini
            </p>
            <h2 id="live-platica-titulo" className="font-display text-2xl text-[#1A1A1A]">
              Hable con PasoClaro
            </h2>
          </div>
          <span className="bg-[#F5C518] border-2 border-[#1A1A1A] rounded-[8px] px-2.5 py-1 font-bold text-sm tabular-nums shrink-0">
            {edad} años
          </span>
        </div>

        {/* Estado central */}
        {status === 'error' ? (
          <div
            className="loteria-surface bg-[#FBF4E4] p-5 flex flex-col gap-4 my-auto"
            role="alert"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                size={28}
                strokeWidth={2.5}
                className="text-[#C8102E] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="flex flex-col gap-1.5">
                <h3 className="font-display text-xl text-[#1A1A1A]">
                  No pudimos usar la plática en vivo
                </h3>
                <p className="text-lg font-bold text-[#1A1A1A] leading-snug">
                  {errorMsg}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleTerminar}
              aria-label="Regresar al micrófono normal"
              className="loteria-btn w-full bg-[#F5C518] text-[#1A1A1A] font-display text-xl py-4 px-5"
            >
              Regresar al micrófono normal
            </button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col gap-4 justify-center">
            {/* Círculo amarillo grande que pulsa cuando habla */}
            <div className="flex flex-col items-center gap-3 py-2">
              <div className="relative flex items-center justify-center">
                {userSpeaking && !micMuted && status === 'ready' && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full border-4 border-[#1A1A1A] animate-ping opacity-45"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setMicMuted((m) => !m)}
                  disabled={status !== 'ready'}
                  aria-label={
                    micMuted
                      ? 'Activar micrófono en la plática en vivo'
                      : 'Pausar micrófono un momento'
                  }
                  aria-pressed={micMuted}
                  className={`loteria-btn-circle relative w-36 h-36 flex flex-col items-center justify-center gap-1 transition-transform ${
                    micMuted
                      ? 'bg-[#FBF4E4] text-[#1A1A1A]'
                      : assistantSpeaking
                        ? 'bg-[#1D4E9E] text-[#FBF4E4]'
                        : 'bg-[#F5C518] text-[#1A1A1A]'
                  } ${userSpeaking && !micMuted ? 'scale-[1.06]' : 'scale-100'}`}
                >
                  {micMuted ? (
                    <MicOff size={44} strokeWidth={2.75} aria-hidden="true" />
                  ) : assistantSpeaking ? (
                    <Volume2 size={44} strokeWidth={2.75} aria-hidden="true" />
                  ) : (
                    <Mic size={44} strokeWidth={2.75} aria-hidden="true" />
                  )}
                  <span className="font-bold text-sm">
                    {status === 'connecting'
                      ? 'Conectando…'
                      : micMuted
                        ? 'Pausado'
                        : assistantSpeaking
                          ? 'Respondiendo'
                          : 'Escuchando'}
                  </span>
                </button>
              </div>

              <p className="text-lg font-bold text-center text-[#1A1A1A]" aria-live="polite">
                {status === 'connecting'
                  ? 'Abriendo la línea de voz…'
                  : micMuted
                    ? 'Micrófono en pausa. Toque el círculo para hablar.'
                    : userSpeaking
                      ? 'Le escucho… siga hablando con calma.'
                      : assistantSpeaking
                        ? 'PasoClaro le está respondiendo…'
                        : 'Hable normal, como si estuviera en llamada.'}
              </p>
            </div>

            {/* Confirmación Sí / No cuando Gemini propone una acción */}
            {pendingTool && (
              <div
                className="loteria-surface bg-[#F5C518] p-4 flex flex-col gap-3"
                role="alertdialog"
                aria-labelledby="live-tool-confirm-text"
              >
                <p id="live-tool-confirm-text" className="text-lg font-bold text-[#1A1A1A]">
                  {pendingTool.preguntaConfirmacion}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => void handleConfirmTool()}
                    aria-label="Sí, hacer esta acción"
                    className="loteria-btn bg-[#1E7A3C] text-[#FBF4E4] font-display text-xl py-3 flex items-center justify-center gap-2"
                  >
                    <Check size={22} strokeWidth={3} aria-hidden="true" />
                    <span>Sí</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRejectTool}
                    aria-label="No, cancelar esta acción"
                    className="loteria-btn bg-[#FBF4E4] text-[#1A1A1A] font-display text-xl py-3 flex items-center justify-center gap-2"
                  >
                    <X size={22} strokeWidth={3} aria-hidden="true" />
                    <span>No</span>
                  </button>
                </div>
              </div>
            )}

            {actionFeedback && (
              <p
                className="border-4 border-[#1A1A1A] rounded-[10px] bg-[#1E7A3C] text-[#FBF4E4] px-4 py-2.5 font-bold text-base text-center"
                aria-live="polite"
              >
                {actionFeedback}
              </p>
            )}

            {/* Transcripciones en texto grande */}
            <div className="flex flex-col gap-3" aria-live="polite">
              <div className="loteria-surface bg-[#FBF4E4] p-4 flex flex-col gap-1">
                <p className="text-sm font-bold uppercase tracking-wide text-[#1D4E9E]">
                  Usted dijo:
                </p>
                <p className="text-xl font-bold text-[#1A1A1A] leading-snug">
                  {userTranscript || 'Aquí aparecerán sus palabras…'}
                </p>
              </div>

              <div className="loteria-surface bg-[#1D4E9E] text-[#FBF4E4] p-4 flex flex-col gap-1">
                <p className="text-sm font-bold uppercase tracking-wide text-[#F5C518]">
                  PasoClaro responde:
                </p>
                <p className="text-xl font-bold text-[#FBF4E4] leading-snug">
                  {assistantTranscript ||
                    'Pregunte si le toca la pensión, qué papeles llevar o pida un recordatorio.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Único botón rojo en pantalla: Terminar */}
        <div className="pt-2 pb-1">
          <button
            type="button"
            onClick={handleTerminar}
            aria-label="Terminar plática en vivo"
            className="loteria-btn w-full bg-[#C8102E] text-[#FBF4E4] font-display text-2xl py-4 px-5 flex items-center justify-center gap-2.5"
          >
            <Phone size={24} strokeWidth={2.5} aria-hidden="true" />
            <span>Terminar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
