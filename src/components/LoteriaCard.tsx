import type { CardState } from '../types';
import { LoteriaIllustration, SelloCarta } from './LoteriaArtwork';

interface LoteriaCardProps {
  card: CardState;
  onClick?: () => void;
  compact?: boolean;
  showStamp?: boolean;
  highlight?: boolean;
}

export function LoteriaCard({
  card,
  onClick,
  compact = false,
  showStamp = true,
  highlight = false,
}: LoteriaCardProps) {
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-label={
        onClick
          ? `Carta ${card.numero}: ${card.tituloCarta}. Estado: ${card.sello}. Tocar para revisar con cámara.`
          : `Carta ${card.numero}: ${card.tituloCarta}`
      }
      className={`relative flex flex-col justify-between bg-[#FBF4E4] text-[#1A1A1A] loteria-surface text-left w-full ${
        compact ? 'p-2.5 min-h-[175px]' : 'p-3 min-h-[210px]'
      } ${
        onClick
          ? 'cursor-pointer transition-transform duration-150 active:scale-[0.97] hover:bg-[#F5C518]/15'
          : ''
      } ${highlight ? 'ring-4 ring-[#F5C518]' : ''}`}
    >
      {/* Top Row: Number & mini badge */}
      <div className="flex items-center justify-between w-full">
        <span className="font-display text-lg leading-none text-[#1A1A1A]">
          {card.numero}
        </span>
        {showStamp && (
          <div className="z-10">
            <SelloCarta sello={card.sello} size={compact ? 'sm' : 'sm'} />
          </div>
        )}
      </div>

      {/* Center Illustration */}
      <div
        className={`w-full flex items-center justify-center my-2 ${
          compact ? 'h-20' : 'h-24'
        }`}
      >
        <div className="w-24 h-20">
          <LoteriaIllustration cardId={card.id} />
        </div>
      </div>

      {/* Bottom Title Banner */}
      <div className="w-full border-t-2 border-[#1A1A1A] pt-1.5 text-center">
        <p className="font-display text-base leading-tight text-[#1A1A1A] truncate">
          {card.tituloCarta}
        </p>
        {!compact && (
          <p className="text-xs font-bold text-[#1A1A1A]/80 leading-tight mt-0.5 truncate">
            {card.subtitulo}
          </p>
        )}
      </div>
    </Tag>
  );
}

export function BarajeandoLoader({
  label = 'Barajeando…',
  progress = 65,
}: {
  label?: string;
  progress?: number;
}) {
  return (
    <div
      className="loteria-surface bg-[#FBF4E4] p-6 flex flex-col items-center text-center gap-5"
      role="status"
      aria-live="polite"
    >
      {/* 3 red face-down Loteria cards */}
      <div className="flex items-center justify-center gap-3 py-2" aria-hidden="true">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            style={{ animationDelay: `${idx * 150}ms` }}
            className="w-16 h-24 bg-[#C8102E] border-4 border-[#1A1A1A] rounded-[10px] shadow-[4px_4px_0_#1A1A1A] flex items-center justify-center animate-card-shuffle"
          >
            <div className="w-9 h-14 border-2 border-[#FBF4E4] rounded flex items-center justify-center">
              <div className="w-4 h-4 bg-[#F5C518] rotate-45 border-2 border-[#1A1A1A]" />
            </div>
          </div>
        ))}
      </div>

      <p className="font-display text-2xl text-[#1A1A1A]">{label}</p>

      {/* Solid progress bar (no gradients) */}
      <div className="w-full h-5 bg-[#FBF4E4] border-4 border-[#1A1A1A] rounded-[10px] overflow-hidden">
        <div
          className="h-full bg-[#1D4E9E] transition-all duration-300"
          style={{ width: `${Math.min(100, Math.max(15, progress))}%` }}
        />
      </div>
    </div>
  );
}
