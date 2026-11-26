package com.example.al_mobile

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.automirrored.filled.ShowChart
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Home
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.example.al_mobile.ui.ApplicationFormScreen
import com.example.al_mobile.ui.ApplicationTimelineScreen
import com.example.al_mobile.ui.LoginScreen
import com.example.al_mobile.ui.PropertyCheckerScreen
import com.example.al_mobile.ui.ValuationStatusScreen
import com.example.al_mobile.ui.theme.ALMobileTheme
import com.google.firebase.auth.FirebaseAuth
import com.example.al_mobile.ui.FeedbackScreen
import com.example.al_mobile.ui.MessagesScreen

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        try {
            FirebaseAuth.getInstance().useEmulator("10.0.2.2", 9099)
        } catch (e: IllegalStateException) { }
        setContent {
            ALMobileTheme {
                val navController = rememberNavController()
                val navBackStackEntry by navController.currentBackStackEntryAsState()
                val currentRoute = navBackStackEntry?.destination?.route
                var isLoggedIn by rememberSaveable { mutableStateOf(false) }
                var currentPropertyId by rememberSaveable { mutableStateOf<String?>(null) }
                var currentApplicationId by rememberSaveable { mutableStateOf<String?>(null) }
                val snackbarHostState = remember { SnackbarHostState() }

                // Signs out, clears the saved ids so the next user can't see them, and shows the login screen
                val onLogout: () -> Unit = {
                    FirebaseAuth.getInstance().signOut()
                    currentPropertyId = null
                    currentApplicationId = null
                    isLoggedIn = false
                }

                // Goes to login and clears the back stack so Back can't return to a signed-in screen
                val redirectToLogin: () -> Unit = {
                    navController.navigate("login") {
                        popUpTo(navController.graph.id) { inclusive = true }
                    }
                }

                Scaffold(
                    modifier = Modifier.fillMaxSize(),
                    snackbarHost = { SnackbarHost(snackbarHostState) },
                    bottomBar = {
                        if (isLoggedIn) {
                            NavigationBar {
                                NavigationBarItem(
                                    selected = currentRoute == "property_checker",
                                    onClick = {
                                        navController.navigate("property_checker") {
                                            popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                                            launchSingleTop = true
                                            restoreState = true
                                        }
                                    },
                                    label = { Text("Property") },
                                    icon = { Icon(Icons.Default.Home, contentDescription = "Property") }
                                )
                                NavigationBarItem(
                                    selected = currentRoute == "valuation_status",
                                    onClick = {
                                        navController.navigate("valuation_status") {
                                            popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                                            launchSingleTop = true
                                            restoreState = true
                                        }
                                    },
                                    label = { Text("Valuation") },
                                    icon = { Icon(Icons.AutoMirrored.Filled.ShowChart, contentDescription = "Valuation") }
                                )
                                NavigationBarItem(
                                    selected = currentRoute == "application_form",
                                    onClick = {
                                        navController.navigate("application_form") {
                                            popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                                            launchSingleTop = true
                                            restoreState = true
                                        }
                                    },
                                    label = { Text("Apply") },
                                    icon = { Icon(Icons.Default.Description, contentDescription = "Apply") }
                                )
                                NavigationBarItem(
                                    selected = currentRoute == "application_timeline",
                                    onClick = {
                                        navController.navigate("application_timeline") {
                                            popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                                            launchSingleTop = true
                                            restoreState = true
                                        }
                                    },
                                    label = { Text("My applications", maxLines = 1) },
                                    icon = { Icon(Icons.AutoMirrored.Filled.List, contentDescription = "My applications") }
                                )
                            }
                        }
                    }
                ) { innerPadding ->
                    NavHost(
                        navController = navController,
                        startDestination = "login",
                        modifier = Modifier.padding(innerPadding)
                    ) {
                        composable("login") {
                            LoginScreen(
                                navController = navController,
                                onLoginSuccess = {
                                    isLoggedIn = true
                                    navController.navigate("property_checker") {
                                        popUpTo("login") { inclusive = true }
                                    }
                                }
                            )
                        }
                        composable("application_timeline") {
                            if (isLoggedIn) ApplicationTimelineScreen(
                                onApplicationClick = { applicationId ->
                                    currentApplicationId = applicationId
                                    navController.navigate("valuation_status")
                                },
                                onFeedbackClick = { navController.navigate("feedback") },
                                onMessagesClick = { applicationId ->
                                    currentApplicationId = applicationId
                                    navController.navigate("messages")
                                }
                            ) else LaunchedEffect(Unit) { redirectToLogin() }
                        }

                        composable("messages") {
                            if (isLoggedIn) MessagesScreen(applicationId = currentApplicationId)
                            else LaunchedEffect(Unit) { redirectToLogin() }
                        }

                        composable("property_checker") {
                            if (isLoggedIn) PropertyCheckerScreen(
                                navController = navController,
                                snackbarHostState = snackbarHostState,
                                onPropertyCreated = { propertyId ->
                                    currentPropertyId = propertyId
                                    currentApplicationId = null
                                },
                                onApplyClicked = { navController.navigate("application_form") },
                                onLogoutClicked = onLogout
                            ) else LaunchedEffect(Unit) { redirectToLogin() }
                        }
                        composable("valuation_status") {
                            if (isLoggedIn) ValuationStatusScreen(
                                applicationId = currentApplicationId,
                                snackbarHostState = snackbarHostState
                            ) else LaunchedEffect(Unit) { redirectToLogin() }
                        }
                        composable("application_form") {
                            if (isLoggedIn) ApplicationFormScreen(
                                propertyId = currentPropertyId,
                                snackbarHostState = snackbarHostState,
                                onApplicationCreated = { applicationId -> currentApplicationId = applicationId },
                                onAddPropertyClicked = { navController.navigate("property_checker") },
                                onViewValuationClicked = { navController.navigate("valuation_status") }
                            ) else LaunchedEffect(Unit) { redirectToLogin() }
                        }
                        composable("feedback") {
                            if (isLoggedIn) FeedbackScreen() else LaunchedEffect(Unit) { redirectToLogin() }
                        }
                    }
                }
            }
        }
    }
}