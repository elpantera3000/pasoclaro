import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Lightbulb,
  Lock,
  RefreshCw,
  X,
} from 'lucide-react';
import type { CardId, CardScanResult, CardState, StampType } from '../types';
import { resizeImageToBase64 } from '../utils/actions';
import { LoteriaCard } from './LoteriaCard';

interface EscanerModalProps {
  activeCardId: CardId;
  onSelectCardId: (id: CardId) => void;
  cartas: CardState[];
  onSaveCardResult: (
    cardId: CardId,
    sello: StampType,
    nota: string,
    siguientePaso: string,
    scanResult: CardScanResult
  ) => void;
  onClose: () => void;
}

const CARD_CHIPS: { id: CardId; label: string }[] = [
  { id: 'ine', label: '1 INE' },
  { id: 'curp', label: '2 CURP' },
  { id: 'acta', label: '3 Acta' },
  { id: 'recibo', label: '4 Recibo' },
];

function mapScanToStamp(res: CardScanResult): StampType {
  if (!res.legible || res.problema === 'ilegible') {
    return 'BORROSA';
  }
  if (res.problema === 'vencida' || res.vigente === false) {
    return 'VENCIDA';
  }
  if (
    !res.es_el_esperado ||
    res.problema === 'no_corresponde' ||
    res.problema === 'antiguo'
  ) {
    return 'FALTA';
  }
  return 'LISTO';
}

const SCAN_STEPS = [
  'Leyendo su carta…',
  'Buscando la vigencia…',
  'Comparando con los requisitos oficiales…',
];

export function EscanerModal({
  activeCardId,
  onSelectCardId,
  cartas,
  onSaveCardResult,
  onClose,
}: EscanerModalProps) {
  const [analizando, setAnalizando] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<CardScanResult | null>(null);
  const lastImageRef = useRef<{ base64: string; mimeType: string } | null>(null);
  const inputId = 'pasoclaro-camera-input';

  const currentCard = cartas.find((c) => c.id === activeCardId) || cartas[0];

  useEffect(() => {
    if (!analizando) {
      setScanStep(0);
      return;
    }
    setScanStep(0);
    const t1 = window.setTimeout(() => setScanStep(1), 2000);
    const t2 = window.setTimeout(() => setScanStep(2), 4000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [analizando]);

  async function requestRevisarCarta(base64: string, mimeType: string): Promise<CardScanResult> {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    try {
      const resp = await fetch('/api/revisar-carta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          cardId: activeCardId,
          imageBase64: base64,
          mimeType,
        }),
      });

      const rawBody = await resp.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
      } catch {
        throw new Error(`HTTP ${resp.status}: ${rawBody.slice(0, 180) || 'Respuesta inválida'}`);
      }

      if (!resp.ok) {
        const msg =
          typeof parsed.detail === 'string' && parsed.detail
            ? `HTTP ${resp.status}: ${parsed.detail}`
            : typeof parsed.error === 'string' && parsed.error
              ? `HTTP ${resp.status}: ${parsed.error}`
              : `HTTP ${resp.status}`;
        throw new Error(msg);
      }

      return parsed as unknown as CardScanResult;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('Tiempo de espera agotado (30 s).');
      }
      throw err;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  async function analizarImagen(base64: string, mimeType: string) {
    setAnalizando(true);
    setErrorMsg(null);
    setErrorDetail(null);
    setScanResult(null);

    let lastErr: unknown = null;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const startedAt = performance.now();
      try {
        const data = await requestRevisarCarta(base64, mimeType);
        const clientMs = Math.round(performance.now() - startedAt);
        const meta = data as CardScanResult & { _elapsedMs?: number; _modelo?: string };
        console.log(
          `[Escáner] Revisión de "${activeCardId}" completada en ${clientMs} ms (servidor: ${
            meta._elapsedMs ?? '?'
          } ms, modelo: ${meta._modelo ?? 'gemini'})`
        );
        setScanResult(data);
        setAnalizando(false);
        return;
      } catch (err) {
        const failMs = Math.round(performance.now() - startedAt);
        console.warn(`[Escáner] Intento ${attempt} falló en ${failMs} ms:`, err);
        lastErr = err;
        if (attempt < 2) {
          await new Promise((r) => window.setTimeout(r, 500));
        }
      }
    }

    const detailText =
      lastErr instanceof Error ? lastErr.message : String(lastErr || 'Error desconocido');
    setErrorMsg('No pudimos conectarnos para revisar la foto.');
    setErrorDetail(detailText);
    setAnalizando(false);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setAnalizando(true);
      setErrorMsg(null);
      setErrorDetail(null);
      const resized = await resizeImageToBase64(file, 768);
      lastImageRef.current = resized;
      await analizarImagen(resized.base64, resized.mimeType);
    } catch (err) {
      const detailText =
        err instanceof Error ? err.message : String(err || 'Error procesando imagen');
      setAnalizando(false);
      setErrorMsg('No se pudo leer esa foto. Intente tomarla otra vez.');
      setErrorDetail(`${detailText} (${file.type || 'sin tipo'}, ${Math.round(file.size / 1024)} KB)`);
    }
  }

  function handleRetry() {
    if (lastImageRef.current) {
      void analizarImagen(lastImageRef.current.base64, lastImageRef.current.mimeType);
    } else {
      setErrorMsg(null);
      setErrorDetail(null);
    }
  }

  function handleSwitchCard(id: CardId) {
    onSelectCardId(id);
    setScanResult(null);
    setErrorMsg(null);
    setErrorDetail(null);
    lastImageRef.current = null;
  }

  const computedStamp = scanResult ? mapScanToStamp(scanResult) : currentCard.sello;
  const previewCard: CardState = scanResult
    ? {
        ...currentCard,
        sello: computedStamp,
        nota: scanResult.mensaje,
        siguientePaso: scanResult.siguiente_paso,
      }
    : currentCard;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1A1A1A] text-[#FBF4E4] flex flex-col items-center overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="escaner-titulo"
    >
      <div className="w-full max-w-[480px] min-h-dvh flex flex-col justify-between p-4 gap-4">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-3">
          <h2 id="escaner-titulo" className="font-display text-2xl text-[#FBF4E4]">
            ¿Esta carta sirve?
          </h2>
          <button
            type="button"
            onClick={() => {
              lastImageRef.current = null;
              onClose();
            }}
            aria-label="Cerrar escáner de documentos"
            className="loteria-btn bg-[#FBF4E4] text-[#1A1A1A] font-bold px-4 py-2 flex items-center gap-1.5 shrink-0"
          >
            <X size={20} strokeWidth={3} aria-hidden="true" />
            <span>Cerrar</span>
          </button>
        </div>

        {/* Selector de cartas: 1 INE · 2 CURP · 3 Acta · 4 Recibo */}
        <div
          className="grid grid-cols-4 gap-2"
          role="tablist"
          aria-label="Elija qué documento va a revisar"
        >
          {CARD_CHIPS.map((chip) => {
            const active = chip.id === activeCardId;
            return (
              <button
                key={chip.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Seleccionar documento ${chip.label}`}
                onClick={() => handleSwitchCard(chip.id)}
                className={`min-h-[56px] px-1.5 py-2 border-4 rounded-[10px] font-bold text-sm text-center transition-transform active:scale-[0.97] ${
                  active
                    ? 'bg-[#F5C518] text-[#1A1A1A] border-[#FBF4E4]'
                    : 'bg-[#1A1A1A] text-[#FBF4E4] border-[#FBF4E4]/50'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Visor / Marco con esquinas amarillas */}
        {!scanResult && !analizando && (
          <div className="flex-1 flex flex-col justify-center gap-4 my-2">
            <div className="relative border-2 border-[#FBF4E4]/30 rounded-[10px] p-6 min-h-[240px] flex flex-col items-center justify-center text-center gap-3">
              {/* 4 esquinas amarillas */}
              <span
                aria-hidden="true"
                className="absolute top-2 left-2 w-8 h-8 border-t-4 border-l-4 border-[#F5C518]"
              />
              <span
                aria-hidden="true"
                className="absolute top-2 right-2 w-8 h-8 border-t-4 border-r-4 border-[#F5C518]"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-2 left-2 w-8 h-8 border-b-4 border-l-4 border-[#F5C518]"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-2 right-2 w-8 h-8 border-b-4 border-r-4 border-[#F5C518]"
              />

              <p className="font-display text-2xl text-[#F5C518]">
                {currentCard.numero}. {currentCard.tituloCarta}
              </p>
              <p className="text-lg font-bold text-[#FBF4E4]">
                {currentCard.subtitulo}
              </p>
              <p className="text-base text-[#FBF4E4]/85 max-w-[30ch]">
                Coloque el papel sobre una mesa con buena luz y tome la foto completa.
              </p>
            </div>

            {errorMsg && (
              <div
                className="bg-[#FBF4E4] text-[#1A1A1A] border-4 border-[#C8102E] rounded-[10px] p-4 flex flex-col gap-3"
                role="alert"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle
                    size={24}
                    className="text-[#C8102E] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-1 min-w-0">
                    <p className="font-bold text-lg">{errorMsg}</p>
                    {errorDetail && (
                      <p className="text-xs text-[#4B5563] break-words">
                        Detalle: {errorDetail}
                      </p>
                    )}
                  </div>
                </div>
                {lastImageRef.current && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    aria-label="Reintentar revisar la foto"
                    className="loteria-btn bg-[#F5C518] text-[#1A1A1A] font-bold px-4 py-2 flex items-center justify-center gap-2"
                  >
                    <RefreshCw size={20} strokeWidth={2.5} aria-hidden="true" />
                    <span>Reintentar</span>
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center justify-center gap-2 text-base font-bold text-[#FBF4E4]">
              <Lock size={20} strokeWidth={2.5} aria-hidden="true" />
              <span>La foto se revisa y se borra. No se guarda.</span>
            </div>
          </div>
        )}

        {/* Cargando con 3 pasos progresivos */}
        {analizando && (
          <div className="flex-1 flex flex-col justify-center">
            <div
              className="loteria-surface bg-[#FBF4E4] text-[#1A1A1A] p-5 flex flex-col gap-4"
              role="status"
              aria-live="polite"
            >
              {/* 3 cartas rojas barajeando */}
              <div className="flex items-center justify-center gap-3 py-1" aria-hidden="true">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    style={{ animationDelay: `${idx * 150}ms` }}
                    className="w-14 h-20 bg-[#C8102E] border-4 border-[#1A1A1A] rounded-[10px] shadow-[4px_4px_0_#1A1A1A] flex items-center justify-center animate-card-shuffle"
                  >
                    <div className="w-8 h-12 border-2 border-[#FBF4E4] rounded flex items-center justify-center">
                      <div className="w-3.5 h-3.5 bg-[#F5C518] rotate-45 border-2 border-[#1A1A1A]" />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2.5">
                {SCAN_STEPS.map((label, idx) => {
                  const done = idx < scanStep;
                  const active = idx === scanStep;
                  return (
                    <div
                      key={label}
                      className={`border-2 border-[#1A1A1A] rounded-[8px] px-3 py-2.5 flex items-center gap-2.5 ${
                        active
                          ? 'bg-[#F5C518] text-[#1A1A1A]'
                          : done
                            ? 'bg-[#1E7A3C] text-[#FBF4E4]'
                            : 'bg-[#FBF4E4] text-[#1A1A1A]/60'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 size={20} strokeWidth={2.75} className="shrink-0" aria-hidden="true" />
                      ) : (
                        <span
                          className={`w-6 h-6 rounded-full border-2 border-[#1A1A1A] flex items-center justify-center font-display text-xs shrink-0 ${
                            active ? 'bg-[#1A1A1A] text-[#FBF4E4]' : 'bg-[#FBF4E4] text-[#1A1A1A]'
                          }`}
                          aria-hidden="true"
                        >
                          {idx + 1}
                        </span>
                      )}
                      <span className="font-bold text-base leading-snug">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Botón Tomar foto (cuando no hay resultado ni carga) */}
        {!scanResult && !analizando && (
          <div className="pb-2">
            <input
              id={inputId}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="sr-only"
            />
            <label
              htmlFor={inputId}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  document.getElementById(inputId)?.click();
                }
              }}
              className="loteria-btn w-full bg-[#C8102E] text-[#FBF4E4] font-display text-2xl py-4 px-5 flex items-center justify-center gap-3 cursor-pointer"
            >
              <Camera size={28} strokeWidth={2.5} aria-hidden="true" />
              <span>Tomar foto</span>
            </label>
          </div>
        )}

        {/* Hoja inferior de resultado */}
        {!analizando && scanResult && (
          <div
            className="bg-[#FBF4E4] text-[#1A1A1A] border-4 border-[#1A1A1A] rounded-[12px] p-4 flex flex-col gap-4 mt-auto"
            aria-live="polite"
          >
            <div className="max-w-[230px] mx-auto w-full">
              <LoteriaCard card={previewCard} compact />
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-bold text-[#1D4E9E]">
                ✦ Revisado con Gemini
              </p>
              <p className="text-lg font-bold text-[#1A1A1A]">{scanResult.mensaje}</p>
              <p className="text-base font-bold text-[#1D4E9E]">
                Siguiente paso: {scanResult.siguiente_paso}
              </p>
            </div>

            {computedStamp === 'BORROSA' ? (
              <div className="flex flex-col gap-3">
                <div className="bg-[#F5C518] border-4 border-[#1A1A1A] rounded-[10px] p-3.5 flex flex-col gap-2">
                  <div className="flex items-center gap-2 font-display text-lg">
                    <Lightbulb size={22} strokeWidth={2.5} aria-hidden="true" />
                    <span>3 consejos para la foto:</span>
                  </div>
                  <ul className="list-disc pl-5 text-base font-bold space-y-1">
                    <li>Busque un lugar con más luz natural.</li>
                    <li>Ponga el papel plano sobre una mesa.</li>
                    <li>Sostenga firme el teléfono sin moverse.</li>
                  </ul>
                </div>

                <input
                  id={inputId}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                <label
                  htmlFor={inputId}
                  role="button"
                  tabIndex={0}
                  aria-label="Tomar otra foto del documento"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      document.getElementById(inputId)?.click();
                    }
                  }}
                  className="loteria-btn w-full bg-[#C8102E] text-[#FBF4E4] font-display text-2xl py-4 px-5 flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <Camera size={24} strokeWidth={2.5} aria-hidden="true" />
                  <span>Tomar otra foto</span>
                </label>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {/* Único botón rojo en esta hoja */}
                <button
                  type="button"
                  aria-label="Anotar el resultado en Mis cartas"
                  onClick={() => {
                    onSaveCardResult(
                      activeCardId,
                      computedStamp,
                      scanResult.mensaje,
                      scanResult.siguiente_paso,
                      scanResult
                    );
                    lastImageRef.current = null;
                    onClose();
                  }}
                  className="loteria-btn w-full bg-[#C8102E] text-[#FBF4E4] font-display text-xl py-4 px-5 flex items-center justify-center gap-2"
                >
                  <Check size={24} strokeWidth={3} aria-hidden="true" />
                  <span>Anotar en mis cartas</span>
                </button>

                <input
                  id={inputId}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                <label
                  htmlFor={inputId}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      document.getElementById(inputId)?.click();
                    }
                  }}
                  className="loteria-btn w-full bg-[#FBF4E4] text-[#1A1A1A] font-bold text-lg py-3 px-5 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera size={22} strokeWidth={2.5} aria-hidden="true" />
                  <span>Tomar otra foto</span>
                </label>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
