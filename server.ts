import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';
import { WebSocketServer } from 'ws';
import { GoogleGenAI, Modality, ThinkingLevel, Type } from '@google/genai';
import type { FunctionDeclaration, LiveServerMessage } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const requisitosPath = path.resolve(__dirname, 'src/requisitos_bienestar.json');
const requisitosRaw = fs.readFileSync(requisitosPath, 'utf-8');
const requisitos = JSON.parse(requisitosRaw);

const SYSTEM_INSTRUCTION =
  'Eres PasoClaro, guía de la Pensión para el Bienestar para personas mayores en México. ' +
  'Habla de usted, en español de México sencillo, frases de menos de 15 palabras, máximo 3 frases. ' +
  'Usa SOLO la información del CONTEXTO OFICIAL. Si algo no está ahí, dilo y recomienda llamar gratis a la Línea del Bienestar 800 639 42 64. ' +
  'Nunca pidas nombre, CURP, dirección ni número de INE. ' +
  'Termina indicando la fecha de la información cuando des requisitos o montos. ' +
  'CONTEXTO OFICIAL: ' +
  requisitosRaw;

const MODEL_NAME = 'gemini-4-hydrogen';
const FAST_VISION_MODEL = 'gemini-3.1-flash-lite';
const LIVE_MODEL_NAME = 'gemini-3.8-live';

function getAiClient(apiVersion?: string): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function calcularElegibilidadServer(edad: number, sexo: 'mujer' | 'hombre') {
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

const crearRecordatorioDecl: FunctionDeclaration = {
  name: 'crearRecordatorio',
  description:
    'Crea un recordatorio en el calendario del teléfono para avisar sobre el registro de la Pensión Bienestar o renovar un documento.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      motivo: {
        type: Type.STRING,
        description: 'Motivo breve del recordatorio en español sencillo.',
      },
      diasDesdeHoy: {
        type: Type.INTEGER,
        description: 'Número de días a partir de hoy para el recordatorio (por ejemplo 7 o 14).',
      },
    },
    required: ['motivo', 'diasDesdeHoy'],
  },
};

const llamarBienestarDecl: FunctionDeclaration = {
  name: 'llamarBienestar',
  description:
    'Prepara una llamada telefónica gratuita a la Línea del Bienestar 800 639 42 64.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      motivo: {
        type: Type.STRING,
        description: 'Motivo de la llamada, por ejemplo pedir visita domiciliaria o preguntar fechas.',
      },
    },
    required: ['motivo'],
  },
};

const compartirGuiaDecl: FunctionDeclaration = {
  name: 'compartirGuia',
  description:
    'Comparte el resumen de las 4 cartas y pasos de la guía con un familiar por WhatsApp o menú de compartir.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      texto: {
        type: Type.STRING,
        description: 'Texto breve y claro con el estado de las 4 cartas para enviar a la familia.',
      },
    },
    required: ['texto'],
  },
};

const abrirEscanerDecl: FunctionDeclaration = {
  name: 'abrirEscaner',
  description:
    'Abre la cámara para revisar una de las 4 cartas de documentos: ine, curp, acta o recibo.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      carta: {
        type: Type.STRING,
        enum: ['ine', 'curp', 'acta', 'recibo'],
        description: 'Cuál de las 4 cartas desea revisar la persona.',
      },
    },
    required: ['carta'],
  },
};

const app = express();
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// 1. Pregunta "¿Me toca?" (cálculo determinístico + redacción Gemini)
app.post('/api/me-toca', async (req, res) => {
  const edadNum = Number(req.body?.edad);
  const sexo = req.body?.sexo === 'hombre' ? 'hombre' : 'mujer';
  const pregunta = String(req.body?.pregunta || '¿Me toca la pensión?').trim().slice(0, 400);

  const edad = Number.isFinite(edadNum) ? Math.max(18, Math.min(115, Math.round(edadNum))) : 64;
  const calculo = calcularElegibilidadServer(edad, sexo);

  const ai = getAiClient();
  if (!ai) {
    res.json({
      ...calculo,
      pregunta,
      es_sobre_pension: true,
      mensaje: calculo.resumenCorto,
      fueraDeLinea: true,
    });
    return;
  }

  try {
    const prompt = [
      `Edad de la persona: ${edad} años. Sexo: ${sexo}.`,
      `CÁLCULO OFICIAL YA REALIZADO EN CÓDIGO (NO LO CAMBIES):`,
      `- Elegible ahora: ${calculo.elegible ? 'Sí' : 'No'}`,
      calculo.programaNombre
        ? `- Programa: ${calculo.programaNombre} ($${calculo.montoBimestral} cada dos meses)`
        : `- Motivo: ${calculo.resumenCorto}`,
      `Pregunta de la usuaria o usuario: "${pregunta}"`,
      `Instrucciones:`,
      `1. Si la pregunta NO trata sobre la Pensión del Bienestar, requisitos, edad, pagos, fechas o documentos, responde es_sobre_pension=false y pon exactamente en mensaje: "${requisitos.fuera_de_contexto}"`,
      `2. Si SÍ trata de la pensión o está preguntando si le toca, responde es_sobre_pension=true y redacta una respuesta amable de máximo 3 frases cortas (<15 palabras por frase), de usted, mencionando el programa y monto calculados (si le toca) o el motivo (si no le toca), el estado actual del registro si pregunta cuándo ir, y termina indicando la fecha de la información (26 de noviembre de 2026).`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            es_sobre_pension: { type: Type.BOOLEAN },
            mensaje: { type: Type.STRING },
          },
          required: ['es_sobre_pension', 'mensaje'],
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    const esSobrePension = typeof parsed.es_sobre_pension === 'boolean' ? parsed.es_sobre_pension : true;
    const mensaje =
      typeof parsed.mensaje === 'string' && parsed.mensaje.trim().length > 0
        ? parsed.mensaje.trim()
        : esSobrePension
          ? calculo.resumenCorto
          : requisitos.fuera_de_contexto;

    res.json({
      ...calculo,
      pregunta,
      es_sobre_pension: esSobrePension,
      mensaje: esSobrePension ? mensaje : requisitos.fuera_de_contexto,
      fueraDeLinea: false,
    });
  } catch (err) {
    console.error('Error en /api/me-toca:', err);
    res.json({
      ...calculo,
      pregunta,
      es_sobre_pension: true,
      mensaje: calculo.resumenCorto,
      fueraDeLinea: true,
    });
  }
});

// 2. Revisar documento de Lotería con visión multimodal (sin guardar foto)
app.post('/api/revisar-carta', async (req, res) => {
  const cardId = String(req.body?.cardId || '');
  const rawImageBase64 = String(req.body?.imageBase64 || '');
  const imageBase64 = rawImageBase64.replace(/^data:[^;]+;base64,/, '').trim();
  const mimeType = 'image/jpeg';

  const allowedIds: Record<string, string> = {
    ine: '1 La INE (Identificación oficial vigente: INE, Pasaporte o INAPAM)',
    curp: '2 La CURP (Impresión reciente de la CURP)',
    acta: '3 El Acta (Acta de nacimiento)',
    recibo: '4 El Recibo (Comprobante de domicilio no mayor a 6 meses)',
  };

  if (!allowedIds[cardId] || !imageBase64) {
    res.status(400).json({
      error: 'Falta la carta o la fotografía para revisar.',
      detail: `cardId=${cardId || 'vacío'}, bytes=${imageBase64.length}`,
    });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    console.error('Error en /api/revisar-carta: GEMINI_API_KEY no configurada');
    res.status(503).json({
      error: 'No pudimos conectarnos con el servicio de revisión. Intente de nuevo.',
      detail: 'GEMINI_API_KEY no disponible en el servidor.',
    });
    return;
  }

  const startedAt = Date.now();

  try {
    const promptText =
      `Documento esperado: ${cardId}. Año: 2026. ` +
      `Revisa si corresponde, si se lee y si está vigente. ` +
      `INE: VIGENCIA < 2026 = vencida. Borrosa = ilegible. Otro papel = no_corresponde. Recibo > 6 meses = antiguo. ` +
      `Sin datos personales. Frases muy cortas de usted.`;

    const visionSchema = {
      type: Type.OBJECT,
      properties: {
        tipo_detectado: {
          type: Type.STRING,
          enum: ['ine', 'pasaporte', 'inapam', 'curp', 'acta', 'comprobante', 'otro'],
        },
        es_el_esperado: { type: Type.BOOLEAN },
        legible: { type: Type.BOOLEAN },
        vigente: { type: Type.BOOLEAN, nullable: true },
        anio_vigencia: { type: Type.INTEGER, nullable: true },
        problema: {
          type: Type.STRING,
          enum: ['vencida', 'ilegible', 'no_corresponde', 'antiguo', 'ninguno'],
        },
        mensaje: { type: Type.STRING },
        siguiente_paso: { type: Type.STRING },
      },
      required: [
        'tipo_detectado',
        'es_el_esperado',
        'legible',
        'vigente',
        'anio_vigencia',
        'problema',
        'mensaje',
        'siguiente_paso',
      ],
    };

    const contentsPayload = {
      parts: [
        {
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        },
        { text: promptText },
      ],
    };

    let usedModel = FAST_VISION_MODEL;
    let response;
    try {
      response = await ai.models.generateContent({
        model: FAST_VISION_MODEL,
        contents: contentsPayload,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: visionSchema,
        },
      });
    } catch (fastErr) {
      console.warn(
        `[/api/revisar-carta] Falló ${FAST_VISION_MODEL}, usando ${MODEL_NAME}:`,
        fastErr instanceof Error ? fastErr.message : fastErr
      );
      usedModel = MODEL_NAME;
      response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: contentsPayload,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: visionSchema,
        },
      });
    }

    const elapsedMs = Date.now() - startedAt;
    console.log(`[/api/revisar-carta] modelo=${usedModel} tiempo=${elapsedMs}ms`);
    res.setHeader('X-Gemini-Duration-Ms', String(elapsedMs));

    const rawText = (response.text || '{}').trim();
    const result = JSON.parse(rawText);
    res.json({
      ...result,
      _elapsedMs: elapsedMs,
      _modelo: usedModel,
    });
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(`Error en /api/revisar-carta (${elapsedMs}ms):`, err);
    res.status(502).json({
      error: 'No pudimos conectarnos para revisar su foto. Revise su conexión e intente de nuevo.',
      detail: errMsg,
      _elapsedMs: elapsedMs,
    });
  }
});

// 3. Asistente que actúa (Gemini Function Calling -> propuesta con confirmación Sí/No)
app.post('/api/asistente-accion', async (req, res) => {
  const intencion = String(req.body?.intencion || '').trim().slice(0, 400);
  const resumenCartas = String(req.body?.resumenCartas || '').trim().slice(0, 1000);

  if (!intencion) {
    res.status(400).json({ error: 'Falta la solicitud para el asistente.' });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({ error: 'No pudimos conectarnos con el asistente.' });
    return;
  }

  try {
    const prompt = [
      `Solicitud de la persona: "${intencion}".`,
      resumenCartas ? `Estado actual de sus cartas:\n${resumenCartas}` : '',
      `Elige la función más adecuada entre crearRecordatorio, llamarBienestar o compartirGuia y propón los argumentos exactos. Habla siempre de usted y sin datos personales.`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        tools: [
          {
            functionDeclarations: [crearRecordatorioDecl, llamarBienestarDecl, compartirGuiaDecl],
          },
        ],
      },
    });

    const fnCall = response.functionCalls?.[0];
    if (!fnCall || !fnCall.name) {
      res.json({
        action: null,
        mensaje:
          (response.text || '').trim() ||
          '¿Quiere que le ponga un recordatorio o llamar a la Línea del Bienestar?',
      });
      return;
    }

    const args = (fnCall.args || {}) as Record<string, unknown>;
    let preguntaConfirmacion = '¿Desea que haga esto ahora?';
    if (fnCall.name === 'crearRecordatorio') {
      const dias = Number(args.diasDesdeHoy || 7);
      const motivo = String(args.motivo || 'revisar las fechas del registro');
      preguntaConfirmacion = `¿Quiere que guarde un recordatorio en su calendario en ${dias} días para "${motivo}"?`;
    } else if (fnCall.name === 'llamarBienestar') {
      preguntaConfirmacion =
        '¿Quiere abrir la llamada gratis a la Línea del Bienestar (800 639 42 64)?';
    } else if (fnCall.name === 'compartirGuia') {
      preguntaConfirmacion =
        '¿Quiere mandar sus 4 cartas y estos pasos a su familia ahora?';
    }

    res.json({
      action: {
        name: fnCall.name,
        args,
        preguntaConfirmacion,
      },
    });
  } catch (err) {
    console.error('Error en /api/asistente-accion:', err);
    res.status(502).json({
      error: 'No pudimos conectarnos con el asistente. Intente de nuevo.',
    });
  }
});

// 4. Ensayar mi visita (Servidora de la nación amable)
app.post('/api/ensayo', async (req, res) => {
  const mode = req.body?.mode === 'final' ? 'final' : 'turno';
  const stepIndex = Number(req.body?.stepIndex ?? 0);
  const preguntaActual = String(req.body?.preguntaActual || '');
  const respuestaUsuario = String(req.body?.respuestaUsuario || '').slice(0, 400);
  const programaNombre = String(req.body?.programaNombre || 'la Pensión del Bienestar');
  const historial = Array.isArray(req.body?.historial) ? req.body.historial : [];
  const cartasResumen = Array.isArray(req.body?.cartasResumen) ? req.body.cartasResumen : [];

  const ai = getAiClient();

  if (mode === 'final') {
    const cartasListas = cartasResumen.filter(
      (c: { sello?: string }) => c.sello === 'LISTO' || c.sello === 'ENVIADA'
    ).length;
    const cartasFaltantes = cartasResumen
      .filter((c: { sello?: string }) => c.sello !== 'LISTO' && c.sello !== 'ENVIADA')
      .map((c: { tituloCarta?: string; sello?: string }) => `${c.tituloCarta} (${c.sello})`)
      .join(', ');

    const fallbackFinal = {
      lo_que_hizo_bien:
        'Contestó con claridad las 7 preguntas de la ventanilla y ya sabe qué decir al llegar.',
      lo_que_falto:
        cartasListas === 4
          ? 'Sus 4 cartas ya están listas. Recuerde llevar original y copia.'
          : `Le falta dejar listas estas cartas: ${cartasFaltantes}.`,
      mensaje_final:
        '¡Muy bien hecho! Con práctica va a llegar tranquila y segura al módulo del Bienestar.',
      fueraDeLinea: true,
    };

    if (!ai) {
      res.json(fallbackFinal);
      return;
    }

    try {
      const prompt = [
        `La persona terminó el ensayo de 7 preguntas para ${programaNombre}.`,
        `Respuestas dadas en el ensayo: ${JSON.stringify(historial)}`,
        `Estado actual de sus 4 cartas: ${JSON.stringify(cartasResumen)}`,
        `Da una retroalimentación muy breve, amable, de usted y en español de México sencillo:`,
        `- lo_que_hizo_bien (1 o 2 frases cortas)`,
        `- lo_que_falto (menciona qué cartas le faltan o están vencidas/por revisar según sus 4 cartas, o felicítela si tiene las 4)`,
        `- mensaje_final (1 frase cálida de ánimo, sin pedir datos personales)`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              lo_que_hizo_bien: { type: Type.STRING },
              lo_que_falto: { type: Type.STRING },
              mensaje_final: { type: Type.STRING },
            },
            required: ['lo_que_hizo_bien', 'lo_que_falto', 'mensaje_final'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json({
        lo_que_hizo_bien: parsed.lo_que_hizo_bien || fallbackFinal.lo_que_hizo_bien,
        lo_que_falto: parsed.lo_que_falto || fallbackFinal.lo_que_falto,
        mensaje_final: parsed.mensaje_final || fallbackFinal.mensaje_final,
        fueraDeLinea: false,
      });
    } catch (err) {
      console.error('Error en /api/ensayo final:', err);
      res.json(fallbackFinal);
    }
    return;
  }

  // Modo turno (evaluar brevemente respuesta N y dar transición cálida)
  const fallbackTurn = {
    comentario: 'Muy bien, gracias por responder. Pasemos a la siguiente pregunta.',
    fueraDeLinea: true,
  };

  if (!ai) {
    res.json(fallbackTurn);
    return;
  }

  try {
    const prompt = [
      `Eres una Servidora de la Nación amable atendiendo en la Ventanilla del Bienestar.`,
      `Pregunta ${stepIndex + 1} de 7 que hiciste: "${preguntaActual}"`,
      `Respuesta de la persona: "${respuestaUsuario}"`,
      `Responde con 1 o 2 frases muy cortas (<15 palabras) confirmando con amabilidad o dando un consejo rápido (por ejemplo recordar original y copia). NO hagas todavía la siguiente pregunta porque la pantalla la mostrará enseguida. Nunca pidas nombre, CURP, dirección ni número de INE.`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    res.json({
      comentario: (response.text || '').trim() || fallbackTurn.comentario,
      fueraDeLinea: false,
    });
  } catch (err) {
    console.error('Error en /api/ensayo turno:', err);
    res.json(fallbackTurn);
  }
});

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (!err) {
      next();
      return;
    }
    const errObj = err as { status?: number; type?: string; message?: string };
    console.error('Error en middleware Express:', err);
    const status = typeof errObj.status === 'number' ? errObj.status : 500;
    res.status(status).json({
      error:
        errObj.type === 'entity.too.large'
          ? 'La fotografía es demasiado pesada para enviarse.'
          : errObj.message || 'Ocurrió un error en el servidor.',
      detail: errObj.message || String(err),
    });
  }
);

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const server = http.createServer(app);

  // Puente WebSocket seguro para Gemini Live API (API key permanece solo en servidor)
  const wss = new WebSocketServer({ server, path: '/live' });

  wss.on('connection', async (clientWs, req) => {
    const urlObj = new URL(req.url || '/live', `http://${req.headers.host || 'localhost'}`);
    const edadParam = Number(urlObj.searchParams.get('edad') || 64);
    const edad = Number.isFinite(edadParam) ? Math.max(18, Math.min(115, Math.round(edadParam))) : 64;
    const sexo = urlObj.searchParams.get('sexo') === 'hombre' ? 'hombre' : 'mujer';
    const calculo = calcularElegibilidadServer(edad, sexo);

    const ai = getAiClient('v1beta');
    if (!ai) {
      clientWs.send(
        JSON.stringify({
          type: 'error',
          message: 'No pudimos conectarnos con Gemini Live en este momento.',
        })
      );
      clientWs.close();
      return;
    }

    const liveSystemInstruction =
      SYSTEM_INSTRUCTION +
      `\nPERFIL ACTUAL DE LA PERSONA: Edad ${edad} años, sexo ${sexo}. ` +
      `CÁLCULO OFICIAL YA HECHO EN CÓDIGO: ${
        calculo.elegible
          ? `SÍ le toca ${calculo.programaNombre} ($${calculo.montoBimestral} pesos cada dos meses).`
          : calculo.resumenCorto
      } ` +
      `En esta llamada de voz, habla en español de México cálido, claro, pausado y de usted. ` +
      `Cuando te pidan poner un recordatorio, llamar a Bienestar, mandar sus cartas a su familia o revisar una carta con cámara, usa la herramienta correspondiente.`;

    let liveSession: Awaited<ReturnType<typeof ai.live.connect>> | null = null;
    let isClosed = false;

    try {
      liveSession = await ai.live.connect({
        model: LIVE_MODEL_NAME,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Zephyr' },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: liveSystemInstruction,
          tools: [
            {
              functionDeclarations: [
                crearRecordatorioDecl,
                llamarBienestarDecl,
                compartirGuiaDecl,
                abrirEscanerDecl,
              ],
            },
          ],
        },
        callbacks: {
          onopen: () => {
            if (!isClosed && clientWs.readyState === 1) {
              clientWs.send(JSON.stringify({ type: 'ready' }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (isClosed || clientWs.readyState !== 1) return;

            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: 'inputTranscript',
                  text: content.inputTranscription.text,
                })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: 'outputTranscript',
                  text: content.outputTranscription.text,
                })
              );
            }

            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({
                    type: 'audio',
                    data: part.inlineData.data,
                  })
                );
              }
            }

            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ type: 'interrupted' }));
            }

            if (content?.turnComplete) {
              clientWs.send(JSON.stringify({ type: 'turnComplete' }));
            }

            if (message.toolCall?.functionCalls?.length) {
              clientWs.send(
                JSON.stringify({
                  type: 'toolCall',
                  calls: message.toolCall.functionCalls,
                })
              );
            }
          },
          onerror: (err) => {
            console.error('Error en sesión Gemini Live:', err);
            if (!isClosed && clientWs.readyState === 1) {
              clientWs.send(
                JSON.stringify({
                  type: 'error',
                  message: 'Se cortó la plática en vivo. Puede usar el micrófono normal.',
                })
              );
            }
          },
          onclose: (closeEv) => {
            console.log('Sesión Gemini Live cerrada:', closeEv?.code, closeEv?.reason);
            if (!isClosed && clientWs.readyState === 1) {
              clientWs.close();
            }
          },
        },
      });
    } catch (err) {
      console.error('No se pudo abrir Gemini Live:', err);
      if (clientWs.readyState === 1) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            message: 'No pudimos iniciar la plática en vivo. Intente con el micrófono normal.',
          })
        );
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      if (isClosed || !liveSession) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          data?: string;
          text?: string;
          id?: string;
          name?: string;
          response?: Record<string, unknown>;
        };

        if (msg.type === 'audio' && msg.data) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.type === 'text' && msg.text) {
          liveSession.sendRealtimeInput({
            text: msg.text,
          });
        } else if (msg.type === 'toolResponse' && msg.id && msg.name) {
          liveSession.sendToolResponse({
            functionResponses: [
              {
                id: msg.id,
                name: msg.name,
                response: msg.response || { ok: true },
              },
            ],
          });
        }
      } catch (err) {
        console.error('Error procesando mensaje cliente /live:', err);
      }
    });

    clientWs.on('close', () => {
      isClosed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // Ignore close errors
        }
        liveSession = null;
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(port, '0.0.0.0', () => {
    console.log(`PasoClaro server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
