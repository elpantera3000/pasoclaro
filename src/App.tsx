import { useEffect, useState } from 'react';
import { HelpCircle, LayoutGrid, MessageSquare, SlidersHorizontal } from 'lucide-react';
import { BienvenidaView } from './components/BienvenidaView';
import { ComoFuncionaModal } from './components/ComoFuncionaModal';
import { EnsayoView } from './components/EnsayoView';
import { EscanerModal } from './components/EscanerModal';
import { InicioView } from './components/InicioView';
import { LivePlaticaModal } from './components/LivePlaticaModal';
import { MisCartasView } from './components/MisCartasView';
import type {
  CardId,
  CardScanResult,
  CardState,
  FontScale,
  MainTab,
  MeTocaResponse,
  Sexo,
  StampType,
} from './types';
import { stopSpeaking } from './utils/actions';
import { calcularElegibilidad, createInitialCards } from './utils/eligibility';

const SCALE_MAP: Record<FontScale, number> = {
  A: 1,
  'A+': 1.14,
  'A++': 1.28,
};

export default function App() {
  const [enBienvenida, setEnBienvenida] = useState(true);
  const [tab, setTab] = useState<MainTab>('inicio');
  const [fontScale, setFontScale] = useState<FontScale>('A');

  const [edad, setEdad] = useState<number>(64);
  const [sexo, setSexo] = useState<Sexo>('mujer');

  const [cartas, setCartas] = useState<CardState[]>(() => createInitialCards());
  const [resultadoInicio, setResultadoInicio] = useState<MeTocaResponse | null>(null);
  const [scannerCardId, setScannerCardId] = useState<CardId | null>(null);
  const [showComoFunciona, setShowComoFunciona] = useState(false);
  const [showLivePlatica, setShowLivePlatica] = useState(false);

  const elegibilidad = calcularElegibilidad(edad, sexo);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--pasoclaro-scale',
      String(SCALE_MAP[fontScale])
    );
  }, [fontScale]);

  function handleChangeTab(next: MainTab) {
    stopSpeaking();
    setTab(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSaveCardResult(
    cardId: CardId,
    sello: StampType,
    nota: string,
    siguientePaso: string,
    scanResult: CardScanResult
  ) {
    setCartas((prev) =>
      prev.map((c) =>
        c.id === cardId
          ? {
              ...c,
              sello,
              nota,
              siguientePaso,
              scanResult,
            }
          : c
      )
    );
  }

  function handleMarkAllSent() {
    setCartas((prev) =>
      prev.map((c) => ({
        ...c,
        sello: 'ENVIADA',
      }))
    );
  }

  function handleResetDemo() {
    stopSpeaking();
    setEdad(64);
    setSexo('mujer');
    setCartas(createInitialCards());
    setResultadoInicio(null);
    setScannerCardId(null);
    setShowComoFunciona(false);
    setShowLivePlatica(false);
    setTab('inicio');
    setEnBienvenida(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="min-h-dvh w-full bg-[#FBF4E4] text-[#1A1A1A] flex flex-col items-center">
      {/* Barra superior compacta y adaptable a iPhone (375px+) */}
      <header className="w-full max-w-[480px] px-3 pt-3 pb-2.5 flex flex-wrap items-center justify-between gap-2 border-b-4 border-[#1A1A1A] bg-[#FBF4E4] sticky top-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display text-2xl text-[#1A1A1A] whitespace-nowrap">
            PasoClaro
          </span>
          <button
            type="button"
            onClick={() => setShowComoFunciona(true)}
            aria-label="¿Cómo funciona PasoClaro?"
            className="min-h-[44px] px-2.5 border-2 border-[#1A1A1A] rounded-[8px] bg-[#FBF4E4] text-[#1D4E9E] font-bold text-xs whitespace-nowrap active:scale-[0.97]"
          >
            ¿Cómo funciona?
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          {!enBienvenida && (
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setEnBienvenida(true);
              }}
              aria-label={`Cambiar edad o sexo. Actual: ${edad} años`}
              className="min-h-[44px] px-2.5 border-2 border-[#1A1A1A] rounded-[8px] bg-[#F5C518] text-[#1A1A1A] font-bold text-sm flex items-center gap-1 tabular-nums active:scale-[0.97]"
            >
              <SlidersHorizontal size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>{edad}</span>
            </button>
          )}

          {/* Controles A / A+ / A++ para tamaño de letra */}
          <div
            className="flex items-center gap-1"
            role="group"
            aria-label="Tamaño de letra"
          >
            {(['A', 'A+', 'A++'] as FontScale[]).map((sizeOption) => {
              const active = fontScale === sizeOption;
              return (
                <button
                  key={sizeOption}
                  type="button"
                  onClick={() => setFontScale(sizeOption)}
                  aria-label={`Tamaño de letra ${sizeOption}`}
                  aria-pressed={active}
                  className={`min-h-[44px] min-w-[40px] px-1.5 border-2 border-[#1A1A1A] rounded-[8px] font-bold text-sm transition-transform active:scale-[0.97] ${
                    active
                      ? 'bg-[#1A1A1A] text-[#FBF4E4]'
                      : 'bg-[#FBF4E4] text-[#1A1A1A]'
                  }`}
                >
                  {sizeOption}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Contenedor principal centrado máx 480px */}
      <main
        className={`w-full max-w-[480px] flex-1 px-4 pt-4 ${
          enBienvenida ? 'pb-6' : 'pb-28'
        }`}
      >
        {enBienvenida ? (
          <BienvenidaView
            edad={edad}
            setEdad={(val) => {
              setEdad(val);
              setResultadoInicio(null);
            }}
            sexo={sexo}
            setSexo={(val) => {
              setSexo(val);
              setResultadoInicio(null);
            }}
            cartas={cartas}
            onEmpezar={() => {
              setEnBienvenida(false);
              setTab('inicio');
            }}
          />
        ) : (
          <>
            {tab === 'inicio' && (
              <InicioView
                edad={edad}
                sexo={sexo}
                elegibilidad={elegibilidad}
                resultado={resultadoInicio}
                setResultado={setResultadoInicio}
                onIrAMisCartas={() => handleChangeTab('cartas')}
                onOpenLive={() => setShowLivePlatica(true)}
              />
            )}

            {tab === 'cartas' && (
              <MisCartasView
                cartas={cartas}
                elegibilidad={elegibilidad}
                onOpenScanner={(cardId) => setScannerCardId(cardId)}
                onMarkAllSent={handleMarkAllSent}
              />
            )}

            {tab === 'ensayo' && (
              <EnsayoView elegibilidad={elegibilidad} cartas={cartas} />
            )}
          </>
        )}
      </main>

      {/* Barra inferior: Inicio · Mis cartas · Ensayo */}
      {!enBienvenida && (
        <nav
          aria-label="Navegación principal"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-30 bg-[#FBF4E4] border-t-4 border-[#1A1A1A] grid grid-cols-3"
        >
          <button
            type="button"
            onClick={() => handleChangeTab('inicio')}
            aria-label="Ir a Inicio: ¿Me toca?"
            aria-current={tab === 'inicio' ? 'page' : undefined}
            className={`min-h-[60px] py-2 px-1 flex flex-col items-center justify-center gap-0.5 font-bold text-sm border-r-2 border-[#1A1A1A] transition-transform active:scale-[0.97] ${
              tab === 'inicio'
                ? 'bg-[#F5C518] text-[#1A1A1A]'
                : 'bg-[#FBF4E4] text-[#1A1A1A]'
            }`}
          >
            <HelpCircle size={22} strokeWidth={2.5} aria-hidden="true" />
            <span>Inicio</span>
          </button>

          <button
            type="button"
            onClick={() => handleChangeTab('cartas')}
            aria-label="Ir a Mis cartas"
            aria-current={tab === 'cartas' ? 'page' : undefined}
            className={`min-h-[60px] py-2 px-1 flex flex-col items-center justify-center gap-0.5 font-bold text-sm border-r-2 border-[#1A1A1A] transition-transform active:scale-[0.97] ${
              tab === 'cartas'
                ? 'bg-[#F5C518] text-[#1A1A1A]'
                : 'bg-[#FBF4E4] text-[#1A1A1A]'
            }`}
          >
            <LayoutGrid size={22} strokeWidth={2.5} aria-hidden="true" />
            <span>Mis cartas</span>
          </button>

          <button
            type="button"
            onClick={() => handleChangeTab('ensayo')}
            aria-label="Ir a Ensayo de ventanilla"
            aria-current={tab === 'ensayo' ? 'page' : undefined}
            className={`min-h-[60px] py-2 px-1 flex flex-col items-center justify-center gap-0.5 font-bold text-sm transition-transform active:scale-[0.97] ${
              tab === 'ensayo'
                ? 'bg-[#F5C518] text-[#1A1A1A]'
                : 'bg-[#FBF4E4] text-[#1A1A1A]'
            }`}
          >
            <MessageSquare size={22} strokeWidth={2.5} aria-hidden="true" />
            <span>Ensayo</span>
          </button>
        </nav>
      )}

      {/* Escáner modal de cartas */}
      {scannerCardId && (
        <EscanerModal
          activeCardId={scannerCardId}
          onSelectCardId={(id) => setScannerCardId(id)}
          cartas={cartas}
          onSaveCardResult={handleSaveCardResult}
          onClose={() => setScannerCardId(null)}
        />
      )}

      {/* Hoja ¿Cómo funciona? para el jurado */}
      {showComoFunciona && (
        <ComoFuncionaModal
          onClose={() => setShowComoFunciona(false)}
          onResetDemo={handleResetDemo}
        />
      )}

      {/* Plática en vivo con Gemini Live API */}
      {showLivePlatica && (
        <LivePlaticaModal
          edad={edad}
          sexo={sexo}
          elegibilidad={elegibilidad}
          cartas={cartas}
          onOpenScanner={(cardId) => {
            setTab('cartas');
            setScannerCardId(cardId);
          }}
          onMarkAllSent={handleMarkAllSent}
          onClose={() => setShowLivePlatica(false)}
        />
      )}
    </div>
  );
}
