package com.boxfight.pasoclaro.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

// Tokens de DESIGN.md
val Paper = Color(0xFFFBF4E4)
val Ink = Color(0xFF1A1A1A)
val Red = Color(0xFFC8102E)
val Blue = Color(0xFF1D4E9E)
val Yellow = Color(0xFFF5C518)
val Green = Color(0xFF1E7A3C)
val PaperDark = Color(0xFFF1E5C8)

// Fuentes del sistema por ahora (Alfa Slab One / Atkinson se agregan en res/font despues).
val AlfaSlab = FontFamily.Serif
val Atkinson = FontFamily.SansSerif

private val Scheme = lightColorScheme(
    primary = Red, onPrimary = Color.White,
    secondary = Blue, onSecondary = Color.White,
    tertiary = Yellow, onTertiary = Ink,
    tertiaryContainer = Green, onTertiaryContainer = Color.White,
    background = Paper, onBackground = Ink,
    surface = Paper, onSurface = Ink,
    surfaceVariant = PaperDark, onSurfaceVariant = Ink,
    surfaceContainerLow = Paper, surfaceContainer = Paper, surfaceContainerHigh = Paper,
    outline = Ink,
    error = Red, onError = Color.White,
)

private val AppTypography = Typography(
    displayMedium = TextStyle(fontFamily = AlfaSlab, fontWeight = FontWeight.Black, fontSize = 44.sp, lineHeight = 50.sp),
    headlineLarge = TextStyle(fontFamily = AlfaSlab, fontWeight = FontWeight.Black, fontSize = 40.sp, lineHeight = 46.sp),
    headlineMedium = TextStyle(fontFamily = AlfaSlab, fontWeight = FontWeight.Black, fontSize = 30.sp, lineHeight = 36.sp),
    headlineSmall = TextStyle(fontFamily = AlfaSlab, fontWeight = FontWeight.Black, fontSize = 24.sp, lineHeight = 30.sp),
    titleLarge = TextStyle(fontFamily = Atkinson, fontWeight = FontWeight.ExtraBold, fontSize = 22.sp, lineHeight = 28.sp),
    titleMedium = TextStyle(fontFamily = Atkinson, fontWeight = FontWeight.ExtraBold, fontSize = 20.sp, lineHeight = 26.sp),
    bodyLarge = TextStyle(fontFamily = Atkinson, fontSize = 20.sp, lineHeight = 28.sp),
    bodyMedium = TextStyle(fontFamily = Atkinson, fontSize = 18.sp, lineHeight = 25.sp),
    bodySmall = TextStyle(fontFamily = Atkinson, fontSize = 17.sp, lineHeight = 23.sp),
    labelLarge = TextStyle(fontFamily = Atkinson, fontWeight = FontWeight.ExtraBold, fontSize = 20.sp, lineHeight = 24.sp),
    labelMedium = TextStyle(fontFamily = Atkinson, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp, lineHeight = 22.sp),
    labelSmall = TextStyle(fontFamily = Atkinson, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp, lineHeight = 22.sp),
)

@Composable
fun PasoClaroTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = Scheme, typography = AppTypography, content = content)
}
