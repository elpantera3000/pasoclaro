package com.boxfight.pasoclaro.data

import android.content.Context
import android.speech.tts.TextToSpeech
import java.util.Locale

/** Salida por voz en espanol de Mexico. */
class VoiceManager(context: Context) : TextToSpeech.OnInitListener {
    private var ready = false
    private val tts = TextToSpeech(context.applicationContext, this)

    override fun onInit(status: Int) {
        ready = status == TextToSpeech.SUCCESS
        if (ready) {
            if (tts.setLanguage(Locale("es", "MX")) < TextToSpeech.LANG_AVAILABLE) tts.setLanguage(Locale("es"))
            tts.setSpeechRate(0.9f)
        }
    }

    fun speak(text: String) {
        if (ready) tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "pasoclaro")
    }

    fun stop() { if (ready) tts.stop() }
    fun shutdown() = tts.shutdown()
}
