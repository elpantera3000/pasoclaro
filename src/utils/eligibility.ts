import type { CardState, EligibilityResult, Sexo } from '../types';
import requisitos from '../requisitos_bienestar.json';

export function calcularElegibilidad(edad: number, sexo: Sexo): EligibilityResult {
  if (edad >= 65) {
    return {
      elegible: true,
      programaId: 'adultos_mayores',
      programaNombre: 'Pensión Adultos Mayores',
      montoBimestral: 6400,
      motivoCodigo: 'adultos_mayores',
      tituloResultado: '¡Le toca!',
      resumenCorto:
        'Por tener 65 años o más, le corresponde la Pensión Adultos Mayores de $6,400 cada dos meses. Información del 26 de noviembre de 2026.',
    };
  }

  if (sexo === 'mujer' && edad >= 60 && edad <= 64) {
    return {
      elegible: true,
      programaId: 'mujeres_bienestar',
      programaNombre: 'Mujeres Bienestar',
      montoBimestral: 3100,
      motivoCodigo: 'mujeres_bienestar',
      tituloResultado: '¡Le toca!',
      resumenCorto:
        'Por ser mujer de 60 a 64 años, le corresponde Mujeres Bienestar de $3,100 cada dos meses. Al cumplir 65 pasa a Adultos Mayores. Información del 26 de noviembre de 2026.',
    };
  }

  if (sexo === 'hombre' && edad >= 60 && edad <= 64) {
    return {
      elegible: false,
      programaId: null,
      programaNombre: null,
      montoBimestral: null,
      motivoCodigo: 'hombre_60_64',
      tituloResultado: 'Todavía no le toca',
      resumenCorto:
        'Todavía no le toca, podrá registrarse al cumplir 65 años para recibir $6,400 cada dos meses. Información del 26 de noviembre de 2026.',
    };
  }

  return {
    elegible: false,
    programaId: null,
    programaNombre: null,
    montoBimestral: null,
    motivoCodigo: 'menor_60',
    tituloResultado: 'Todavía no le toca',
    resumenCorto:
      'Todavía no le toca porque el registro comienza desde los 60 años para mujeres o 65 años para todos. Información del 26 de noviembre de 2026.',
  };
}

export function createInitialCards(): CardState[] {
  return [
    {
      id: 'ine',
      numero: 1,
      tituloCarta: 'La INE',
      subtitulo: 'Identificación oficial vigente',
      sello: 'REVISAR',
      nota: 'Tome foto para revisar si está vigente.',
      siguientePaso: 'Lleve original y copia. También sirven pasaporte o credencial INAPAM.',
    },
    {
      id: 'curp',
      numero: 2,
      tituloCarta: 'La CURP',
      subtitulo: 'Impresión reciente',
      sello: 'REVISAR',
      nota: 'Tome foto para revisar su impresión.',
      siguientePaso: requisitos.documentos[1].como_conseguir || 'Se imprime gratis en gob.mx/curp.',
    },
    {
      id: 'acta',
      numero: 3,
      tituloCarta: 'El Acta',
      subtitulo: 'Acta de nacimiento legible',
      sello: 'REVISAR',
      nota: 'Tome foto para revisar que se lea bien.',
      siguientePaso: 'Lleve original y copia.',
    },
    {
      id: 'recibo',
      numero: 4,
      tituloCarta: 'El Recibo',
      subtitulo: 'Comprobante de domicilio',
      sello: 'REVISAR',
      nota: 'Luz, agua, teléfono, gas o predial menor a 6 meses.',
      siguientePaso: 'Lleve original y copia.',
    },
  ];
}
