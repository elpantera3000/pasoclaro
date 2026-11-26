package com.boxfight.pasoclaro.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Matrix
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.view.CameraController
import androidx.camera.view.LifecycleCameraController
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.boxfight.pasoclaro.R
import com.boxfight.pasoclaro.model.CardStatus
import com.boxfight.pasoclaro.model.DocCard
import com.boxfight.pasoclaro.model.toStatus
import com.boxfight.pasoclaro.ui.AppViewModel
import com.boxfight.pasoclaro.ui.UiState
import com.boxfight.pasoclaro.ui.components.ErrorBox
import com.boxfight.pasoclaro.ui.components.LoteriaCard
import com.boxfight.pasoclaro.ui.components.PrimaryButton
import com.boxfight.pasoclaro.ui.components.SecondaryButton
import com.boxfight.pasoclaro.ui.components.Shuffling
import com.boxfight.pasoclaro.ui.components.Stamp
import com.boxfight.pasoclaro.ui.theme.Ink
import com.boxfight.pasoclaro.ui.theme.Paper
import com.boxfight.pasoclaro.ui.theme.Yellow

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ScanScreen(vm: AppViewModel, onBack: () -> Unit, onSeeCards: () -> Unit) {
    val context = LocalContext.current
    val selected by vm.selectedDoc.collectAsStateWithLifecycle()
    val review by vm.review.collectAsStateWithLifecycle()
    var hasCamera by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
    }
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { hasCamera = it }

    val lifecycleOwner = LocalLifecycleOwner.current
    val cameraController = remember {
        LifecycleCameraController(context).apply { setEnabledUseCases(CameraController.IMAGE_CAPTURE) }
    }

    val takePhoto: () -> Unit = {
        cameraController.takePicture(
            ContextCompat.getMainExecutor(context),
            object : ImageCapture.OnImageCapturedCallback() {
                override fun onCaptureSuccess(image: ImageProxy) {
                    val bmp = image.toUprightBitmap(maxSide = 1024)
                    image.close()
                    vm.review(bmp) // en memoria, nunca a disco
                }

                override fun onError(exception: ImageCaptureException) {
                    Toast.makeText(context, "No se pudo tomar la foto. Intente otra vez.", Toast.LENGTH_SHORT).show()
                }
            },
        )
    }

    Column(
        Modifier.fillMaxSize().background(Ink).verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack, modifier = Modifier.heightIn(min = 48.dp)) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = stringResource(R.string.back), tint = Paper)
            }
            Text(
                stringResource(R.string.scan_title), color = Paper, style = MaterialTheme.typography.headlineMedium,
                modifier = Modifier.semantics { heading() },
            )
        }
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            DocCard.entries.forEach { doc ->
                FilterChip(
                    selected = doc == selected,
                    onClick = { vm.selectDoc(doc) },
                    label = { Text("${doc.number} ${doc.shortName}", style = MaterialTheme.typography.labelLarge) },
                    colors = FilterChipDefaults.filterChipColors(
                        containerColor = Ink, labelColor = Paper,
                        selectedContainerColor = Yellow, selectedLabelColor = Ink,
                    ),
                    modifier = Modifier.heightIn(min = 48.dp),
                )
            }
        }

        Box(Modifier.fillMaxWidth().aspectRatio(0.8f), contentAlignment = Alignment.Center) {
            if (hasCamera) {
                AndroidView(
                    factory = { ctx ->
                        PreviewView(ctx).also { view ->
                            view.controller = cameraController
                            cameraController.bindToLifecycle(lifecycleOwner)
                        }
                    },
                    modifier = Modifier.fillMaxSize(),
                )
                CornerFrame(Modifier.fillMaxSize().padding(24.dp))
            } else {
                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(stringResource(R.string.camera_why), color = Paper, style = MaterialTheme.typography.bodyLarge)
                    SecondaryButton(stringResource(R.string.allow_camera), { permission.launch(Manifest.permission.CAMERA) })
                }
            }
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Filled.Lock, contentDescription = null, tint = Yellow)
            Text("  " + stringResource(R.string.scan_privacy), color = Paper, style = MaterialTheme.typography.bodyMedium)
        }
        if (hasCamera) {
            PrimaryButton(stringResource(R.string.take_photo), takePhoto)
        }
        SecondaryButton(stringResource(R.string.see_cards), onSeeCards, Modifier.fillMaxWidth())
    }

    if (review !is UiState.Idle) {
        val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(onDismissRequest = { vm.dismissReview() }, sheetState = sheet, containerColor = Paper) {
            Column(
                Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                when (val s = review) {
                    UiState.Loading -> Shuffling(tip = "Gemini está revisando su papel. La foto no se guarda.")
                    is UiState.Error -> ErrorBox(onRetry = { vm.retryReview() })
                    is UiState.Success -> {
                        val r = s.data
                        val status = r.toStatus()
                        LoteriaCard(selected, status, onClick = null, modifier = Modifier.width(170.dp))
                        Stamp(status, big = true)
                        Column(
                            Modifier.semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Text(r.mensaje, style = MaterialTheme.typography.titleLarge)
                            Text(r.siguiente_paso, style = MaterialTheme.typography.bodyLarge)
                        }
                        if (status == CardStatus.BORROSA) {
                            BlurTips()
                            PrimaryButton(stringResource(R.string.another_photo), { vm.dismissReview() })
                        } else {
                            PrimaryButton(stringResource(R.string.note_card), { vm.saveReview(); onSeeCards() })
                            SecondaryButton(stringResource(R.string.another_photo), { vm.dismissReview() }, Modifier.fillMaxWidth())
                        }
                    }
                    UiState.Idle -> Unit
                }
                Box(Modifier.heightIn(min = 24.dp))
            }
        }
    }
}

@Composable
private fun BlurTips() {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.fillMaxWidth()) {
        listOf("Busque más luz, cerca de una ventana.", "Ponga el papel sobre la mesa.", "Detenga el celular sin moverse.")
            .forEach { Text("• $it", style = MaterialTheme.typography.bodyLarge) }
    }
}

/** Marco con esquinas amarillas. */
@Composable
private fun CornerFrame(modifier: Modifier = Modifier) {
    Canvas(modifier) {
        val l = size.minDimension * 0.15f
        val w = 8.dp.toPx()
        fun corner(o: Offset, dx: Float, dy: Float) {
            drawLine(Yellow, o, o + Offset(dx * l, 0f), w, StrokeCap.Square)
            drawLine(Yellow, o, o + Offset(0f, dy * l), w, StrokeCap.Square)
        }
        corner(Offset(0f, 0f), 1f, 1f)
        corner(Offset(size.width, 0f), -1f, 1f)
        corner(Offset(0f, size.height), 1f, -1f)
        corner(Offset(size.width, size.height), -1f, -1f)
    }
}

/** Bitmap derecho y reducido (max 1024 px). Solo en memoria. */
private fun ImageProxy.toUprightBitmap(maxSide: Int): Bitmap {
    val src = toBitmap()
    val scale = (maxSide.toFloat() / maxOf(src.width, src.height)).coerceAtMost(1f)
    val m = Matrix().apply {
        postScale(scale, scale)
        postRotate(imageInfo.rotationDegrees.toFloat())
    }
    val out = Bitmap.createBitmap(src, 0, 0, src.width, src.height, m, true)
    if (out != src) src.recycle()
    return out
}
