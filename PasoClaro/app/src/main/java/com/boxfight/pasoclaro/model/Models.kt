package com.boxfight.pasoclaro.model

import kotlinx.serialization.Serializable

enum class Sex { MUJER, HOMBRE }

@Serializable
data class EligibilityResult(
    val programId: String? = null,
    val programName: String? = null,
    val amountMxn: Int? = null,
    val message: String = "",
    val infoDate: String = "2026-11-26",
)

@Serializable
data class DocumentReview(
    val tipo_detectado: String = "otro",
    val es_el_esperado: Boolean = false,
    val legible: Boolean = false,
    val vigente: Boolean? = null,
    val anio_vigencia: Int? = null,
    val problema: String = "ninguno", // vencida | ilegible | no_corresponde | antiguo | ninguno
    val mensaje: String = "",
    val siguiente_paso: String = "",
)

@Serializable
data class GuideDocument(
    val id: String,
    val nombre: String = "",
    val estado: String = "revisar", // falta | listo | revisar
    val llevar: String = "",
    val nota: String? = null,
)

@Serializable
data class GuideStep(val orden: Int = 0, val titulo: String = "", val detalle: String = "")

@Serializable
data class Guide(
    val programa: String = "",
    val titulo: String = "",
    val documentos: List<GuideDocument> = emptyList(),
    val pasos: List<GuideStep> = emptyList(),
    val frase_ventanilla: String = "",
    val registro: String = "",
    val fecha_informacion: String = "2026-11-26",
)

/** Las 4 cartas de la loteria de papeles. */
enum class DocCard(val id: String, val number: Int, val cardName: String, val shortName: String) {
    INE("identificacion", 1, "La INE", "INE"),
    CURP("curp", 2, "La CURP", "CURP"),
    ACTA("acta_nacimiento", 3, "El Acta", "Acta"),
    RECIBO("comprobante_domicilio", 4, "El Recibo", "Recibo");

    companion object {
        fun byId(id: String) = entries.firstOrNull { it.id == id }
    }
}

enum class CardStatus { NONE, LISTO, VENCIDA, FALTA, REVISAR, BORROSA }

fun DocumentReview.toStatus(): CardStatus = when {
    problema == "ilegible" || !legible -> CardStatus.BORROSA
    problema == "vencida" || vigente == false -> CardStatus.VENCIDA
    problema == "no_corresponde" || !es_el_esperado -> CardStatus.FALTA
    problema == "antiguo" -> CardStatus.REVISAR
    else -> CardStatus.LISTO
}

fun GuideDocument.toStatus(): CardStatus = when (estado) {
    "listo" -> CardStatus.LISTO
    "falta" -> CardStatus.FALTA
    else -> CardStatus.REVISAR
}
