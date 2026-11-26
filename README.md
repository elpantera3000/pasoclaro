# PasoClaro: Guía de la Pensión Bienestar

> **Pruébala ahora en tu celular:** https://pasoclaro.ai.studio
> Hackatón Nacional UVM 2026 · Reto 1 Puentes de oportunidad (ODS 10 y 11) · Equipo Ingenieros en Boxfight

## Qué hay en este repositorio

| Carpeta | Qué es |
|---|---|
| `/` (raíz: `src/`, `public/`, `server.ts`) | App web móvil instalable (PWA) que se usa en la demo, publicada en https://pasoclaro.ai.studio. React + Vite + Express + Gemini API (Gemini 4 Hydrogen, Vision, function calling y Live API). La API key vive solo en el servidor. |
| `PasoClaro/` | Versión **Android nativa**: Kotlin + Jetpack Compose + Material 3 + CameraX + Firebase AI Logic. Mismas pantallas (lotería de papeles), mismo JSON oficial y mismos contratos JSON con Gemini. Compila con `COMPILAR_E_INSTALAR.bat`. |
| `PasoClaro/apk/PasoClaro-debug.apk` | APK de depuración de la versión Android (modo demo con datos de prueba si no hay `google-services.json`). |


> **"Su pensión, carta por carta"**

Aplicación web móvil accesible para orientar paso a paso a personas mayores en México sobre la **Pensión para el Bienestar**, usando la metáfora cultural de la **lotería mexicana** ("1 La INE, 2 La CURP, 3 El Acta, 4 El Recibo").

---

## El problema: el caso de doña Mari (64 años)

Doña Mari tiene 64 años y quiere saber si ya le corresponde recibir un apoyo del Bienestar. Al buscar en internet encuentra páginas saturadas de texto pequeño, tecnicismos legales, enlaces rotos y noticias falsas. Además:

- No sabe si por su edad y sexo le toca **Mujeres Bienestar** ($3,100 bimestrales) o **Pensión Adultos Mayores** ($6,400 bimestrales).
- Teme entregar sus papeles en el módulo y ser rechazada por llevar su **INE vencida**, un **recibo de luz antiguo** o una foto borrosa.
- Siente desconfianza al usar aplicaciones que piden nombre completo, CURP o número de credencial.

---

## La solución

**PasoClaro** convierte un trámite complejo en **4 cartas de lotería** fáciles de entender y revisar:

1. **1 · La INE** (Identificación oficial vigente)
2. **2 · La CURP** (Impresión reciente)
3. **3 · El Acta** (Acta de nacimiento)
4. **4 · El Recibo** (Comprobante de domicilio menor a 6 meses)

Cada carta recibe un sello visual inclinado de alto contraste (**LISTO**, **VENCIDA**, **FALTA**, **BORROSA**, **REVISAR**, **ENVIADA**) con instrucciones concretas en español de México y trato de **"usted"**.

---

## Cómo se usa Google Gemini

1. **Reglas determinísticas en código + Gemini para explicar**
   El programa y el monto oficial ($6,400 o $3,100 cada dos meses) se calculan **100 % en código** para garantizar cero alucinaciones. Gemini redacta una respuesta breve y empática (máximo 3 frases cortas) apegada únicamente al contexto oficial.

2. **Gemini Vision rápido (`< 5 s`) con salida JSON estructurada**
   Al fotografiar un documento desde el celular (incluyendo iPhone Safari), la imagen se comprime localmente en `<canvas>` (768 px, JPEG 0.7) y se envía a Gemini Flash-Lite con pensamiento desactivado (`ThinkingLevel.MINIMAL`) y `responseSchema` estricto para validar tipo de documento, legibilidad y año de vigencia en menos de 5 segundos. La foto nunca se guarda.

3. **Plática en vivo con Gemini Live API + Function Calling**
   Desde **Inicio**, el botón **"Platicar en vivo"** abre una conversación por voz bidireccional en tiempo real usando `gemini-3.8-live` a través de un puente WebSocket seguro en el servidor (`/live`), sin exponer jamás la API key en el navegador. Muestra transcripción en texto grande de lo que dice la persona y lo que responde PasoClaro, y permite ejecutar 4 acciones con confirmación en pantalla (**Sí / No**): `crearRecordatorio` (`.ics`), `llamarBienestar` (`800 639 42 64`), `compartirGuia` y `abrirEscaner`.

4. **Asistente que actúa y ensayo de ventanilla con voz**
   En **Mis cartas**, Gemini propone recordatorios y envíos a la familia con confirmación **Sí / No**; y en **Ensayo**, simula ser una Servidora de la Nación que realiza en voz alta las **7 preguntas oficiales de ventanilla** y entrega retroalimentación cruzada con el estado real de sus 4 cartas.

---

## Flujo de la demo

1. **Bienvenida**: Selector grande de edad (`64` por defecto) y sexo (`Soy mujer` / `Soy hombre`) + aviso de privacidad.
2. **Inicio (`¿Me toca?`)**: Pregunta por voz/texto o toca **"Platicar en vivo"** para hablar de corrido en tiempo real con Gemini Live API (con círculo amarillo pulsante, transcripción grande y acciones por voz); muestra animación *"Barajeando…"*, la tarjeta azul con el programa y monto calculado en código, y lectura automática en voz alta.
3. **Escáner (`¿Esta carta sirve?`)**: Toma foto de una carta (ej. INE), muestra los 3 pasos de análisis en tiempo real y estampa el sello correspondiente.
4. **Mis cartas**: Tablero 2×2 de las 4 cartas, frase exacta para decir en ventanilla, propuesta de recordatorio (`.ics`), envío a la familia (estampando **ENVIADA**) y los 5 pasos oficiales.
5. **Ensayo**: Simulación guiada de 7 preguntas en la *Ventanilla del Bienestar* con micrófono/texto y resumen final.

---

## Cómo instalar PasoClaro como app en el celular

PasoClaro es una **Aplicación Web Progresiva (PWA)** instalable con ícono propio de la carta **1 La INE**, apertura a pantalla completa (`display: standalone`) y Service Worker para cargar rápido el cascarón de la app sin guardar datos sensibles ni respuestas de la API:

- **En iPhone (Safari)**:
  1. Abra la URL de PasoClaro en **Safari**.
  2. Toque el botón **Compartir** (cuadro con flecha hacia arriba en la barra inferior).
  3. Elija **"Agregar a inicio"** y confirme con **"Agregar"**.
- **En Android (Chrome)**:
  1. Abra la URL de PasoClaro en **Chrome** (o toque **"Instalar app PasoClaro"** dentro de *¿Cómo funciona?*).
  2. Confirme **"Instalar"** para agregar el ícono a su pantalla principal.

---

## Stack tecnológico

- **Web App (esta demo)**: React 19 + TypeScript + Vite + Tailwind CSS + Express + WebSockets (`ws`) + `@google/genai` (`Gemini Flash`, `Gemini Flash-Lite` y `Gemini Live API` vía Google AI Studio) + PWA (`manifest.webmanifest` + Service Worker).
- **Versión Android nativa (en desarrollo)**: Kotlin + Jetpack Compose + Firebase AI Logic.

---

## Accesibilidad y diseño

- **Tipografía escalable**: Botones `A` / `A+` / `A++` siempre visibles en el encabezado (`Alfa Slab One` para títulos y montos + `Atkinson Hyperlegible` para lectura fácil, base mínima de 17 px).
- **Voz en español de México (`es-MX`)**: Dictado con Web Speech API y lectura automática con `speechSynthesis` a velocidad pausada (`rate: 0.9`).
- **Contraste WCAG AA**: Paleta inspirada en papel e imprenta de lotería (`#FBF4E4`, `#1A1A1A`, `#1D4E9E`, `#C8102E`, `#F5C518`, `#1E7A3C`) sin degradados ni transparencias.
- **Ergonomía táctil**: Áreas tocables de al menos `56 px` de altura, foco visible azul de `4 px` y `aria-live="polite"` en resultados.

---

## Privacidad

- **Cero datos personales**: No se pide ni se almacena nombre, CURP, domicilio ni número de INE.
- **Fotos efímeras**: Las fotografías se redimensionan en el navegador, se envían solo en memoria para su revisión y se descartan inmediatamente.
- **Configuración segura**: Las llamadas a Gemini se ejecutan exclusivamente desde el servidor (`/api/*`) usando variables de entorno administradas fuera del código fuente.

---

## Fuentes oficiales de los requisitos

Información de orientación vigente al **26 de noviembre de 2026**:

- **Secretaría de Bienestar / Módulos del Bienestar**: `gob.mx/bienestar`
- **Impresión gratuita de CURP**: `gob.mx/curp`
- **Línea del Bienestar**: `800 639 42 64` (gratuita, lunes a viernes de 8:00 a 21:00)
- **Banco del Bienestar**: `800 900 2000`

---

## Equipo y evento

- **Equipo**: **Ingenieros en Boxfight**
  - Emilio Reyes Velázquez
  - Gael Espinoza Mondragón
  - Ian Luna Suárez
- **Evento**: Hackatón Nacional UVM 2026 · **Reto 1: Puentes de oportunidad (ODS 10 — Reducción de las desigualdades)**
