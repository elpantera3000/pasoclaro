import { useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Info,
  Phone,
  Send,
  Share2,
  X,
} from 'lucide-react';
import requisitos from '../requisitos_bienestar.json';
import type {
  AssistantProposedAction,
  CardId,
  CardState,
  EligibilityResult,
} from '../types';
import {
  buildFamilyShareText,
  compartirGuiaFamilia,
  crearRecordatorioICS,
  llamarLineaBienestar,
} from '../utils/actions';
import { LoteriaCard } from './LoteriaCard';

interface MisCartasViewProps {
  cartas: CardState[];
  elegibilidad: EligibilityResult;
  onOpenScanner: (cardId: CardId) => void;
  onMarkAllSent: () => void;
}

export function MisCartasView({
  cartas,
  elegibilidad,
  onOpenScanner,
  onMarkAllSent,
}: MisCartasViewProps) {
  const [propuestaDescartada, setPropuestaDescartada] = useState(false);
  const [recordatorioCreadoMsg, setRecordatorioCreadoMsg] = useState<string | null>(null);
  const [confirmacionPendiente, setConfirmacionPendiente] =
    useState<AssistantProposedAction | null>(null);
  const [cargandoAsistente, setCargandoAsistente] = useState(false);
  const [enviadaAFamilia, setEnviadaAFamilia] = useState(false);

  const porResolver = cartas.filter(
    (c) => c.sello !== 'LISTO' && c.sello !== 'ENVIADA'
  ).length;

  const cartasConNotas = cartas.filter(
    (c) => c.sello !== 'LISTO' && c.sello !== 'ENVIADA'
  );

  const programaTexto = elegibilidad.programaNombre || 'la pensión';

  const resumenCartasTexto = cartas
    .map((c) => `${c.numero}. ${c.tituloCarta}: ${c.sello} - ${c.nota}`)
    .join('\n');

  async function solicitarAccionAsistente(
    intencion: string,
    fallbackAction: AssistantProposedAction
  ) {
    setCargandoAsistente(true);
    try {
      const resp = await fetch('/api/asistente-accion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intencion,
          resumenCartas: resumenCartasTexto,
        }),
      });
      if (!resp.ok) throw new Error('Error asistente');
      const data = (await resp.json()) as { action?: AssistantProposedAction | null };
      if (data.action) {
        setConfirmacionPendiente(data.action);
      } else {
        setConfirmacionPendiente(fallbackAction);
      }
    } catch {
      setConfirmacionPendiente(fallbackAction);
    } finally {
      setCargandoAsistente(false);
    }
  }

  async function aceptarPropuestaRecordatorio() {
    setCargandoAsistente(true);
    try {
      const resp = await fetch('/api/asistente-accion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intencion:
            'Crear un recordatorio para revisar cuando abra el registro de la Pensión del Bienestar en 7 días.',
          resumenCartas: resumenCartasTexto,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        action?: AssistantProposedAction | null;
      };
      const motivo =
        typeof data.action?.args?.motivo === 'string'
          ? data.action.args.motivo
          : 'Revisar apertura de registro Pensión Bienestar';
      const dias =
        typeof data.action?.args?.diasDesdeHoy === 'number'
          ? data.action.args.diasDesdeHoy
          : 7;
      crearRecordatorioICS(motivo, dias);
      setRecordatorioCreadoMsg(
        `Recordatorio listo para agregar a su calendario (en ${dias} días).`
      );
      setPropuestaDescartada(true);
    } catch {
      crearRecordatorioICS('Revisar apertura de registro Pensión Bienestar', 7);
      setRecordatorioCreadoMsg(
        'Recordatorio listo para agregar a su calendario (en 7 días).'
      );
      setPropuestaDescartada(true);
    } finally {
      setCargandoAsistente(false);
    }
  }

  async function ejecutarAccionConfirmada(action: AssistantProposedAction) {
    setConfirmacionPendiente(null);
    if (action.name === 'crearRecordatorio') {
      const motivo =
        typeof action.args.motivo === 'string'
          ? action.args.motivo
          : 'Revisar registro Pensión Bienestar';
      const dias =
        typeof action.args.diasDesdeHoy === 'number' ? action.args.diasDesdeHoy : 7;
      crearRecordatorioICS(motivo, dias);
      setRecordatorioCreadoMsg(
        `Recordatorio listo para agregar a su calendario (en ${dias} días).`
      );
    } else if (action.name === 'llamarBienestar') {
      llamarLineaBienestar();
    } else if (action.name === 'compartirGuia') {
      const texto = buildFamilyShareText(elegibilidad, cartas);
      await compartirGuiaFamilia(texto);
      onMarkAllSent();
      setEnviadaAFamilia(true);
    }
  }

  return (
    <section className="flex flex-col gap-5 pb-6" aria-labelledby="cartas-titulo">
      {/* Encabezado y conteo */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 id="cartas-titulo" className="font-display text-3xl text-[#1A1A1A]">
            Mis 4 cartas
          </h1>
          <p className="text-lg font-bold text-[#1A1A1A] tabular-nums" aria-live="polite">
            {porResolver === 0
              ? '¡Todas sus cartas están listas!'
              : `${porResolver} de 4 por resolver`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenScanner('ine')}
          aria-label="Abrir cámara para revisar foto de un documento"
          className="loteria-btn bg-[#F5C518] text-[#1A1A1A] font-bold px-4 py-2 text-base shrink-0"
        >
          Revisar foto
        </button>
      </div>

      {/* Confirmación de envío a la familia */}
      {enviadaAFamilia && (
        <div
          className="loteria-surface bg-[#1E7A3C] text-[#FBF4E4] p-4 flex items-center gap-3"
          role="status"
          aria-live="polite"
        >
          <CheckCircle2 size={28} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
          <p className="font-display text-xl">Su familia ya tiene sus cartas</p>
        </div>
      )}

      {/* Rejilla 2x2 de las 4 cartas */}
      <div className="grid grid-cols-2 gap-3.5">
        {cartas.map((carta) => (
          <LoteriaCard
            key={carta.id}
            card={carta}
            compact
            onClick={() => onOpenScanner(carta.id)}
          />
        ))}
      </div>

      {/* Nota de lo que falta */}
      <div className="loteria-surface bg-[#FBF4E4] p-4 flex flex-col gap-2">
        <h2 className="font-display text-xl text-[#1A1A1A]">
          {cartasConNotas.length > 0
            ? 'Qué revisar en sus cartas'
            : 'Sus documentos revisados'}
        </h2>
        {cartasConNotas.length > 0 ? (
          <ul className="space-y-2 text-base font-bold text-[#1A1A1A]">
            {cartasConNotas.map((c) => (
              <li key={c.id} className="border-b border-[#1A1A1A]/20 pb-1.5 last:border-b-0 last:pb-0">
                <span className="text-[#C8102E]">{c.tituloCarta}:</span>{' '}
                <span>{c.nota}</span>{' '}
                <span className="text-[#1D4E9E]">{c.siguientePaso}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-base font-bold text-[#1E7A3C]">
            Sus 4 documentos están completos. Llévelos en original y copia.
          </p>
        )}
      </div>

      {/* Tarjeta amarilla: Diga en ventanilla */}
      <div className="loteria-surface bg-[#F5C518] text-[#1A1A1A] p-4 flex flex-col gap-1.5">
        <p className="font-display text-lg">Diga en ventanilla:</p>
        <p className="text-lg font-bold leading-snug">
          «Vengo a registrarme a {programaTexto}. Traigo mis papeles en original y copia.»
        </p>
      </div>

      {/* Tarjeta Asistente que actúa: Propuesta de recordatorio */}
      {!propuestaDescartada && (
        <div className="loteria-surface bg-[#FBF4E4] p-4 flex flex-col gap-3">
          <div className="flex items-start gap-2.5">
            <Bell size={24} strokeWidth={2.5} className="text-[#1D4E9E] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-[#1D4E9E]">✦ Revisado con Gemini</p>
              <p className="font-display text-lg text-[#1A1A1A]">El asistente propone:</p>
              <p className="text-lg font-bold text-[#1A1A1A]">
                ¿Le aviso cuando abra el registro?
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={cargandoAsistente}
              aria-label="Sí, crear recordatorio en mi calendario"
              onClick={() => void aceptarPropuestaRecordatorio()}
              className="loteria-btn bg-[#1E7A3C] text-[#FBF4E4] font-bold text-lg px-4 py-2 flex items-center justify-center gap-2"
            >
              <Check size={20} strokeWidth={3} aria-hidden="true" />
              <span>Sí</span>
            </button>
            <button
              type="button"
              disabled={cargandoAsistente}
              aria-label="No, descartar propuesta de recordatorio"
              onClick={() => setPropuestaDescartada(true)}
              className="loteria-btn bg-[#FBF4E4] text-[#1A1A1A] font-bold text-lg px-4 py-2 flex items-center justify-center gap-2"
            >
              <X size={20} strokeWidth={3} aria-hidden="true" />
              <span>No</span>
            </button>
          </div>
        </div>
      )}

      {recordatorioCreadoMsg && (
        <div
          className="loteria-surface bg-[#FBF4E4] p-3.5 flex items-center gap-2.5 text-[#1E7A3C] font-bold"
          role="status"
          aria-live="polite"
        >
          <Calendar size={22} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
          <span>{recordatorioCreadoMsg}</span>
        </div>
      )}

      {/* Modal/Tarjeta de confirmación Sí/No para acciones del asistente */}
      {confirmacionPendiente && (
        <div
          className="loteria-surface bg-[#F5C518] text-[#1A1A1A] p-4 flex flex-col gap-3"
          role="alertdialog"
          aria-labelledby="confirmar-accion-titulo"
        >
          <p className="text-sm font-bold text-[#1D4E9E]">✦ Propuesta de Gemini</p>
          <p id="confirmar-accion-titulo" className="font-display text-xl">
            Confirme por favor
          </p>
          <p className="text-lg font-bold">{confirmacionPendiente.preguntaConfirmacion}</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              aria-label="Sí, ejecutar esta acción"
              onClick={() => void ejecutarAccionConfirmada(confirmacionPendiente)}
              className="loteria-btn bg-[#1E7A3C] text-[#FBF4E4] font-bold text-lg px-4 py-2 flex items-center justify-center gap-2"
            >
              <Check size={20} strokeWidth={3} aria-hidden="true" />
              <span>Sí</span>
            </button>
            <button
              type="button"
              aria-label="No, cancelar esta acción"
              onClick={() => setConfirmacionPendiente(null)}
              className="loteria-btn bg-[#FBF4E4] text-[#1A1A1A] font-bold text-lg px-4 py-2 flex items-center justify-center gap-2"
            >
              <X size={20} strokeWidth={3} aria-hidden="true" />
              <span>No</span>
            </button>
          </div>
        </div>
      )}

      {/* Único botón rojo en pantalla: Mandar a mi familia */}
      <button
        type="button"
        disabled={cargandoAsistente}
        aria-label="Mandar el resumen de sus 4 cartas a su familia"
        onClick={() =>
          void solicitarAccionAsistente(
            'Quiero mandar el resumen de mis 4 cartas y pasos a mi familia.',
            {
              name: 'compartirGuia',
              args: { texto: buildFamilyShareText(elegibilidad, cartas) },
              preguntaConfirmacion:
                '¿Quiere mandar sus 4 cartas y estos pasos a su familia ahora?',
            }
          )
        }
        className="loteria-btn w-full bg-[#C8102E] text-[#FBF4E4] font-display text-2xl py-4 px-5 flex items-center justify-center gap-2.5"
      >
        <Share2 size={24} strokeWidth={2.5} aria-hidden="true" />
        <span>Mandar a mi familia</span>
      </button>

      {/* Estado del registro y qué llevar */}
      <div className="loteria-surface bg-[#1D4E9E] text-[#FBF4E4] p-4 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Info size={22} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
          <h2 className="font-display text-xl">Estado del registro</h2>
        </div>
        <p className="text-lg font-bold">{requisitos.registro.frase_estado}</p>
        <p className="text-base">
          Último periodo: {requisitos.registro.ultimo_periodo}. Dónde: {requisitos.registro.donde}.
        </p>
        <p className="text-base font-bold text-[#F5C518]">
          {requisitos.registro.visita_domiciliaria}
        </p>
        <button
          type="button"
          disabled={cargandoAsistente}
          aria-label="Llamar gratis a la Línea del Bienestar 800 639 42 64"
          onClick={() =>
            void solicitarAccionAsistente(
              'Quiero llamar por teléfono a la Línea del Bienestar.',
              {
                name: 'llamarBienestar',
                args: { motivo: 'Pedir informes o visita domiciliaria' },
                preguntaConfirmacion:
                  '¿Quiere abrir la llamada gratis a la Línea del Bienestar (800 639 42 64)?',
              }
            )
          }
          className="loteria-btn bg-[#F5C518] text-[#1A1A1A] font-bold text-lg px-4 py-3 mt-1 flex items-center justify-center gap-2"
        >
          <Phone size={20} strokeWidth={2.5} aria-hidden="true" />
          <span>Llamar gratis: 800 639 42 64</span>
        </button>
      </div>

      {/* Qué llevar */}
      <div className="loteria-surface bg-[#FBF4E4] p-4 flex flex-col gap-2">
        <h2 className="font-display text-xl text-[#1A1A1A]">Qué llevar en su carpeta</h2>
        <ul className="space-y-2 text-base font-bold text-[#1A1A1A]">
          {requisitos.documentos.map((doc) => (
            <li key={doc.id} className="flex items-start gap-2">
              <Send size={16} strokeWidth={2.5} className="mt-1 shrink-0 text-[#1D4E9E]" aria-hidden="true" />
              <span>
                {doc.nombre}: {doc.llevar}.
                {doc.aceptados ? ` (${doc.aceptados.join(', ')})` : ''}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Los 5 pasos de guia_pasos_base */}
      <div className="loteria-surface bg-[#FBF4E4] p-4 flex flex-col gap-3">
        <h2 className="font-display text-xl text-[#1A1A1A]">Sus 5 pasos para registrarse</h2>
        <ol className="space-y-3">
          {requisitos.guia_pasos_base.map((paso) => (
            <li
              key={paso.orden}
              className="flex items-start gap-3 border-b border-[#1A1A1A]/20 pb-2.5 last:border-b-0 last:pb-0"
            >
              <span className="font-display text-lg w-8 h-8 rounded-full bg-[#F5C518] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0 tabular-nums">
                {paso.orden}
              </span>
              <div>
                <p className="font-bold text-lg text-[#1A1A1A] leading-tight">
                  {paso.titulo}
                </p>
                <p className="text-base text-[#1A1A1A]/85 mt-0.5">{paso.detalle}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Fecha de actualización */}
      <p className="text-center text-base font-bold text-[#1A1A1A]">
        Información del 26 de noviembre de 2026
      </p>
    </section>
  );
}
