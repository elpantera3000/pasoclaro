package com.boxfight.pasoclaro.ui.screens

import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.boxfight.pasoclaro.R
import com.boxfight.pasoclaro.model.CardStatus
import com.boxfight.pasoclaro.model.DocCard
import com.boxfight.pasoclaro.model.Guide
import com.boxfight.pasoclaro.model.toStatus
import com.boxfight.pasoclaro.ui.AppViewModel
import com.boxfight.pasoclaro.ui.UiState
import com.boxfight.pasoclaro.ui.components.ErrorBox
import com.boxfight.pasoclaro.ui.components.LoteriaCard
import com.boxfight.pasoclaro.ui.components.PrimaryButton
import com.boxfight.pasoclaro.ui.components.SecondaryButton
import com.boxfight.pasoclaro.ui.components.Shuffling
import com.boxfight.pasoclaro.ui.theme.Ink
import com.boxfight.pasoclaro.ui.theme.Yellow

@Composable
fun GuideScreen(vm: AppViewModel, onBack: () -> Unit, onScan: (DocCard) -> Unit) {
    val context = LocalContext.current
    val state by vm.guide.collectAsStateWithLifecycle()
    val reviews by vm.reviews.collectAsStateWithLifecycle()
    var confirm by remember { mutableStateOf<Guide?>(null) }

    LaunchedEffect(reviews) { vm.loadGuide() }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack, modifier = Modifier.heightIn(min = 48.dp)) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = stringResource(R.string.back))
            }
            Text(
                stringResource(R.string.guide_title), style = MaterialTheme.typography.headlineLarge,
                modifier = Modifier.semantics { heading() },
            )
        }

        when (val s = state) {
            UiState.Idle, UiState.Loading -> Shuffling(tip = "Gemini está armando su lista personalizada.")
            is UiState.Error -> ErrorBox(onRetry = { vm.loadGuide() })
            is UiState.Success -> {
                val g = s.data
                val statuses = DocCard.entries.associateWith { card ->
                    reviews[card.id]?.toStatus()?.takeIf { it != CardStatus.BORROSA }
                        ?: g.documentos.firstOrNull { it.id == card.id }?.toStatus()
                        ?: CardStatus.REVISAR
                }
                val pending = statuses.values.count { it != CardStatus.LISTO }

                Text(
                    stringResource(R.string.guide_pending, pending), style = MaterialTheme.typography.titleLarge,
                    modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                )
                DocCard.entries.chunked(2).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                        row.forEach { card ->
                            LoteriaCard(card, statuses.getValue(card), onClick = { onScan(card) }, modifier = Modifier.weight(1f))
                        }
                    }
                }
                g.documentos.filter { !it.nota.isNullOrBlank() }.forEach {
                    Text("${it.nombre}: ${it.nota}", style = MaterialTheme.typography.bodyMedium)
                }

                Column(
                    Modifier.fillMaxWidth()
                        .background(Yellow, RoundedCornerShape(10.dp))
                        .border(4.dp, Ink, RoundedCornerShape(10.dp))
                        .padding(16.dp)
                        .semantics(mergeDescendants = true) {},
                ) {
                    Text(stringResource(R.string.guide_phrase), style = MaterialTheme.typography.titleMedium)
                    Text("“${g.frase_ventanilla}”", style = MaterialTheme.typography.headlineSmall)
                }
                SecondaryButton(
                    stringResource(R.string.listen), { vm.voice.speak("En ventanilla diga: ${g.frase_ventanilla}. ${g.registro}") },
                    icon = Icons.AutoMirrored.Filled.VolumeUp, iconCd = stringResource(R.string.listen_cd),
                )

                Column(Modifier.semantics(mergeDescendants = true) {}) {
                    Text(stringResource(R.string.guide_registry), style = MaterialTheme.typography.titleMedium)
                    Text(g.registro, style = MaterialTheme.typography.bodyLarge)
                }

                Text(stringResource(R.string.guide_steps), style = MaterialTheme.typography.headlineSmall, modifier = Modifier.semantics { heading() })
                g.pasos.forEach { p ->
                    Column(Modifier.semantics(mergeDescendants = true) {}) {
                        Text("${p.orden}. ${p.titulo}", style = MaterialTheme.typography.titleMedium)
                        Text(p.detalle, style = MaterialTheme.typography.bodyMedium)
                    }
                }
                Text(stringResource(R.string.info_date, g.fecha_informacion), style = MaterialTheme.typography.bodySmall)

                PrimaryButton(stringResource(R.string.send_family), { confirm = g })
                SecondaryButton(stringResource(R.string.scan_more), { onScan(DocCard.CURP) }, Modifier.fillMaxWidth())
            }
        }
    }

    confirm?.let { g ->
        AlertDialog(
            onDismissRequest = { confirm = null },
            title = { Text(stringResource(R.string.confirm_send_title), style = MaterialTheme.typography.headlineSmall) },
            text = { Text(stringResource(R.string.confirm_send_body), style = MaterialTheme.typography.bodyLarge) },
            confirmButton = {
                TextButton(onClick = {
                    confirm = null
                    val send = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_TEXT, vm.guideShareText(g))
                    }
                    context.startActivity(Intent.createChooser(send, "Mandar mis cartas"))
                }, modifier = Modifier.heightIn(min = 48.dp)) {
                    Text(stringResource(R.string.yes_send), style = MaterialTheme.typography.labelLarge)
                }
            },
            dismissButton = {
                TextButton(onClick = { confirm = null }, modifier = Modifier.heightIn(min = 48.dp)) {
                    Text(stringResource(R.string.no), style = MaterialTheme.typography.labelLarge)
                }
            },
        )
    }
}
