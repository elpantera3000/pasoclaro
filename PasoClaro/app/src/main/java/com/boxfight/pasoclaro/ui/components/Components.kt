package com.boxfight.pasoclaro.ui.components

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Badge
import androidx.compose.material.icons.filled.BlurOn
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ChildFriendly
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Fingerprint
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.PriorityHigh
import androidx.compose.material.icons.filled.QuestionMark
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.boxfight.pasoclaro.R
import com.boxfight.pasoclaro.model.CardStatus
import com.boxfight.pasoclaro.model.DocCard
import com.boxfight.pasoclaro.ui.theme.AlfaSlab
import com.boxfight.pasoclaro.ui.theme.Blue
import com.boxfight.pasoclaro.ui.theme.Green
import com.boxfight.pasoclaro.ui.theme.Ink
import com.boxfight.pasoclaro.ui.theme.Paper
import com.boxfight.pasoclaro.ui.theme.Red
import com.boxfight.pasoclaro.ui.theme.Yellow

private val CardShape = RoundedCornerShape(10.dp)

/** Sombra dura en ink (DESIGN.md). */
fun Modifier.hardShadow(offset: Dp = 5.dp, radius: Dp = 10.dp) = drawBehind {
    val o = offset.toPx()
    drawRoundRect(Ink, topLeft = Offset(o, o), size = size, cornerRadius = CornerRadius(radius.toPx()))
}

@Composable
private fun pressScale(source: MutableInteractionSource): Float {
    val pressed by source.collectIsPressedAsState()
    val s by animateFloatAsState(if (pressed) 0.97f else 1f, spring(dampingRatio = Spring.DampingRatioNoBouncy), label = "press")
    return s
}

/** Unico boton rojo de la pantalla: accion principal. */
@Composable
fun PrimaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    val source = remember { MutableInteractionSource() }
    Button(
        onClick = onClick,
        enabled = enabled,
        interactionSource = source,
        shape = CardShape,
        border = BorderStroke(4.dp, Ink),
        colors = ButtonDefaults.buttonColors(containerColor = Red, contentColor = Color.White),
        modifier = modifier
            .scale(pressScale(source))
            .hardShadow()
            .fillMaxWidth()
            .heightIn(min = 64.dp),
    ) { Text(text, style = MaterialTheme.typography.labelLarge) }
}

@Composable
fun SecondaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null, iconCd: String? = null) {
    OutlinedButton(
        onClick = onClick,
        shape = CardShape,
        border = BorderStroke(3.dp, Ink),
        colors = ButtonDefaults.outlinedButtonColors(containerColor = Paper, contentColor = Ink),
        modifier = modifier.heightIn(min = 56.dp),
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = iconCd)
            Spacer(Modifier.width(8.dp))
        }
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

/** Circulo amarillo para hablar. */
@Composable
fun VoiceButton(onClick: () -> Unit, modifier: Modifier = Modifier, size: Dp = 64.dp) {
    val source = remember { MutableInteractionSource() }
    val cd = stringResource(R.string.mic_cd)
    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .scale(pressScale(source))
            .size(size)
            .drawBehind { drawCircle(Ink, radius = this.size.minDimension / 2, center = center + Offset(4.dp.toPx(), 4.dp.toPx())) }
            .background(Yellow, CircleShape)
            .border(4.dp, Ink, CircleShape)
            .clickable(interactionSource = source, indication = null, role = Role.Button, onClick = onClick)
            .semantics { contentDescription = cd },
    ) { Icon(Icons.Filled.Mic, contentDescription = null, tint = Ink, modifier = Modifier.size(size * 0.5f)) }
}

private data class StampStyle(val text: Int, val color: Color, val icon: ImageVector)

private fun stampStyle(status: CardStatus): StampStyle? = when (status) {
    CardStatus.VENCIDA -> StampStyle(R.string.stamp_vencida, Red, Icons.Filled.Close)
    CardStatus.FALTA -> StampStyle(R.string.stamp_falta, Red, Icons.Filled.PriorityHigh)
    CardStatus.LISTO -> StampStyle(R.string.stamp_listo, Green, Icons.Filled.Check)
    CardStatus.REVISAR -> StampStyle(R.string.stamp_revisar, Ink, Icons.Filled.QuestionMark)
    CardStatus.BORROSA -> StampStyle(R.string.stamp_borrosa, Red, Icons.Filled.BlurOn)
    CardStatus.NONE -> null
}

fun statusWord(status: CardStatus): String = when (status) {
    CardStatus.VENCIDA -> "vencida"
    CardStatus.FALTA -> "falta"
    CardStatus.LISTO -> "lista"
    CardStatus.REVISAR -> "por revisar"
    CardStatus.BORROSA -> "foto borrosa"
    CardStatus.NONE -> "sin revisar"
}

/** Sello girado, siempre con palabra e icono. */
@Composable
fun Stamp(status: CardStatus, modifier: Modifier = Modifier, big: Boolean = false) {
    val style = stampStyle(status) ?: return
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier
            .rotate(-10f)
            .background(Paper.copy(alpha = 0.92f), RoundedCornerShape(6.dp))
            .border(3.dp, style.color, RoundedCornerShape(6.dp))
            .padding(horizontal = if (big) 14.dp else 8.dp, vertical = if (big) 6.dp else 3.dp),
    ) {
        Icon(style.icon, contentDescription = null, tint = style.color, modifier = Modifier.size(if (big) 28.dp else 18.dp))
        Spacer(Modifier.width(4.dp))
        Text(
            stringResource(style.text), color = style.color, fontWeight = FontWeight.ExtraBold,
            fontSize = if (big) 26.sp else 17.sp, style = MaterialTheme.typography.labelLarge,
        )
    }
}

private fun docIcon(doc: DocCard) = when (doc) {
    DocCard.INE -> Icons.Filled.Badge
    DocCard.CURP -> Icons.Filled.Fingerprint
    DocCard.ACTA -> Icons.Filled.ChildFriendly
    DocCard.RECIBO -> Icons.Filled.Lightbulb
}

private fun docTint(doc: DocCard) = when (doc) {
    DocCard.INE -> Color(0xFFDCE6F7)
    DocCard.CURP -> Color(0xFFFBE7B0)
    DocCard.ACTA -> Color(0xFFF6D6DA)
    DocCard.RECIBO -> Color(0xFFD5EBDB)
}

/** Carta de loteria: toda la carta es un solo boton. */
@Composable
fun LoteriaCard(doc: DocCard, status: CardStatus, onClick: (() -> Unit)?, modifier: Modifier = Modifier) {
    val cd = "${doc.cardName}, carta ${doc.number}, ${statusWord(status)}"
    val source = remember { MutableInteractionSource() }
    val clickMod = if (onClick != null) {
        Modifier.clickable(interactionSource = source, indication = null, role = Role.Button, onClick = onClick)
    } else Modifier
    Box(
        modifier = modifier
            .scale(pressScale(source))
            .aspectRatio(0.72f)
            .hardShadow(4.dp)
            .background(Paper, CardShape)
            .border(4.dp, Ink, CardShape)
            .then(clickMod)
            .semantics(mergeDescendants = true) { contentDescription = cd },
    ) {
        Column(Modifier.fillMaxSize()) {
            Box(
                Modifier.weight(1f).fillMaxWidth().padding(8.dp).background(docTint(doc), RoundedCornerShape(6.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(docIcon(doc), contentDescription = null, tint = Ink, modifier = Modifier.fillMaxSize(0.55f))
                Text(
                    doc.number.toString(), fontFamily = AlfaSlab, fontWeight = FontWeight.Black, fontSize = 24.sp, color = Ink,
                    modifier = Modifier.align(Alignment.TopStart).padding(6.dp),
                )
            }
            Box(
                Modifier.fillMaxWidth().background(Ink).padding(vertical = 6.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(doc.cardName, fontFamily = AlfaSlab, fontWeight = FontWeight.Black, fontSize = 18.sp, color = Paper, textAlign = TextAlign.Center)
            }
        }
        Stamp(status, Modifier.align(Alignment.Center))
    }
}

/** Tarjeta azul del programa con el monto grande. */
@Composable
fun ProgramCard(program: String, amount: Int?, age: Int, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .hardShadow()
            .background(Blue, CardShape)
            .border(4.dp, Ink, CardShape)
            .padding(20.dp)
            .semantics(mergeDescendants = true) {},
    ) {
        Text(program, color = Color.White, style = MaterialTheme.typography.titleLarge)
        if (amount != null) {
            Text("$" + "%,d".format(amount), color = Color.White, style = MaterialTheme.typography.displayMedium)
            Text(stringResource(R.string.each_two_months), color = Color.White, style = MaterialTheme.typography.bodyLarge)
        }
        Spacer(Modifier.height(8.dp))
        Box(
            Modifier
                .background(Yellow, RoundedCornerShape(50))
                .border(2.dp, Ink, RoundedCornerShape(50))
                .padding(horizontal = 12.dp, vertical = 4.dp),
        ) {
            Text(stringResource(R.string.age_label, age), color = Ink, style = MaterialTheme.typography.labelMedium)
        }
    }
}

/** Estado de carga "Barajeando...". */
@Composable
fun Shuffling(modifier: Modifier = Modifier, tip: String? = null) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp),
        modifier = modifier.fillMaxWidth().padding(16.dp).semantics { liveRegion = LiveRegionMode.Polite },
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy((-18).dp)) {
            listOf(-8f, 0f, 8f).forEach { r ->
                Box(Modifier.rotate(r).size(width = 56.dp, height = 78.dp).background(Red, CardShape).border(4.dp, Ink, CardShape))
            }
        }
        Text(stringResource(R.string.shuffling), style = MaterialTheme.typography.headlineSmall)
        LinearProgressIndicator(Modifier.fillMaxWidth(0.7f), color = Ink, trackColor = Yellow)
        if (tip != null) Text(tip, style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center)
    }
}

@Composable
fun ErrorBox(onRetry: () -> Unit, modifier: Modifier = Modifier) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp),
        modifier = modifier.fillMaxWidth().padding(16.dp).semantics { liveRegion = LiveRegionMode.Polite },
    ) {
        Text(stringResource(R.string.error_generic), style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center)
        SecondaryButton(stringResource(R.string.retry), onRetry, icon = Icons.Filled.Refresh)
    }
}
