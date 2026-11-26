package com.boxfight.pasoclaro.data

import android.graphics.Bitmap
import android.util.Log
import com.boxfight.pasoclaro.BuildConfig
import com.boxfight.pasoclaro.model.DocumentReview
import com.boxfight.pasoclaro.model.EligibilityResult
import com.boxfight.pasoclaro.model.Guide
import com.boxfight.pasoclaro.model.Sex
import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json

/**
 * Gemini via Firebase AI Logic. La API key viene de google-services.json (nunca en codigo).
 * Montos y programa se calculan en RequirementsRepository; Gemini redacta, revisa y arma la guia.
 */
class GeminiRepository(private val requirements: RequirementsRepository) : PasoClaroRepository {

    private val json = Json { ignoreUnknownKeys = true; isLenient = true; coerceInputValues = true }

    private val systemInstruction by lazy {
        """
        Eres PasoClaro, guía de la Pensión para el Bienestar para personas mayores en México.
        Habla de usted, en español de México sencillo, frases de menos de 15 palabras, máximo 3 frases.
        Usa SOLO la información del CONTEXTO OFICIAL. Si algo no está ahí, dilo y recomienda
        llamar gratis a la Línea del Bienestar 800 639 42 64.
        Nunca pidas nombre, CURP, dirección ni número de INE.
        Termina indicando la fecha de la información cuando des requisitos o montos.
        Responde SIEMPRE solo con JSON válido, sin texto extra ni bloques de código.
        CONTEXTO OFICIAL:
        ${requirements.rawJson}
        """.trimIndent()
    }

    private val model by lazy {
        Firebase.ai(backend = GenerativeBackend.googleAI()).generativeModel(
            modelName = BuildConfig.GEMINI_MODEL,
            generationConfig = generationConfig {
                responseMimeType = "application/json"
                temperature = 0.2f
            },
            systemInstruction = content { text(systemInstruction) },
        )
    }

    private suspend fun <T> call(label: String, block: suspend () -> T): Result<T> = withContext(Dispatchers.IO) {
        val start = System.currentTimeMillis()
        var last: Throwable? = null
        for (attempt in 1..2) {
            try {
                val value = withTimeout(12_000) { block() }
                Log.d(TAG, "$label OK en ${System.currentTimeMillis() - start} ms (intento $attempt)")
                return@withContext Result.success(value)
            } catch (t: Throwable) {
                last = t
                Log.w(TAG, "$label falló (intento $attempt): ${t.javaClass.simpleName} ${t.message}")
            }
        }
        Result.failure(last ?: IllegalStateException("Sin respuesta"))
    }

    private fun clean(text: String?): String =
        (text ?: "").trim().removePrefix("```json").removePrefix("```").removeSuffix("```").trim()

    override suspend fun askEligibility(question: String, age: Int, sex: Sex): Result<EligibilityResult> {
        val base = requirements.eligibility(age, sex)
        val result = call("askEligibility") {
            val prompt = """
                PERFIL: ${sex.name.lowercase()}, $age años.
                PROGRAMA CALCULADO POR LA APP (no lo cambies): ${base.programId ?: "ninguno"}.
                FRASE OFICIAL: ${base.message}
                PREGUNTA DE LA PERSONA: "$question"
                Si la pregunta no trata de la pensión, usa exactamente el texto de "fuera_de_contexto".
                Responde con este JSON:
                {"message": "respuesta de máximo 3 frases cortas, de usted"}
            """.trimIndent()
            val r = json.decodeFromString<EligibilityResult>(clean(model.generateContent(prompt).text))
            require(r.message.isNotBlank())
            r.message
        }
        // Programa y monto SIEMPRE de la app; si Gemini falla, se usa la frase oficial.
        return Result.success(base.copy(message = result.getOrNull() ?: base.message))
    }

    override suspend fun reviewDocument(image: Bitmap, expectedId: String): Result<DocumentReview> = call("reviewDocument") {
        val prompt = """
            Documento esperado: $expectedId. Año actual: 2026.
            Revisa si es el documento esperado, si se lee y si está vigente.
            En la INE busca el texto VIGENCIA: si ese año es menor a 2026, problema = "vencida".
            Si la foto está borrosa o no se lee, problema = "ilegible".
            Si es otro tipo de papel, problema = "no_corresponde".
            No transcribas nombre, CURP, domicilio ni ningún dato personal.
            Responde solo este JSON:
            {"tipo_detectado":"ine|pasaporte|inapam|curp|acta|comprobante|otro",
             "es_el_esperado":true,"legible":true,"vigente":true,"anio_vigencia":2030,
             "problema":"vencida|ilegible|no_corresponde|antiguo|ninguno",
             "mensaje":"qué pasa, en 1 o 2 frases cortas de usted",
             "siguiente_paso":"qué hacer, en 1 frase corta"}
        """.trimIndent()
        val response = model.generateContent(content {
            image(image)
            text(prompt)
        })
        json.decodeFromString<DocumentReview>(clean(response.text))
    }

    override suspend fun buildGuide(age: Int, sex: Sex, reviews: Map<String, DocumentReview>): Result<Guide> {
        val fallback = requirements.localGuide(age, sex, reviews)
        val result = call("buildGuide") {
            val summary = reviews.entries.joinToString("; ") { (id, r) -> "$id: ${r.problema}, vigente=${r.vigente}" }
                .ifBlank { "ninguno revisado" }
            val prompt = """
                PERFIL: ${sex.name.lowercase()}, $age años, programa ${fallback.programa}.
                REVISIONES DE DOCUMENTOS: $summary. Los no mencionados están sin revisar.
                Arma su guía. Usa guia_pasos_base, el campo "llevar" de cada documento y registro.frase_estado.
                Documentos: identificacion, curp, acta_nacimiento, comprobante_domicilio (en ese orden).
                estado: "listo" si se revisó y sirve, "falta" si tiene problema, "revisar" si no se revisó.
                Responde solo este JSON:
                {"programa":"${fallback.programa}","titulo":"...",
                 "documentos":[{"id":"identificacion","nombre":"...","estado":"falta|listo|revisar","llevar":"...","nota":"..."}],
                 "pasos":[{"orden":1,"titulo":"...","detalle":"..."}],
                 "frase_ventanilla":"frase corta para decir en ventanilla",
                 "registro":"estado del registro","fecha_informacion":"${requirements.infoDate}"}
            """.trimIndent()
            val g = json.decodeFromString<Guide>(clean(model.generateContent(prompt).text))
            require(g.documentos.size >= 4 && g.pasos.isNotEmpty())
            g
        }
        return Result.success(result.getOrNull() ?: fallback)
    }

    companion object { private const val TAG = "PasoClaroGemini" }
}
