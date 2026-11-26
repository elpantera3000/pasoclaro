package com.boxfight.pasoclaro.ui

import android.app.Application
import android.graphics.Bitmap
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.boxfight.pasoclaro.BuildConfig
import com.boxfight.pasoclaro.data.FakeRepository
import com.boxfight.pasoclaro.data.GeminiRepository
import com.boxfight.pasoclaro.data.PasoClaroRepository
import com.boxfight.pasoclaro.data.RequirementsRepository
import com.boxfight.pasoclaro.data.VoiceManager
import com.boxfight.pasoclaro.model.DocCard
import com.boxfight.pasoclaro.model.DocumentReview
import com.boxfight.pasoclaro.model.EligibilityResult
import com.boxfight.pasoclaro.model.Guide
import com.boxfight.pasoclaro.model.Sex
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

sealed interface UiState<out T> {
    data object Idle : UiState<Nothing>
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String? = null) : UiState<Nothing>
}

data class Profile(val age: Int = 64, val sex: Sex = Sex.MUJER)

class AppViewModel(app: Application) : AndroidViewModel(app) {

    private val requirements = RequirementsRepository(app)
    private val repository: PasoClaroRepository =
        if (BuildConfig.USE_FAKE || !BuildConfig.HAS_FIREBASE) FakeRepository(requirements) else GeminiRepository(requirements)
    val voice = VoiceManager(app)

    private val _profile = MutableStateFlow(Profile())
    val profile: StateFlow<Profile> = _profile.asStateFlow()

    private val _question = MutableStateFlow<String?>(null)
    val question: StateFlow<String?> = _question.asStateFlow()

    private val _eligibility = MutableStateFlow<UiState<EligibilityResult>>(UiState.Idle)
    val eligibility: StateFlow<UiState<EligibilityResult>> = _eligibility.asStateFlow()

    private val _selectedDoc = MutableStateFlow(DocCard.INE)
    val selectedDoc: StateFlow<DocCard> = _selectedDoc.asStateFlow()

    private val _review = MutableStateFlow<UiState<DocumentReview>>(UiState.Idle)
    val review: StateFlow<UiState<DocumentReview>> = _review.asStateFlow()

    /** Revisiones guardadas solo en memoria (la foto no se guarda nunca). */
    private val _reviews = MutableStateFlow<Map<String, DocumentReview>>(emptyMap())
    val reviews: StateFlow<Map<String, DocumentReview>> = _reviews.asStateFlow()

    private val _guide = MutableStateFlow<UiState<Guide>>(UiState.Idle)
    val guide: StateFlow<UiState<Guide>> = _guide.asStateFlow()

    private var lastPhoto: Bitmap? = null

    fun setProfile(age: Int, sex: Sex) {
        _profile.value = Profile(age.coerceIn(18, 110), sex)
        _eligibility.value = UiState.Idle
        _question.value = null
    }

    fun ask(question: String) {
        val q = question.trim()
        if (q.isBlank()) return
        _question.value = q
        _eligibility.value = UiState.Loading
        viewModelScope.launch {
            val p = _profile.value
            val result = repository.askEligibility(q, p.age, p.sex)
            _eligibility.value = result.fold(
                onSuccess = { voice.speak(it.message); UiState.Success(it) },
                onFailure = { UiState.Error(it.message) },
            )
        }
    }

    fun selectDoc(doc: DocCard) {
        _selectedDoc.value = doc
        _review.value = UiState.Idle
    }

    fun review(photo: Bitmap) {
        lastPhoto = photo
        _review.value = UiState.Loading
        val doc = _selectedDoc.value
        viewModelScope.launch {
            val result = repository.reviewDocument(photo, doc.id)
            _review.value = result.fold(
                onSuccess = { r ->
                    lastPhoto = null // la foto se borra de memoria al terminar
                    voice.speak("${r.mensaje} ${r.siguiente_paso}")
                    UiState.Success(r)
                },
                onFailure = { UiState.Error(it.message) },
            )
        }
    }

    fun retryReview() {
        val photo = lastPhoto
        if (photo != null) review(photo) else _review.value = UiState.Idle
    }

    fun saveReview() {
        val state = _review.value
        if (state is UiState.Success) _reviews.update { it + (_selectedDoc.value.id to state.data) }
        _review.value = UiState.Idle
    }

    fun dismissReview() {
        lastPhoto = null
        _review.value = UiState.Idle
    }

    fun loadGuide() {
        _guide.value = UiState.Loading
        viewModelScope.launch {
            val p = _profile.value
            val result = repository.buildGuide(p.age, p.sex, _reviews.value)
            _guide.value = result.fold(
                onSuccess = { UiState.Success(it) },
                onFailure = { UiState.Error(it.message) },
            )
        }
    }

    fun guideShareText(g: Guide): String = buildString {
        appendLine("${g.titulo} (PasoClaro)")
        appendLine()
        appendLine("Papeles:")
        g.documentos.forEach { d ->
            val mark = when (d.estado) { "listo" -> "[LISTO]"; "falta" -> "[FALTA]"; else -> "[REVISAR]" }
            appendLine("$mark ${d.nombre}: ${d.llevar}${d.nota?.let { " - $it" } ?: ""}")
        }
        appendLine()
        appendLine("Pasos:")
        g.pasos.forEach { appendLine("${it.orden}. ${it.titulo}: ${it.detalle}") }
        appendLine()
        appendLine("En ventanilla diga: \"${g.frase_ventanilla}\"")
        appendLine("Registro: ${g.registro}")
        appendLine("Línea del Bienestar (gratis): 800 639 42 64")
        append("Información del ${g.fecha_informacion}")
    }

    override fun onCleared() {
        voice.shutdown()
        super.onCleared()
    }
}
