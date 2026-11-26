package com.boxfight.pasoclaro.data

import android.graphics.Bitmap
import com.boxfight.pasoclaro.model.DocumentReview
import com.boxfight.pasoclaro.model.EligibilityResult
import com.boxfight.pasoclaro.model.Guide
import com.boxfight.pasoclaro.model.Sex

interface PasoClaroRepository {
    suspend fun askEligibility(question: String, age: Int, sex: Sex): Result<EligibilityResult>
    suspend fun reviewDocument(image: Bitmap, expectedId: String): Result<DocumentReview>
    suspend fun buildGuide(age: Int, sex: Sex, reviews: Map<String, DocumentReview>): Result<Guide>
}
