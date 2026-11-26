package com.boxfight.pasoclaro

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.ui.Modifier
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.boxfight.pasoclaro.model.DocCard
import com.boxfight.pasoclaro.ui.AppViewModel
import com.boxfight.pasoclaro.ui.screens.GuideScreen
import com.boxfight.pasoclaro.ui.screens.HomeScreen
import com.boxfight.pasoclaro.ui.screens.ScanScreen
import com.boxfight.pasoclaro.ui.theme.Paper
import com.boxfight.pasoclaro.ui.theme.PasoClaroTheme

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            PasoClaroTheme {
                val nav = rememberNavController()
                Scaffold(containerColor = Paper, modifier = Modifier.fillMaxSize()) { padding ->
                    NavHost(nav, startDestination = "home", modifier = Modifier.padding(padding)) {
                        composable("home") {
                            HomeScreen(vm, onGoCards = { vm.selectDoc(DocCard.INE); nav.navigate("scan") })
                        }
                        composable("scan") {
                            ScanScreen(
                                vm,
                                onBack = { nav.popBackStack() },
                                onSeeCards = { nav.navigate("guide") { popUpTo("home") } },
                            )
                        }
                        composable("guide") {
                            GuideScreen(
                                vm,
                                onBack = { nav.popBackStack() },
                                onScan = { doc -> vm.selectDoc(doc); nav.navigate("scan") },
                            )
                        }
                    }
                }
            }
        }
    }
}
