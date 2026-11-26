import { Check, Lock, Minus, Plus } from 'lucide-react';
import type { CardState, Sexo } from '../types';
import { LoteriaIllustration } from './LoteriaArtwork';

interface BienvenidaViewProps {
  edad: number;
  setEdad: (edad: number) => void;
  sexo: Sexo;
  setSexo: (sexo: Sexo) => void;
  cartas: CardState[];
  onEmpezar: () => void;
}

export function BienvenidaView({
  edad,
  setEdad,
  sexo,
  setSexo,
  cartas,
  onEmpezar,
}: BienvenidaViewProps) {
  const fanRotations = ['-12deg', '-4deg', '4deg', '12deg'];
  const fanOffsets = ['translate-y-3', 'translate-y-0', 'translate-y-0', 'translate-y-3'];

  return (
    <section
      className="flex flex-col gap-5 pb-6"
      aria-labelledby="bienvenida-titulo"
    >
      {/* Abanico de las 4 cartas */}
      <div
        className="flex items-center justify-center pt-2 pb-1 px-2 overflow-hidden"
        aria-hidden="true"
      >
        <div className="flex items-end justify-center -space-x-5">
          {cartas.map((carta, idx) => (
            <div
              key={carta.id}
              style={{ transform: `rotate(${fanRotations[idx]})` }}
              className={`w-22 h-30 bg-[#FBF4E4] border-4 border-[#1A1A1A] rounded-[10px] shadow-[4px_4px_0_#1A1A1A] p-1.5 flex flex-col justify-between ${fanOffsets[idx]}`}
            >
              <span className="font-display text-xs leading-none text-[#1A1A1A]">
                {carta.numero}
              </span>
              <div className="w-14 h-12 mx-auto">
                <LoteriaIllustration cardId={carta.id} />
              </div>
              <span className="font-display text-[11px] leading-none text-center text-[#1A1A1A] border-t-2 border-[#1A1A1A] pt-1 truncate">
                {carta.tituloCarta}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Título */}
      <div className="text-center px-1">
        <h1
          id="bienvenida-titulo"
          className="font-display text-3xl sm:text-4xl leading-tight text-[#1A1A1A]"
        >
          Su pensión, carta por carta
        </h1>
        <p className="mt-2 text-lg font-bold text-[#1A1A1A]/85">
          Junte sus 4 cartas de lotería y revise en segundos si ya le toca.
        </p>
      </div>

      {/* Selector de edad */}
      <div className="loteria-surface bg-[#FBF4E4] p-4 flex flex-col items-center gap-3">
        <span className="font-bold text-lg text-[#1A1A1A]" id="edad-label">
          ¿Cuántos años tiene usted?
        </span>
        <div className="flex items-center justify-center gap-5 w-full">
          <button
            type="button"
            onClick={() => setEdad(Math.max(18, edad - 1))}
            aria-label="Restar un año a su edad"
            className="loteria-btn-circle w-16 h-16 bg-[#F5C518] text-[#1A1A1A] flex items-center justify-center shrink-0"
          >
            <Minus size={30} strokeWidth={3.5} aria-hidden="true" />
          </button>

          <div
            className="min-w-[110px] text-center"
            aria-labelledby="edad-label"
            aria-live="polite"
          >
            <span className="font-display text-5xl text-[#1A1A1A] tabular-nums block leading-none">
              {edad}
            </span>
            <span className="text-base font-bold text-[#1A1A1A]">años</span>
          </div>

          <button
            type="button"
            onClick={() => setEdad(Math.min(110, edad + 1))}
            aria-label="Sumar un año a su edad"
            className="loteria-btn-circle w-16 h-16 bg-[#F5C518] text-[#1A1A1A] flex items-center justify-center shrink-0"
          >
            <Plus size={30} strokeWidth={3.5} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Selector Soy mujer / Soy hombre */}
      <div
        className="grid grid-cols-2 gap-3"
        role="radiogroup"
        aria-label="Seleccione su sexo para revisar si aplica Mujeres Bienestar"
      >
        <button
          type="button"
          role="radio"
          aria-checked={sexo === 'mujer'}
          onClick={() => setSexo('mujer')}
          className={`loteria-btn px-3 py-3 font-bold text-lg flex items-center justify-center gap-2 ${
            sexo === 'mujer'
              ? 'bg-[#1D4E9E] text-[#FBF4E4]'
              : 'bg-[#FBF4E4] text-[#1A1A1A]'
          }`}
        >
          {sexo === 'mujer' && <Check size={22} strokeWidth={3} aria-hidden="true" />}
          <span>Soy mujer</span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={sexo === 'hombre'}
          onClick={() => setSexo('hombre')}
          className={`loteria-btn px-3 py-3 font-bold text-lg flex items-center justify-center gap-2 ${
            sexo === 'hombre'
              ? 'bg-[#1D4E9E] text-[#FBF4E4]'
              : 'bg-[#FBF4E4] text-[#1A1A1A]'
          }`}
        >
          {sexo === 'hombre' && <Check size={22} strokeWidth={3} aria-hidden="true" />}
          <span>Soy hombre</span>
        </button>
      </div>

      {/* Aviso corto de privacidad */}
      <div className="flex items-center justify-center gap-2.5 px-3 py-2 text-base font-bold text-[#1A1A1A]">
        <Lock size={20} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
        <p>Solo usamos su edad. Las fotos se revisan y se borran.</p>
      </div>

      {/* Único botón rojo en la pantalla */}
      <button
        type="button"
        onClick={onEmpezar}
        aria-label="Empezar a revisar si le toca la pensión"
        className="loteria-btn w-full bg-[#C8102E] text-[#FBF4E4] font-display text-2xl py-4 px-6 flex items-center justify-center"
      >
        Empezar
      </button>

      <p className="text-center text-sm font-bold text-[#1A1A1A]/80">
        Hecho con Google Gemini · Información oficial al 26 nov 2026
      </p>
    </section>
  );
}
