package com.boxfight.pasoclaro.data

import android.graphics.Bitmap
import com.boxfight.pasoclaro.model.DocumentReview
import com.boxfight.pasoclaro.model.EligibilityResult
import com.boxfight.pasoclaro.model.Guide
import com.boxfight.pasoclaro.model.Sex
import kotlinx.coroutines.delay

/** Datos falsos realistas para probar la UI sin internet (BuildConfig.USE_FAKE = true). */
class FakeRepository(private val requirements: RequirementsRepository) : PasoClaroRepository {

    override suspend fun askEligibility(question: String, age: Int, sex: Sex): Result<EligibilityResult> {
        delay(1200)
        return Result.success(requirements.eligibility(age, sex))
    }

    override suspend fun reviewDocument(image: Bitmap, expectedId: String): Result<DocumentReview> {
        delay(1500)
        val review = if (expectedId == "identificacion") DocumentReview(
            tipo_detectado = "ine", es_el_esperado = true, legible = true, vigente = false,
            anio_vigencia = 2025, problema = "vencida",
            mensaje = "Su credencial venció en 2025. Primero renuévela.",
            siguiente_paso = "Vaya al módulo del INE o lleve pasaporte o credencial INAPAM vigente.",
        ) else DocumentReview(
            tipo_detectado = "otro", es_el_esperado = true, legible = true, vigente = true,
            problema = "ninguno", mensaje = "Este papel sí le sirve.", siguiente_paso = "Guárdelo con sus cartas.",
        )
        return Result.success(review)
    }

    override suspend fun buildGuide(age: Int, sex: Sex, reviews: Map<String, DocumentReview>): Result<Guide> {
        delay(1200)
        return Result.success(requirements.localGuide(age, sex, reviews))
    }
}
