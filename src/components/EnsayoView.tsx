import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Volume2,
} from 'lucide-react';
import requisitos from '../requisitos_bienestar.json';
import type {
  CardState,
  EligibilityResult,
  EnsayoFinalFeedback,
  EnsayoTurn,
} from '../types';
import {
  isSpeechRecognitionSupported,
  speakTextEsMx,
  stopSpeaking,
} from '../utils/actions';
import { BarajeandoLoader } from './LoteriaCard';

interface EnsayoViewProps {
  elegibilidad: EligibilityResult;
  cartas: CardState[];
}

export function EnsayoView({ elegibilidad, cartas }: EnsayoViewProps) {
  const preguntas = requisitos.ensayo_ventanilla;
  const [stepIndex, setStepIndex] = useState(0);
  const [respuestaTexto, setRespuestaTexto] = useState('');
  const [historial, setHistorial] = useState<EnsayoTurn[]>([]);
  const [comentarioServidora, setComentarioServidora] = useState<string | null>(null);
  const [comentarioEsGemini, setComentarioEsGemini] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [errorMic, setErrorMic] = useState<string | null>(null);
  const [finalFeedback, setFinalFeedback] = useState<EnsayoFinalFeedback | null>(null);

  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const micDisponible = isSpeechRecognitionSupported();
  const programaNombre = elegibilidad.programaNombre || 'la Pensión del Bienestar';

  useEffect(() => {
    if (!finalFeedback && stepIndex < preguntas.length) {
      const textoALeer = comentarioServidora
        ? `${comentarioServidora} ${preguntas[stepIndex]}`
        : preguntas[stepIndex];
      speakTextEsMx(textoALeer);
    }
    return () => {
      stopSpeaking();
    };
  }, [stepIndex, finalFeedback]);

  async function enviarRespuesta(textoRaw: string) {
    const respuesta = textoRaw.trim();
    if (!respuesta) return;

    const preguntaActual = preguntas[stepIndex];
    const nuevoHistorial: EnsayoTurn[] = [
      ...historial,
      { pregunta: preguntaActual, respuesta },
    ];
    setHistorial(nuevoHistorial);
    setRespuestaTexto('');
    setCargando(true);
    setErrorMic(null);
    stopSpeaking();

    const siguienteIndex = stepIndex + 1;

    try {
      if (siguienteIndex < preguntas.length) {
        const resp = await fetch('/api/ensayo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'turno',
            stepIndex,
            preguntaActual,
            respuestaUsuario: respuesta,
            programaNombre,
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          comentario?: string;
          fueraDeLinea?: boolean;
        };
        setComentarioServidora(
          data.comentario || 'Muy bien, gracias por responder.'
        );
        setComentarioEsGemini(!data.fueraDeLinea);
        setStepIndex(siguienteIndex);
      } else {
        const resp = await fetch('/api/ensayo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'final',
            programaNombre,
            historial: nuevoHistorial,
            cartasResumen: cartas.map((c) => ({
              tituloCarta: c.tituloCarta,
              sello: c.sello,
              nota: c.nota,
            })),
          }),
        });
        const data = (await resp.json()) as EnsayoFinalFeedback;
        setFinalFeedback(data);
        speakTextEsMx(
          `${data.lo_que_hizo_bien} ${data.lo_que_falto} ${data.mensaje_final}`
        );
      }
    } catch {
      if (siguienteIndex < preguntas.length) {
        setComentarioServidora('Muy bien, pasemos a la siguiente pregunta.');
        setComentarioEsGemini(false);
        setStepIndex(siguienteIndex);
      } else {
        const faltantes = cartas
          .filter((c) => c.sello !== 'LISTO' && c.sello !== 'ENVIADA')
          .map((c) => c.tituloCarta)
          .join(', ');
        const fallback: EnsayoFinalFeedback = {
          lo_que_hizo_bien:
            'Respondió con seguridad todas las preguntas de la ventanilla.',
          lo_que_falto: faltantes
            ? `Recuerde revisar estas cartas antes de ir: ${faltantes}.`
            : 'Ya tiene sus 4 cartas listas en original y copia.',
          mensaje_final: '¡Excelente práctica! Le va a ir muy bien en su módulo.',
          fueraDeLinea: true,
        };
        setFinalFeedback(fallback);
        speakTextEsMx(
          `${fallback.lo_que_hizo_bien} ${fallback.lo_que_falto} ${fallback.mensaje_final}`
        );
      }
    } finally {
      setCargando(false);
    }
  }

  function toggleMicrofono() {
    setErrorMic(null);
    if (escuchando && recognitionRef.current) {
      recognitionRef.current.stop();
      setEscuchando(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };

    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      setErrorMic('Su navegador no tiene micrófono por voz. Escriba su respuesta abajo.');
      return;
    }

    try {
      stopSpeaking();
      const rec = new Recognition();
      rec.lang = 'es-MX';
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setEscuchando(false);
        if (transcript.trim()) {
          setRespuestaTexto(transcript);
          void enviarRespuesta(transcript);
        }
      };

      rec.onerror = () => {
        setEscuchando(false);
        setErrorMic('No se escuchó bien. Intente hablar de nuevo o escriba abajo.');
      };

      rec.onend = () => {
        setEscuchando(false);
      };

      recognitionRef.current = rec;
      setEscuchando(true);
      rec.start();
    } catch {
      setEscuchando(false);
      setErrorMic('No pudimos abrir el micrófono. Escriba su respuesta abajo.');
    }
  }

  function reiniciarEnsayo() {
    stopSpeaking();
    setStepIndex(0);
    setHistorial([]);
    setComentarioServidora(null);
    setComentarioEsGemini(false);
    setFinalFeedback(null);
    setRespuestaTexto('');
    setErrorMic(null);
  }

  return (
    <section className="flex flex-col gap-5 pb-6" aria-labelledby="ensayo-titulo">
      {/* Encabezado Ventanilla del Bienestar */}
      <div className="loteria-surface bg-[#1D4E9E] text-[#FBF4E4] p-4 flex items-center justify-between gap-3">
        <div>
          <h1 id="ensayo-titulo" className="font-display text-2xl leading-tight">
            Ventanilla del Bienestar
          </h1>
          <p className="text-base font-bold text-[#F5C518]">
            Ensayar mi visita con calma
          </p>
        </div>
        <div className="bg-[#F5C518] text-[#1A1A1A] border-2 border-[#1A1A1A] rounded-[8px] px-3 py-1.5 font-display text-lg tabular-nums shrink-0">
          {finalFeedback ? '7 de 7' : `${stepIndex + 1} de ${preguntas.length}`}
        </div>
      </div>

      {cargando && <BarajeandoLoader label="Anotando su respuesta…" progress={80} />}

      {/* Pregunta actual */}
      {!cargando && !finalFeedback && (
        <div className="flex flex-col gap-4" aria-live="polite">
          {comentarioServidora && (
            <div className="loteria-surface bg-[#F5C518] text-[#1A1A1A] p-3.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-base font-bold">Servidora de la Nación:</p>
                {comentarioEsGemini && (
                  <span className="text-xs font-bold text-[#1D4E9E]">
                    ✦ Respuesta de Gemini
                  </span>
                )}
              </div>
              <p className="text-lg font-bold mt-0.5">{comentarioServidora}</p>
            </div>
          )}

          <div className="loteria-surface bg-[#FBF4E4] p-5 flex flex-col gap-4">
            <p className="text-base font-bold text-[#1D4E9E]">
              Pregunta {stepIndex + 1} de {preguntas.length}
            </p>
            <p className="font-display text-2xl leading-snug text-[#1A1A1A]">
              «{preguntas[stepIndex]}»
            </p>

            <button
              type="button"
              onClick={() => speakTextEsMx(preguntas[stepIndex])}
              aria-label="Escuchar pregunta en voz alta"
              className="loteria-btn bg-[#F5C518] text-[#1A1A1A] font-bold text-lg px-4 py-2.5 flex items-center justify-center gap-2"
            >
              <Volume2 size={22} strokeWidth={2.5} aria-hidden="true" />
              <span>Escuchar pregunta</span>
            </button>
          </div>

          {/* Contestar con micrófono o texto */}
          <div className="loteria-surface bg-[#FBF4E4] p-4 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={toggleMicrofono}
              aria-label={
                escuchando ? 'Detener micrófono' : 'Contestar con su voz'
              }
              aria-pressed={escuchando}
              className={`loteria-btn-circle w-20 h-20 flex items-center justify-center ${
                escuchando
                  ? 'bg-[#1D4E9E] text-[#FBF4E4]'
                  : 'bg-[#F5C518] text-[#1A1A1A]'
              }`}
            >
              {escuchando ? (
                <MicOff size={34} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Mic size={34} strokeWidth={2.5} aria-hidden="true" />
              )}
            </button>
            <p className="text-base font-bold text-center">
              {escuchando
                ? 'Le escucho… diga su respuesta'
                : micDisponible
                  ? 'Toque para responder con su voz'
                  : 'Escriba abajo su respuesta'}
            </p>

            {errorMic && (
              <p className="text-base font-bold text-[#C8102E] text-center" role="alert">
                {errorMic}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void enviarRespuesta(respuestaTexto);
              }}
              className="w-full flex flex-col gap-3"
            >
              <label htmlFor="ensayo-respuesta" className="sr-only">
                Escriba su respuesta para la ventanilla
              </label>
              <input
                id="ensayo-respuesta"
                type="text"
                value={respuestaTexto}
                onChange={(e) => setRespuestaTexto(e.target.value)}
                placeholder="Escriba aquí su respuesta…"
                className="w-full min-h-[56px] px-4 py-3 text-lg font-bold bg-[#FBF4E4] text-[#1A1A1A] border-4 border-[#1A1A1A] rounded-[10px]"
              />
              {/* Único botón rojo en pantalla */}
              <button
                type="submit"
                disabled={!respuestaTexto.trim()}
                aria-label="Enviar respuesta a la servidora de la nación"
                className="loteria-btn w-full bg-[#C8102E] text-[#FBF4E4] font-display text-xl py-3.5 px-5 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Send size={20} strokeWidth={2.5} aria-hidden="true" />
                <span>Responder</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Retroalimentación final */}
      {!cargando && finalFeedback && (
        <div className="flex flex-col gap-4" aria-live="polite">
          <div className="loteria-surface bg-[#1E7A3C] text-[#FBF4E4] p-4 flex items-center gap-3">
            <CheckCircle2 size={30} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
            <h2 className="font-display text-2xl">¡Terminó su ensayo!</h2>
          </div>

          <div className="loteria-surface bg-[#FBF4E4] p-4 flex flex-col gap-3">
            {!finalFeedback.fueraDeLinea && (
              <p className="text-sm font-bold text-[#1D4E9E]">
                ✦ Respuesta de Gemini
              </p>
            )}
            <div>
              <p className="font-display text-lg text-[#1E7A3C]">Lo que hizo bien:</p>
              <p className="text-lg font-bold text-[#1A1A1A] mt-0.5">
                {finalFeedback.lo_que_hizo_bien}
              </p>
            </div>

            <div className="border-t-2 border-[#1A1A1A]/20 pt-3">
              <p className="font-display text-lg text-[#C8102E]">
                Qué revisar según sus cartas:
              </p>
              <p className="text-lg font-bold text-[#1A1A1A] mt-0.5">
                {finalFeedback.lo_que_falto}
              </p>
            </div>

            <div className="border-t-2 border-[#1A1A1A]/20 pt-3">
              <p className="text-lg font-bold text-[#1D4E9E]">
                {finalFeedback.mensaje_final}
              </p>
            </div>

            <button
              type="button"
              aria-label="Escuchar consejos finales en voz alta"
              onClick={() =>
                speakTextEsMx(
                  `${finalFeedback.lo_que_hizo_bien} ${finalFeedback.lo_que_falto} ${finalFeedback.mensaje_final}`
                )
              }
              className="loteria-btn bg-[#F5C518] text-[#1A1A1A] font-bold text-lg px-4 py-3 flex items-center justify-center gap-2"
            >
              <Volume2 size={22} strokeWidth={2.5} aria-hidden="true" />
              <span>Escuchar consejos</span>
            </button>
          </div>

          {/* Único botón rojo en pantalla */}
          <button
            type="button"
            onClick={reiniciarEnsayo}
            aria-label="Ensayar otra vez las 7 preguntas"
            className="loteria-btn w-full bg-[#C8102E] text-[#FBF4E4] font-display text-2xl py-4 px-5 flex items-center justify-center gap-2"
          >
            <RotateCcw size={24} strokeWidth={2.5} aria-hidden="true" />
            <span>Ensayar otra vez</span>
          </button>
        </div>
      )}
    </section>
  );
}
