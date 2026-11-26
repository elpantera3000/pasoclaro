package com.boxfight.pasoclaro.data

import android.content.Context
import com.boxfight.pasoclaro.model.CardStatus
import com.boxfight.pasoclaro.model.DocCard
import com.boxfight.pasoclaro.model.DocumentReview
import com.boxfight.pasoclaro.model.EligibilityResult
import com.boxfight.pasoclaro.model.Guide
import com.boxfight.pasoclaro.model.GuideDocument
import com.boxfight.pasoclaro.model.GuideStep
import com.boxfight.pasoclaro.model.Sex
import com.boxfight.pasoclaro.model.toStatus
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/** Lee requisitos_bienestar.json (fuente oficial). Las reglas y montos se calculan aqui, no en Gemini. */
class RequirementsRepository(context: Context) {

    val rawJson: String by lazy {
        context.assets.open("requisitos_bienestar.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
    }
    private val root: JsonObject by lazy { Json.parseToJsonElement(rawJson).jsonObject }

    val infoDate: String get() = root["fecha_actualizacion"]?.jsonPrimitive?.content ?: "2026-11-26"
    val outOfContext: String get() = root["fuera_de_contexto"]!!.jsonPrimitive.content
    private val registry get() = root["registro"]!!.jsonObject
    val registryPhrase: String get() = registry["frase_estado"]!!.jsonPrimitive.content

    fun eligibility(age: Int, sex: Sex): EligibilityResult {
        val programs = root["programas"]!!.jsonArray.map { it.jsonObject }
        fun program(id: String) = programs.first { it["id"]!!.jsonPrimitive.content == id }
        val (id, phrase) = when {
            age >= 65 -> "adultos_mayores" to "Le toca la Pensión Adultos Mayores: 6,400 pesos cada dos meses."
            sex == Sex.MUJER && age in 60..64 -> "mujeres_bienestar" to "Le toca Mujeres Bienestar: 3,100 pesos cada dos meses."
            sex == Sex.HOMBRE && age in 60..64 -> null to "Todavía no le toca. Podrá registrarse al cumplir 65 años."
            else -> null to "Todavía no le toca esta pensión."
        }
        val p = id?.let { program(it) }
        return EligibilityResult(
            programId = id,
            programName = p?.get("nombre_corto")?.jsonPrimitive?.content,
            amountMxn = p?.get("monto_bimestral_mxn")?.jsonPrimitive?.int,
            message = "$phrase Información del $infoDate.",
            infoDate = infoDate,
        )
    }

    private fun docInfo(id: String): JsonObject? =
        root["documentos"]!!.jsonArray.map { it.jsonObject }.firstOrNull { it["id"]!!.jsonPrimitive.content == id }

    /** Guia armada sin IA: respaldo si Gemini no responde. */
    fun localGuide(age: Int, sex: Sex, reviews: Map<String, DocumentReview>): Guide {
        val elig = eligibility(age, sex)
        val docs = DocCard.entries.map { card ->
            val info = docInfo(card.id)
            val review = reviews[card.id]
            val estado = when (review?.toStatus()) {
                null -> "revisar"
                CardStatus.LISTO -> "listo"
                else -> "falta"
            }
            GuideDocument(
                id = card.id,
                nombre = info?.get("nombre")?.jsonPrimitive?.content ?: card.cardName,
                estado = estado,
                llevar = info?.get("llevar")?.jsonPrimitive?.content ?: "original y copia",
                nota = review?.siguiente_paso?.takeIf { estado == "falta" && it.isNotBlank() },
            )
        }
        val steps = root["guia_pasos_base"]!!.jsonArray.map {
            val o = it.jsonObject
            GuideStep(o["orden"]!!.jsonPrimitive.int, o["titulo"]!!.jsonPrimitive.content, o["detalle"]!!.jsonPrimitive.content)
        }
        return Guide(
            programa = elig.programId ?: "",
            titulo = "Su guía para ${elig.programName ?: "la pensión"}",
            documentos = docs,
            pasos = steps,
            frase_ventanilla = "Vengo a registrarme a ${elig.programName ?: "la pensión"}. Traigo mis papeles en original y copia.",
            registro = registryPhrase,
            fecha_informacion = infoDate,
        )
    }
}
