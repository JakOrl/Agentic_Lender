package com.example.al_mobile

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.material3.Scaffold
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.example.al_mobile.ui.ApplicationFormScreen
import com.example.al_mobile.ui.ApplicationTimelineScreen
import com.example.al_mobile.ui.LoginScreen
import com.example.al_mobile.ui.PropertyCheckerScreen
import com.example.al_mobile.ui.ValuationStatusScreen
import com.example.al_mobile.ui.theme.ALMobileTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            ALMobileTheme {
                Scaffold(modifier = Modifier.fillMaxSize()) { innerPadding ->
                    val navController = rememberNavController()
                    NavHost(
                        navController = navController,
                        startDestination = "property_checker",
                        modifier = Modifier.padding(innerPadding)
                    ) {
                        composable("login") { LoginScreen(navController) }
                        composable("application_form") { ApplicationFormScreen() }
                        composable("property_checker") { PropertyCheckerScreen(navController) }
                        composable("valuation_status") { ValuationStatusScreen() }
                        composable("application_timeline") { ApplicationTimelineScreen() }

                    }
                }
            }
        }
    }
}