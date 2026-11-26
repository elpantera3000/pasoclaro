import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AudioLines,
  Mic,
  MicOff,
  Phone,
  RefreshCw,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { EligibilityResult, MeTocaResponse, Sexo } from '../types';
import {
  isSpeechRecognitionSupported,
  llamarLineaBienestar,
  speakTextEsMx,
  stopSpeaking,
} from '../utils/actions';
import { BarajeandoLoader } from './LoteriaCard';

interface InicioViewProps {
  edad: number;
  sexo: Sexo;
  elegibilidad: EligibilityResult;
  resultado: MeTocaResponse | null;
  setResultado: (res: MeTocaResponse | null) => void;
  onIrAMisCartas: () => void;
  onOpenLive: () => void;
}

export function InicioView({
  edad,
  sexo,
  elegibilidad,
  resultado,
  setResultado,
  onIrAMisCartas,
  onOpenLive,
}: InicioViewProps) {
  const [preguntaTexto, setPreguntaTexto] = useState('');
  const [escuchando, setEscuchando] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [errorRed, setErrorRed] = useState(false);
  const [leyendoVoz, setLeyendoVoz] = useState(false);
  const [errorMic, setErrorMic] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const ultimaPreguntaRef = useRef<string>('¿Me toca la pensión?');

  const micDisponible = isSpeechRecognitionSupported();

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  async function enviarPregunta(texto: string) {
    const limpia = texto.trim() || '¿Me toca la pensión?';
    ultimaPreguntaRef.current = limpia;
    setCargando(true);
    setErrorRed(false);
    setErrorMic(null);
    stopSpeaking();

    try {
      const resp = await fetch('/api/me-toca', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          edad,
          sexo,
          pregunta: limpia,
        }),
      });

      if (!resp.ok) {
        throw new Error('Error de red');
      }

      const data = (await resp.json()) as MeTocaResponse;
      setResultado(data);
      if (data.fueraDeLinea) {
        setErrorRed(true);
      }

      // Leer la respuesta sola en voz alta (es-MX, rate 0.9)
      const textoParaLeer = data.es_sobre_pension
        ? data.elegible && data.programaNombre && data.montoBimestral
          ? `${data.tituloResultado} Le corresponde ${data.programaNombre}, ${data.montoBimestral} pesos cada dos meses. ${data.mensaje}`
          : `${data.tituloResultado}. ${data.mensaje}`
        : data.mensaje;

      setLeyendoVoz(true);
      speakTextEsMx(textoParaLeer);
      setTimeout(() => setLeyendoVoz(false), 7500);
    } catch {
      setErrorRed(true);
      const fallback: MeTocaResponse = {
        ...elegibilidad,
        pregunta: limpia,
        es_sobre_pension: true,
        mensaje: elegibilidad.resumenCorto,
        fueraDeLinea: true,
      };
      setResultado(fallback);
      speakTextEsMx(`${fallback.tituloResultado}. ${fallback.mensaje}`);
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
      setErrorMic('Su navegador no tiene micrófono por voz. Escriba su pregunta abajo.');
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
          setPreguntaTexto(transcript);
          void enviarPregunta(transcript);
        }
      };

      rec.onerror = () => {
        setEscuchando(false);
        setErrorMic('No se escuchó bien. Intente hablar cerca del teléfono o escriba abajo.');
      };

      rec.onend = () => {
        setEscuchando(false);
      };

      recognitionRef.current = rec;
      setEscuchando(true);
      rec.start();
    } catch {
      setEscuchando(false);
      setErrorMic('No pudimos abrir el micrófono. Escriba su pregunta abajo.');
    }
  }

  function leerResultado() {
    if (!resultado) return;
    if (leyendoVoz) {
      stopSpeaking();
      setLeyendoVoz(false);
      return;
    }
    const texto = resultado.es_sobre_pension
      ? resultado.elegible && resultado.programaNombre && resultado.montoBimestral
        ? `${resultado.tituloResultado} Le corresponde ${resultado.programaNombre}, ${resultado.montoBimestral} pesos cada dos meses. ${resultado.mensaje}`
        : `${resultado.tituloResultado}. ${resultado.mensaje}`
      : resultado.mensaje;

    setLeyendoVoz(true);
    speakTextEsMx(texto);
    setTimeout(() => setLeyendoVoz(false), 7500);
  }

  return (
    <section className="flex flex-col gap-5 pb-6" aria-labelledby="inicio-titulo">
      <div className="text-center">
        <h1 id="inicio-titulo" className="font-display text-3xl text-[#1A1A1A]">
          ¿Me toca?
        </h1>
        <p className="mt-1 text-lg font-bold text-[#1A1A1A]/85">
          Toque el micrófono amarillo o escriba su pregunta.
        </p>
      </div>

      {/* Zona de voz + campo de texto */}
      <div className="loteria-surface bg-[#FBF4E4] p-4 flex flex-col items-center gap-4">
        <button
          type="button"
          onClick={toggleMicrofono}
          aria-label={
            escuchando
              ? 'Detener micrófono'
              : 'Hablar para preguntar si le toca la pensión'
          }
          aria-pressed={escuchando}
          className={`loteria-btn-circle w-[88px] h-[88px] flex items-center justify-center ${
            escuchando
              ? 'bg-[#1D4E9E] text-[#FBF4E4]'
              : 'bg-[#F5C518] text-[#1A1A1A]'
          }`}
        >
          {escuchando ? (
            <MicOff size={38} strokeWidth={2.75} aria-hidden="true" />
          ) : (
            <Mic size={38} strokeWidth={2.75} aria-hidden="true" />
          )}
        </button>

        <p className="text-base font-bold text-center text-[#1A1A1A]" aria-live="polite">
          {escuchando
            ? 'Le escucho… hable claro y despacio'
            : micDisponible
              ? 'Toque el círculo amarillo para preguntar con su voz'
              : 'Escriba abajo su duda sobre la pensión'}
        </p>

        {errorMic && (
          <p className="text-base font-bold text-[#C8102E] text-center" role="alert">
            {errorMic}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void enviarPregunta(preguntaTexto);
          }}
          className="w-full flex flex-col gap-3"
        >
          <label htmlFor="pregunta-input" className="sr-only">
            Escriba su pregunta sobre la pensión
          </label>
          <input
            id="pregunta-input"
            type="text"
            value={preguntaTexto}
            onChange={(e) => setPreguntaTexto(e.target.value)}
            placeholder="Ejemplo: ¿Me toca la pensión este año?"
            className="w-full min-h-[56px] px-4 py-3 text-lg font-bold bg-[#FBF4E4] text-[#1A1A1A] border-4 border-[#1A1A1A] rounded-[10px] placeholder:text-[#1A1A1A]/50"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="submit"
              disabled={cargando}
              aria-label="Enviar pregunta escrita"
              className="loteria-btn bg-[#1D4E9E] text-[#FBF4E4] font-bold text-lg px-4 py-3 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Send size={20} strokeWidth={2.5} aria-hidden="true" />
              <span>Preguntar</span>
            </button>
            <button
              type="button"
              disabled={cargando}
              aria-label="Preguntar directamente si me toca la pensión"
              onClick={() => {
                setPreguntaTexto('¿Me toca la pensión?');
                void enviarPregunta('¿Me toca la pensión?');
              }}
              className="loteria-btn bg-[#F5C518] text-[#1A1A1A] font-bold text-lg px-4 py-3 flex items-center justify-center"
            >
              ¿Me toca?
            </button>
          </div>
        </form>

        <div className="w-full pt-3 border-t-2 border-[#1A1A1A]/25 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onOpenLive();
            }}
            aria-label="Abrir plática en vivo por voz en tiempo real con Gemini"
            className="loteria-btn w-full bg-[#F5C518] text-[#1A1A1A] font-display text-xl py-4 px-5 flex items-center justify-center gap-2.5"
          >
            <AudioLines size={26} strokeWidth={2.5} aria-hidden="true" />
            <span>Platicar en vivo</span>
          </button>
          <p className="text-sm font-bold text-center text-[#1A1A1A]/80">
            Conversación por voz en tiempo real con Gemini
          </p>
        </div>
      </div>

      {/* Estado Barajeando */}
      {cargando && <BarajeandoLoader label="Barajeando…" progress={72} />}

      {/* Aviso amable si hubo fallo de red */}
      {!cargando && errorRed && (
        <div
          className="loteria-surface bg-[#FBF4E4] p-4 flex items-center justify-between gap-3"
          role="alert"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle
              size={24}
              strokeWidth={2.5}
              className="text-[#C8102E] shrink-0"
              aria-hidden="true"
            />
            <p className="text-base font-bold text-[#1A1A1A]">
              No pudimos conectarnos. Mostramos la guía oficial.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void enviarPregunta(ultimaPreguntaRef.current)}
            aria-label="Reintentar enviar la pregunta"
            className="loteria-btn bg-[#F5C518] text-[#1A1A1A] font-bold px-3.5 py-2 flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw size={18} strokeWidth={2.5} aria-hidden="true" />
            <span>Reintentar</span>
          </button>
        </div>
      )}

      {/* Resultado */}
      {!cargando && resultado && (
        <div className="flex flex-col gap-4" aria-live="polite">
          <p className="text-base font-bold text-[#1A1A1A]">
            Usted preguntó: «{resultado.pregunta}»
          </p>

          {!resultado.es_sobre_pension ? (
            <div className="flex flex-col gap-4">
              <div className="loteria-surface bg-[#FBF4E4] p-5 flex flex-col gap-3">
                {!resultado.fueraDeLinea && (
                  <p className="text-sm font-bold text-[#1D4E9E]">
                    ✦ Respuesta de Gemini
                  </p>
                )}
                <h2 className="font-display text-2xl text-[#1A1A1A]">
                  Solo respondo sobre la pensión
                </h2>
                <p className="text-lg font-bold text-[#1A1A1A]">{resultado.mensaje}</p>
                <button
                  type="button"
                  onClick={leerResultado}
                  aria-label="Escuchar la respuesta en voz alta"
                  className="loteria-btn bg-[#F5C518] text-[#1A1A1A] font-bold text-lg px-4 py-3 flex items-center justify-center gap-2"
                >
                  {leyendoVoz ? (
                    <VolumeX size={22} strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    <Volume2 size={22} strokeWidth={2.5} aria-hidden="true" />
                  )}
                  <span>{leyendoVoz ? 'Detener voz' : 'Escuchar'}</span>
                </button>
              </div>

              {/* Único botón rojo en pantalla */}
              <button
                type="button"
                onClick={llamarLineaBienestar}
                aria-label="Llamar gratis a la Línea del Bienestar 800 639 42 64"
                className="loteria-btn w-full bg-[#C8102E] text-[#FBF4E4] font-display text-xl py-4 px-5 flex items-center justify-center gap-2.5"
              >
                <Phone size={24} strokeWidth={2.5} aria-hidden="true" />
                <span>Llamar a la Línea del Bienestar</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <h2 className="font-display text-3xl text-[#1A1A1A]">
                {resultado.tituloResultado}
              </h2>

              {resultado.elegible && resultado.programaNombre && resultado.montoBimestral ? (
                <div className="loteria-surface bg-[#1D4E9E] text-[#FBF4E4] p-5 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <p className="font-display text-2xl leading-tight">
                      {resultado.programaNombre}
                    </p>
                    <span className="bg-[#F5C518] text-[#1A1A1A] border-2 border-[#1A1A1A] rounded-[8px] px-3 py-1 font-bold text-base tabular-nums shrink-0">
                      {edad} años · {sexo === 'mujer' ? 'Mujer' : 'Hombre'}
                    </span>
                  </div>

                  <div className="py-1">
                    <p className="font-display text-5xl sm:text-6xl leading-none tabular-nums">
                      ${resultado.montoBimestral.toLocaleString('es-MX')}
                    </p>
                    <p className="text-xl font-bold mt-1">cada dos meses</p>
                  </div>
                </div>
              ) : (
                <div className="loteria-surface bg-[#F5C518] text-[#1A1A1A] p-5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="font-display text-2xl">Por ahora no aplica</p>
                    <span className="bg-[#FBF4E4] text-[#1A1A1A] border-2 border-[#1A1A1A] rounded-[8px] px-3 py-1 font-bold text-base tabular-nums">
                      {edad} años · {sexo === 'mujer' ? 'Mujer' : 'Hombre'}
                    </span>
                  </div>
                  <p className="text-lg font-bold">{resultado.resumenCorto}</p>
                </div>
              )}

              {/* Mensaje de Gemini + Escuchar */}
              <div className="loteria-surface bg-[#FBF4E4] p-4 flex flex-col gap-3">
                {!resultado.fueraDeLinea && (
                  <p className="text-sm font-bold text-[#1D4E9E]">
                    ✦ Respuesta de Gemini
                  </p>
                )}
                <p className="text-lg font-bold text-[#1A1A1A] leading-relaxed">
                  {resultado.mensaje}
                </p>

                <button
                  type="button"
                  onClick={leerResultado}
                  aria-label="Escuchar la respuesta en voz alta"
                  className="loteria-btn bg-[#F5C518] text-[#1A1A1A] font-bold text-lg px-4 py-3 flex items-center justify-center gap-2"
                >
                  {leyendoVoz ? (
                    <VolumeX size={22} strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    <Volume2 size={22} strokeWidth={2.5} aria-hidden="true" />
                  )}
                  <span>{leyendoVoz ? 'Detener voz' : 'Escuchar'}</span>
                </button>
              </div>

              {/* Único botón rojo en pantalla */}
              <button
                type="button"
                onClick={onIrAMisCartas}
                aria-label="Ir a Mis cartas para revisar sus 4 documentos"
                className="loteria-btn w-full bg-[#C8102E] text-[#FBF4E4] font-display text-2xl py-4 px-5 flex items-center justify-center"
              >
                Junte sus 4 cartas
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
