import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Search,
  Send,
  XCircle,
} from 'lucide-react';
import type { CardId, StampType } from '../types';

export function LoteriaIllustration({ cardId }: { cardId: CardId }) {
  switch (cardId) {
    case 'ine':
      return (
        <svg
          viewBox="0 0 120 96"
          className="w-full h-full"
          aria-hidden="true"
        >
          <rect
            x="10"
            y="14"
            width="100"
            height="68"
            rx="6"
            fill="#FBF4E4"
            stroke="#1A1A1A"
            strokeWidth="4"
          />
          <rect x="10" y="14" width="100" height="16" fill="#1D4E9E" stroke="#1A1A1A" strokeWidth="4" />
          {/* Photo box */}
          <rect
            x="18"
            y="38"
            width="28"
            height="34"
            rx="3"
            fill="#F5C518"
            stroke="#1A1A1A"
            strokeWidth="3"
          />
          <circle cx="32" cy="49" r="6" fill="#1A1A1A" />
          <path d="M22 68 C22 59, 42 59, 42 68" fill="#1A1A1A" />
          {/* Text lines */}
          <rect x="54" y="39" width="46" height="6" rx="2" fill="#1A1A1A" />
          <rect x="54" y="50" width="38" height="5" rx="2" fill="#1A1A1A" />
          <rect x="54" y="61" width="44" height="8" rx="2" fill="#C8102E" />
        </svg>
      );

    case 'curp':
      return (
        <svg
          viewBox="0 0 120 96"
          className="w-full h-full"
          aria-hidden="true"
        >
          <rect
            x="18"
            y="8"
            width="84"
            height="80"
            rx="4"
            fill="#FBF4E4"
            stroke="#1A1A1A"
            strokeWidth="4"
          />
          <rect x="18" y="8" width="84" height="14" fill="#1E7A3C" stroke="#1A1A1A" strokeWidth="4" />
          <circle cx="60" cy="40" r="12" fill="#F5C518" stroke="#1A1A1A" strokeWidth="3" />
          <path d="M54 40 L60 33 L66 40 L60 47 Z" fill="#1A1A1A" />
          <rect x="28" y="59" width="64" height="7" rx="2" fill="#1A1A1A" />
          <rect x="34" y="71" width="52" height="6" rx="2" fill="#1D4E9E" />
        </svg>
      );

    case 'acta':
      return (
        <svg
          viewBox="0 0 120 96"
          className="w-full h-full"
          aria-hidden="true"
        >
          <rect
            x="20"
            y="8"
            width="80"
            height="80"
            rx="4"
            fill="#FBF4E4"
            stroke="#1A1A1A"
            strokeWidth="4"
          />
          <rect x="28" y="18" width="64" height="7" rx="2" fill="#1D4E9E" />
          <rect x="28" y="31" width="64" height="5" rx="2" fill="#1A1A1A" />
          <rect x="28" y="41" width="48" height="5" rx="2" fill="#1A1A1A" />
          <rect x="28" y="51" width="56" height="5" rx="2" fill="#1A1A1A" />
          {/* Official seal + ribbon */}
          <path d="M68 68 L62 86 L72 81 L78 86 L76 68 Z" fill="#C8102E" stroke="#1A1A1A" strokeWidth="2.5" />
          <circle cx="72" cy="66" r="11" fill="#F5C518" stroke="#1A1A1A" strokeWidth="3" />
          <circle cx="72" cy="66" r="4" fill="#1A1A1A" />
        </svg>
      );

    case 'recibo':
      return (
        <svg
          viewBox="0 0 120 96"
          className="w-full h-full"
          aria-hidden="true"
        >
          {/* House + bill */}
          <path
            d="M16 48 L44 22 L72 48 V80 H16 Z"
            fill="#F5C518"
            stroke="#1A1A1A"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <rect x="36" y="56" width="16" height="24" fill="#1D4E9E" stroke="#1A1A1A" strokeWidth="3" />
          {/* Receipt paper */}
          <rect
            x="64"
            y="18"
            width="40"
            height="62"
            rx="3"
            fill="#FBF4E4"
            stroke="#1A1A1A"
            strokeWidth="4"
          />
          <rect x="71" y="28" width="26" height="6" rx="2" fill="#C8102E" />
          <rect x="71" y="40" width="26" height="5" rx="2" fill="#1A1A1A" />
          <rect x="71" y="50" width="20" height="5" rx="2" fill="#1A1A1A" />
          <rect x="71" y="62" width="26" height="8" rx="2" fill="#1E7A3C" />
        </svg>
      );
  }
}

export function SelloCarta({
  sello,
  size = 'md',
}: {
  sello: StampType;
  size?: 'sm' | 'md' | 'lg';
}) {
  const styles: Record<
    StampType,
    { border: string; text: string; bg: string; Icon: typeof CheckCircle2 }
  > = {
    LISTO: {
      border: 'border-[#1E7A3C]',
      text: 'text-[#1E7A3C]',
      bg: 'bg-[#FBF4E4]',
      Icon: CheckCircle2,
    },
    ENVIADA: {
      border: 'border-[#1E7A3C]',
      text: 'text-[#1E7A3C]',
      bg: 'bg-[#FBF4E4]',
      Icon: Send,
    },
    VENCIDA: {
      border: 'border-[#C8102E]',
      text: 'text-[#C8102E]',
      bg: 'bg-[#FBF4E4]',
      Icon: AlertTriangle,
    },
    FALTA: {
      border: 'border-[#C8102E]',
      text: 'text-[#C8102E]',
      bg: 'bg-[#FBF4E4]',
      Icon: XCircle,
    },
    BORROSA: {
      border: 'border-[#C8102E]',
      text: 'text-[#C8102E]',
      bg: 'bg-[#FBF4E4]',
      Icon: EyeOff,
    },
    REVISAR: {
      border: 'border-[#1A1A1A]',
      text: 'text-[#1A1A1A]',
      bg: 'bg-[#FBF4E4]',
      Icon: Search,
    },
  };

  const cfg = styles[sello];
  const Icon = cfg.Icon;

  const sizeClasses =
    size === 'lg'
      ? 'px-3.5 py-1.5 text-lg gap-2'
      : size === 'sm'
        ? 'px-2 py-0.5 text-xs gap-1'
        : 'px-2.5 py-1 text-sm gap-1.5';

  const iconSize = size === 'lg' ? 22 : size === 'sm' ? 14 : 17;

  return (
    <div
      className={`loteria-stamp inline-flex items-center font-display uppercase tracking-wider select-none ${cfg.border} ${cfg.text} ${cfg.bg} ${sizeClasses}`}
      aria-label={`Estado: ${sello}`}
    >
      <Icon size={iconSize} strokeWidth={2.75} aria-hidden="true" />
      <span>{sello}</span>
    </div>
  );
}
