export type Sexo = 'mujer' | 'hombre';

export type CardId = 'ine' | 'curp' | 'acta' | 'recibo';

export type StampType = 'REVISAR' | 'LISTO' | 'VENCIDA' | 'FALTA' | 'BORROSA' | 'ENVIADA';

export type FontScale = 'A' | 'A+' | 'A++';

export type MainTab = 'inicio' | 'cartas' | 'ensayo';

export type CardScanResult = {
  tipo_detectado: 'ine' | 'pasaporte' | 'inapam' | 'curp' | 'acta' | 'comprobante' | 'otro';
  es_el_esperado: boolean;
  legible: boolean;
  vigente: boolean | null;
  anio_vigencia: number | null;
  problema: 'vencida' | 'ilegible' | 'no_corresponde' | 'antiguo' | 'ninguno';
  mensaje: string;
  siguiente_paso: string;
};

export interface CardState {
  id: CardId;
  numero: number;
  tituloCarta: string;
  subtitulo: string;
  sello: StampType;
  nota: string;
  siguientePaso: string;
  scanResult?: CardScanResult;
}

export interface EligibilityResult {
  elegible: boolean;
  programaId: 'adultos_mayores' | 'mujeres_bienestar' | null;
  programaNombre: string | null;
  montoBimestral: number | null;
  motivoCodigo: 'adultos_mayores' | 'mujeres_bienestar' | 'hombre_60_64' | 'menor_60';
  tituloResultado: string;
  resumenCorto: string;
}

export interface MeTocaResponse extends EligibilityResult {
  pregunta: string;
  es_sobre_pension: boolean;
  mensaje: string;
  fueraDeLinea?: boolean;
}

export interface AssistantProposedAction {
  name: 'crearRecordatorio' | 'llamarBienestar' | 'compartirGuia';
  args: Record<string, unknown>;
  preguntaConfirmacion: string;
}

export interface EnsayoTurn {
  pregunta: string;
  respuesta: string;
  retroalimentacion?: string;
}

export interface EnsayoFinalFeedback {
  lo_que_hizo_bien: string;
  lo_que_falto: string;
  mensaje_final: string;
  fueraDeLinea?: boolean;
}
