package com.example.al_mobile.ui


import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import com.example.al_mobile.R
import com.example.al_mobile.network.ApiService
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.launch


private val LightGrey = Color(0xFFD9D9D9)

@Composable
fun LoginScreen(
    navController: NavController,
    onLoginSuccess: () -> Unit
) {
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }


    var errorMessage by remember { mutableStateOf<String?>(null) }
    var isLoading by remember { mutableStateOf(false) }

    val whiteFields = TextFieldDefaults.colors(
        focusedContainerColor = Color.White,
        unfocusedContainerColor = Color.White
    )
    var isSignUpMode by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val apiService = remember { ApiService.create() }
    val auth = FirebaseAuth.getInstance()

    fun finishLogin() {
        auth.currentUser?.getIdToken(false)
            ?.addOnSuccessListener { result ->
                scope.launch {
                    try {
                        apiService.getMe("Bearer ${result.token}")
                        isLoading = false
                        onLoginSuccess()
                    } catch (e: Exception) {
                        isLoading = false
                        errorMessage = "Core error: ${e.localizedMessage}"
                    }
                }
            }
            ?.addOnFailureListener { e ->
                isLoading = false
                errorMessage = "Token error: ${e.localizedMessage}"
            }
    }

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
                text = "Welcome to",
                fontSize = 20.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.offset(y = (-20).dp)
            )

            Spacer(Modifier.height(6.dp))

            Row(
                modifier = Modifier.offset(y = (-20).dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center
            ) {
                Image(
                    painter = painterResource(id = R.drawable.house_icon),
                    contentDescription = "House Icon",
                    modifier = Modifier
                        .size(56.dp)
                        .offset(y = (-3).dp)
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    text = "Agentic Lender",
                    fontSize = 32.sp,
                    fontWeight = androidx.compose.ui.text.font.FontWeight.Normal,
                    maxLines = 1,
                    softWrap = false
                )
            }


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
                    onClick = {
                        if (email.isBlank() || password.isBlank()) {
                            errorMessage = "Enter your email and password"
                        } else {
                            isLoading = true
                            errorMessage = null
                            val task = if (isSignUpMode) {
                                auth.createUserWithEmailAndPassword(email.trim(), password)
                            } else {
                                auth.signInWithEmailAndPassword(email.trim(), password)
                            }
                            task.addOnSuccessListener { finishLogin() }
                                .addOnFailureListener { e ->
                                    isLoading = false
                                    errorMessage = e.localizedMessage
                                }
                        }
                    },
                    enabled = !isLoading,
                    shape = RectangleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = SlateBlue)
                ) {
                    Text(if (isSignUpMode) "Sign Up" else "Log In")
                }
                errorMessage?.let {
                    Spacer(Modifier.height(8.dp))
                    Text(it, color = MaterialTheme.colorScheme.error)
                }
            }

            Spacer(Modifier.height(8.dp))
            Text(
                buildAnnotatedString {
                    append(if (isSignUpMode) "Already have an account? Log in " else "Don't have an account? Make one ")
                    withStyle(SpanStyle(color = Color(0xFF0057FF))) { append("here") }
                },
                modifier = Modifier.clickable {
                    isSignUpMode = !isSignUpMode
                    errorMessage = null
                }
            )
        }

    }
}