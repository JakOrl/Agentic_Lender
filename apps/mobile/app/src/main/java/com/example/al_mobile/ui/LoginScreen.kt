package com.example.al_mobile.ui


import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material.icons.filled.Language
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController

private val LightGrey = Color(0xFFD9D9D9)
private val SlateBlue = Color(0xFF667F91)

@Composable
fun LoginScreen(navController: NavController) {
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    val whiteFields = TextFieldDefaults.colors(
        focusedContainerColor = Color.White,
        unfocusedContainerColor = Color.White
    )

    Column(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Text(
                text = "Welcome to Agentic Lender",
                fontSize = 32.sp,
                textAlign = TextAlign.Center,
                lineHeight = 38.sp
            )
            Spacer(Modifier.height(32.dp))
            Icon(
                imageVector = Icons.Filled.AccountCircle,
                contentDescription = "Account",
                modifier = Modifier.size(140.dp)
            )
            Spacer(Modifier.height(32.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(LightGrey)
                    .padding(16.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("E-mail:", modifier = Modifier.width(90.dp))
                    TextField(
                        value = email,
                        onValueChange = { email = it },
                        placeholder = { Text("example@email.com") },
                        singleLine = true,
                        colors = whiteFields,
                        modifier = Modifier.weight(1f)
                    )
                }
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Password:", modifier = Modifier.width(90.dp))
                    TextField(
                        value = password,
                        onValueChange = { password = it },
                        placeholder = { Text("*************") },
                        singleLine = true,
                        visualTransformation = PasswordVisualTransformation(),
                        colors = whiteFields,
                        modifier = Modifier.weight(1f)
                    )
                }
                Spacer(Modifier.height(8.dp))
                Button(
                    onClick = { navController.navigate("application_form") },
                    shape = RectangleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = SlateBlue)
                ) {
                    Text("Log In")
                }
            }

            Spacer(Modifier.height(8.dp))
            Text(
                buildAnnotatedString {
                    append("Don't have an account? Make one ")
                    withStyle(SpanStyle(color = Color(0xFF0057FF))) { append("here") }
                }
            )
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(LightGrey)
                .padding(vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceEvenly
        ) {
            BottomNavItem(Icons.Filled.Download, "Download Documents")
            BottomNavItem(Icons.Filled.Language, "Language")
            BottomNavItem(Icons.Filled.FilterList, "Filter Searches")
            BottomNavItem(Icons.Filled.Email, "Contact Us")
            BottomNavItem(Icons.AutoMirrored.Filled.ArrowBack, "Go Back")
        }
    }
}

@Composable
private fun BottomNavItem(icon: ImageVector, label: String) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.width(68.dp)
    ) {
        Icon(imageVector = icon, contentDescription = label)
        Text(text = label, fontSize = 11.sp, lineHeight = 13.sp, textAlign = TextAlign.Center)
    }
}