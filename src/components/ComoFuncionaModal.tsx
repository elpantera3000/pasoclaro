import { Download, Lock, RotateCcw, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ComoFuncionaModalProps {
  onClose: () => void;
  onResetDemo: () => void;
}

const ARQUITECTURA_CARDS = [
  {
    letra: 'a',
    titulo: 'Reglas en código + Gemini para explicar',
    detalle:
      'Gemini entiende su pregunta y la responde con reglas oficiales en español sencillo. Los montos ($6,400 y $3,100) se calculan en código: Gemini nunca los inventa.',
  },
  {
    letra: 'b',
    titulo: 'Gemini Vision rápido (< 5 s) con JSON',
    detalle:
      'Gemini Vision revisa la foto del documento con salida JSON estricta (vigencia, legibilidad y tipo de papel). La imagen se comprime a 768 px y se borra al instante.',
  },
  {
    letra: 'c',
    titulo: 'Plática en vivo + Function Calling',
    detalle:
      'Gemini Live API conversa por voz bidireccional en tiempo real desde un puente seguro en el servidor y propone acciones reales (recordatorio, llamada, compartir, escáner) con confirmación Sí o No.',
  },
  {
    letra: 'd',
    titulo: 'Ensayo de ventanilla con voz',
    detalle:
      'Gemini actúa como Servidora de la Nación, lee en voz alta una por una las 7 preguntas oficiales y da retroalimentación según el estado de sus 4 cartas.',
  },
];

export function ComoFuncionaModal({ onClose, onResetDemo }: ComoFuncionaModalProps) {
  const { isInstalled, canNativeInstall, isIos, promptInstall } = usePWAInstall();

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1A1A1A]/85 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="como-funciona-titulo"
    >
      <div className="w-full max-w-[480px] max-h-[92dvh] overflow-y-auto bg-[#FBF4E4] text-[#1A1A1A] border-4 border-[#1A1A1A] rounded-t-[16px] sm:rounded-[12px] p-4 flex flex-col gap-4">
        {/* Encabezado */}
        <div className="flex items-center justify-between gap-3 border-b-4 border-[#1A1A1A] pb-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#1D4E9E]">
              ✦ Arquitectura con Google Gemini
            </p>
            <h2 id="como-funciona-titulo" className="font-display text-2xl text-[#1A1A1A]">
              ¿Cómo funciona?
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar explicación de cómo funciona PasoClaro"
            className="loteria-btn bg-[#FBF4E4] text-[#1A1A1A] font-bold px-3.5 py-2 min-h-[48px] flex items-center gap-1.5 shrink-0"
          >
            <X size={20} strokeWidth={3} aria-hidden="true" />
            <span>Cerrar</span>
          </button>
        </div>

        {/* 4 tarjetas */}
        <div className="flex flex-col gap-3">
          {ARQUITECTURA_CARDS.map((card) => (
            <article
              key={card.letra}
              className="border-4 border-[#1A1A1A] rounded-[10px] bg-[#FBF4E4] p-3.5 shadow-[4px_4px_0_#1A1A1A] flex flex-col gap-1.5"
            >
              <div className="flex items-center gap-2">
                <span className="font-display text-sm uppercase w-7 h-7 rounded-full bg-[#F5C518] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
                  {card.letra}
                </span>
                <h3 className="font-display text-lg leading-snug text-[#1A1A1A]">
                  {card.titulo}
                </h3>
              </div>
              <p className="text-base font-bold text-[#1A1A1A]/90 leading-snug">
                {card.detalle}
              </p>
            </article>
          ))}
        </div>

        {/* Instalar como app en el celular (se oculta si ya está instalada) */}
        {!isInstalled && (
          <div className="border-4 border-[#1A1A1A] rounded-[10px] bg-[#F5C518] text-[#1A1A1A] p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <Smartphone size={20} strokeWidth={2.5} aria-hidden="true" />
              <h3 className="font-display text-lg">Instalar en el celular</h3>
            </div>
            {canNativeInstall ? (
              <button
                type="button"
                onClick={() => void promptInstall()}
                aria-label="Instalar PasoClaro como aplicación en este dispositivo"
                className="loteria-btn bg-[#FBF4E4] text-[#1A1A1A] font-bold text-base px-4 py-2.5 flex items-center justify-center gap-2"
              >
                <Download size={20} strokeWidth={2.5} aria-hidden="true" />
                <span>Instalar app PasoClaro</span>
              </button>
            ) : isIos ? (
              <p className="text-base font-bold leading-snug">
                En iPhone (Safari): toque el botón Compartir abajo y elija «Agregar a inicio» para ver la carta 1 en su pantalla.
              </p>
            ) : (
              <p className="text-base font-bold leading-snug">
                En Chrome o Edge: abra el menú del navegador y elija «Instalar aplicación» o «Agregar a la pantalla principal».
              </p>
            )}
          </div>
        )}

        {/* Privacidad */}
        <div className="border-4 border-[#1A1A1A] rounded-[10px] bg-[#1D4E9E] text-[#FBF4E4] p-3.5 flex items-start gap-2.5">
          <Lock size={20} strokeWidth={2.5} className="shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-base font-bold leading-snug">
            Privacidad: no pedimos nombre, CURP ni número de INE. Solo usamos la edad.
          </p>
        </div>

        {/* Botón pequeño Reiniciar demo */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onResetDemo}
            aria-label="Reiniciar demo y volver a la pantalla de bienvenida"
            className="min-h-[44px] px-3.5 py-2 border-2 border-[#1A1A1A] rounded-[8px] bg-[#FBF4E4] text-[#C8102E] font-bold text-sm flex items-center gap-1.5 active:scale-[0.97]"
          >
            <RotateCcw size={16} strokeWidth={2.5} aria-hidden="true" />
            <span>Reiniciar demo</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Entendido, cerrar guía técnica"
            className="loteria-btn bg-[#C8102E] text-[#FBF4E4] font-display text-lg px-5 py-2.5 min-h-[48px]"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
