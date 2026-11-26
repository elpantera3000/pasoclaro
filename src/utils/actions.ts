import type { CardState, EligibilityResult } from '../types';

export function speakTextEsMx(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'es-MX';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const mxVoice =
      voices.find((v) => v.lang.toLowerCase() === 'es-mx') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('es'));
    if (mxVoice) {
      utterance.voice = mxVoice;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors on restricted devices
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

function loadImageViaObjectUrl(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo decodificar la imagen en el navegador.'));
    };
    img.src = objectUrl;
  });
}

export async function resizeImageToBase64(
  file: File,
  maxDimension = 1024
): Promise<{ base64: string; mimeType: 'image/jpeg' }> {
  let bitmap: ImageBitmap | null = null;
  let source: ImageBitmap | HTMLImageElement;
  let origWidth = 0;
  let origHeight = 0;

  if (typeof createImageBitmap === 'function') {
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      source = bitmap;
      origWidth = bitmap.width;
      origHeight = bitmap.height;
    } catch {
      try {
        bitmap = await createImageBitmap(file);
        source = bitmap;
        origWidth = bitmap.width;
        origHeight = bitmap.height;
      } catch {
        const img = await loadImageViaObjectUrl(file);
        source = img;
        origWidth = img.naturalWidth || img.width;
        origHeight = img.naturalHeight || img.height;
      }
    }
  } else {
    const img = await loadImageViaObjectUrl(file);
    source = img;
    origWidth = img.naturalWidth || img.width;
    origHeight = img.naturalHeight || img.height;
  }

  try {
    if (!origWidth || !origHeight) {
      throw new Error('La fotografía tiene dimensiones inválidas (0 px).');
    }

    let width = origWidth;
    let height = origHeight;
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.max(1, Math.round((height * maxDimension) / width));
        width = maxDimension;
      } else {
        width = Math.max(1, Math.round((width * maxDimension) / height));
        height = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo crear el lienzo para procesar la foto.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    const commaIdx = dataUrl.indexOf(',');
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    if (!base64) {
      throw new Error('No se pudo convertir la foto a JPEG.');
    }

    return { base64, mimeType: 'image/jpeg' };
  } finally {
    if (bitmap) {
      try {
        bitmap.close();
      } catch {
        // Ignore close errors
      }
    }
  }
}

export function crearRecordatorioICS(motivo: string, diasDesdeHoy: number): void {
  const now = new Date();
  const days = Number.isFinite(diasDesdeHoy) ? Math.max(1, Math.round(diasDesdeHoy)) : 7;
  const target = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  target.setHours(10, 0, 0, 0);

  const pad = (n: number) => String(n).padStart(2, '0');
  const formatICSDate = (d: Date) =>
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(
      d.getMinutes()
    )}00`;

  const end = new Date(target.getTime() + 30 * 60 * 1000);
  const stamp = formatICSDate(now);
  const dtStart = formatICSDate(target);
  const dtEnd = formatICSDate(end);

  const safeSummary = motivo.replace(/[\r\n]/g, ' ').trim() || 'Revisar registro Pensión Bienestar';

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PasoClaro//Guia Pension Bienestar//ES',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:pasoclaro-${Date.now()}@pasoclaro.mx`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:PasoClaro: ${safeSummary}`,
    'DESCRIPTION:Recordatorio de PasoClaro. Revise fechas de registro en gob.mx/bienestar o llame gratis al 800 639 42 64.',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'recordatorio-pasoclaro.ics';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function llamarLineaBienestar(): void {
  window.location.href = 'tel:8006394264';
}

export function buildFamilyShareText(
  elegibilidad: EligibilityResult,
  cartas: CardState[]
): string {
  const programa = elegibilidad.programaNombre
    ? `${elegibilidad.programaNombre} ($${elegibilidad.montoBimestral?.toLocaleString('es-MX')} cada dos meses)`
    : 'Pensión para el Bienestar';

  const lineasCartas = cartas.map((c) => {
    const estado =
      c.sello === 'LISTO' || c.sello === 'ENVIADA'
        ? 'LISTO'
        : c.sello === 'REVISAR'
          ? 'Por revisar'
          : `${c.sello} (${c.nota})`;
    return `${c.numero}. ${c.tituloCarta}: ${estado}`;
  });

  return [
    `PasoClaro - Mis 4 cartas para ${programa}:`,
    ...lineasCartas,
    'Teléfono gratis del Bienestar: 800 639 42 64.',
    'Información del 26 de noviembre de 2026.',
  ].join('\n');
}

export async function compartirGuiaFamilia(texto: string): Promise<'shared' | 'whatsapp'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: 'PasoClaro: Mis 4 cartas del Bienestar',
        text: texto,
      });
      return 'shared';
    } catch {
      // Fallback to WhatsApp if share sheet was dismissed or unsupported on desktop
    }
  }
  const waUrl = `https://wa.me/?text=${encodeURIComponent(texto)}`;
  window.location.href = waUrl;
  return 'whatsapp';
}
