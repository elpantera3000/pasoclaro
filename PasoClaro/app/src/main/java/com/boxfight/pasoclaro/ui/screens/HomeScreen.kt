package com.boxfight.pasoclaro.ui.screens

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.speech.RecognizerIntent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.boxfight.pasoclaro.R
import com.boxfight.pasoclaro.model.Sex
import com.boxfight.pasoclaro.ui.AppViewModel
import com.boxfight.pasoclaro.ui.UiState
import com.boxfight.pasoclaro.ui.components.ErrorBox
import com.boxfight.pasoclaro.ui.components.PrimaryButton
import com.boxfight.pasoclaro.ui.components.ProgramCard
import com.boxfight.pasoclaro.ui.components.SecondaryButton
import com.boxfight.pasoclaro.ui.components.Shuffling
import com.boxfight.pasoclaro.ui.components.VoiceButton
import com.boxfight.pasoclaro.ui.theme.Ink
import com.boxfight.pasoclaro.ui.theme.Paper
import com.boxfight.pasoclaro.ui.theme.Yellow

@Composable
fun HomeScreen(vm: AppViewModel, onGoCards: () -> Unit) {
    val context = LocalContext.current
    val profile by vm.profile.collectAsStateWithLifecycle()
    val question by vm.question.collectAsStateWithLifecycle()
    val state by vm.eligibility.collectAsStateWithLifecycle()
    var typed by rememberSaveable { mutableStateOf("") }
    val defaultQ = stringResource(R.string.default_question)

    val speech = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        if (res.resultCode == Activity.RESULT_OK) {
            val text = res.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (!text.isNullOrBlank()) vm.ask(text)
        }
    }
    val listen: () -> Unit = {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-MX")
            putExtra(RecognizerIntent.EXTRA_PROMPT, defaultQ)
        }
        try { speech.launch(intent) } catch (e: Exception) { vm.ask(defaultQ) }
    }
    val send: () -> Unit = { vm.ask(typed); typed = "" }

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text(
            stringResource(R.string.home_title), style = MaterialTheme.typography.headlineLarge,
            modifier = Modifier.semantics { heading() },
        )

        // Perfil: solo edad y sexo (datos minimos)
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilledIconButton(
                onClick = { vm.setProfile(profile.age - 1, profile.sex) },
                colors = IconButtonDefaults.filledIconButtonColors(containerColor = Paper, contentColor = Ink),
                modifier = Modifier.size(48.dp),
            ) { Icon(Icons.Filled.Remove, contentDescription = "Restar un año") }
            Text(
                stringResource(R.string.age_label, profile.age), style = MaterialTheme.typography.headlineSmall,
                modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
            )
            FilledIconButton(
                onClick = { vm.setProfile(profile.age + 1, profile.sex) },
                colors = IconButtonDefaults.filledIconButtonColors(containerColor = Paper, contentColor = Ink),
                modifier = Modifier.size(48.dp),
            ) { Icon(Icons.Filled.Add, contentDescription = "Sumar un año") }
        }
        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
            listOf(Sex.MUJER to "Soy mujer", Sex.HOMBRE to "Soy hombre").forEachIndexed { i, (sex, label) ->
                SegmentedButton(
                    selected = profile.sex == sex,
                    onClick = { vm.setProfile(profile.age, sex) },
                    shape = SegmentedButtonDefaults.itemShape(i, 2),
                    colors = SegmentedButtonDefaults.colors(activeContainerColor = Yellow, activeContentColor = Ink),
                    modifier = Modifier.height(56.dp),
                ) { Text(label, style = MaterialTheme.typography.labelLarge) }
            }
        }

        when (val s = state) {
            UiState.Idle -> {
                Text(stringResource(R.string.home_hint), style = MaterialTheme.typography.bodyLarge)
            }
            UiState.Loading -> Shuffling(tip = "Estoy revisando la información oficial de Bienestar.")
            is UiState.Error -> ErrorBox(onRetry = { vm.ask(question ?: defaultQ) })
            is UiState.Success -> {
                question?.let {
                    Text(stringResource(R.string.home_you_asked, it), style = MaterialTheme.typography.bodyMedium)
                }
                val r = s.data
                if (r.programId != null) {
                    Text(
                        stringResource(R.string.home_title_ok), style = MaterialTheme.typography.displayMedium,
                        modifier = Modifier.semantics { heading() },
                    )
                    ProgramCard(r.programName ?: "", r.amountMxn, profile.age)
                }
                Text(
                    r.message, style = MaterialTheme.typography.bodyLarge,
                    modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                )
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    SecondaryButton(
                        stringResource(R.string.listen), { vm.voice.speak(r.message) },
                        icon = Icons.AutoMirrored.Filled.VolumeUp, iconCd = stringResource(R.string.listen_cd),
                    )
                    if (r.programId == null) {
                        SecondaryButton(
                            "Llamar", {
                                context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:8006394264")))
                            },
                            icon = Icons.Filled.Call, iconCd = stringResource(R.string.call_bienestar),
                        )
                    }
                }
                if (r.programId != null) PrimaryButton(stringResource(R.string.go_cards), onGoCards)
            }
        }

        Spacer(Modifier.height(8.dp))
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
            VoiceButton(onClick = listen, size = 88.dp)
        }
        OutlinedTextField(
            value = typed,
            onValueChange = { typed = it },
            label = { Text(stringResource(R.string.type_instead)) },
            textStyle = MaterialTheme.typography.bodyLarge,
            shape = RoundedCornerShape(10.dp),
            singleLine = true,
            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = Ink, unfocusedBorderColor = Ink),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
            keyboardActions = KeyboardActions(onSend = { send() }),
            trailingIcon = {
                FilledIconButton(
                    onClick = send,
                    colors = IconButtonDefaults.filledIconButtonColors(containerColor = Ink, contentColor = Paper),
                    modifier = Modifier.size(48.dp),
                ) { Icon(Icons.AutoMirrored.Filled.Send, contentDescription = stringResource(R.string.ask)) }
            },
            modifier = Modifier.fillMaxWidth(),
        )
    }
}
