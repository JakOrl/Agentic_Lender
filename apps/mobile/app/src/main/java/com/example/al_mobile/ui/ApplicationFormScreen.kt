package com.example.al_mobile.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.unit.sp
import com.example.al_mobile.network.ApiService
import com.example.al_mobile.network.ApplicationRequest
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.launch


@Composable
fun ApplicationFormScreen() {
    var grossAnnualIncome by remember { mutableStateOf("") }
    var requestedLoanAmount by remember { mutableStateOf("") }
    var existingDebt by remember { mutableStateOf("") }
    var termYears by remember { mutableStateOf("") }
    var deposit by remember { mutableStateOf("") }

    var errorMessage by remember { mutableStateOf<String?>(null) }
    var applicationStatus by remember { mutableStateOf<String?>(null) }

    // API
    val coroutineScope = rememberCoroutineScope()
    val apiService = remember { ApiService.create() }
    var isLoading by remember { mutableStateOf(false) }
    var submissionMessage by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.Center
    ) {
        Text("Loan & Affordability Application", style = MaterialTheme.typography.titleLarge)
        Spacer(modifier = Modifier.height(16.dp))

        if (applicationStatus != null) {
            Card(
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
                modifier = Modifier.fillMaxWidth().padding(vertical = 16.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("Status: $applicationStatus", style = MaterialTheme.typography.headlineMedium)
                    Spacer(modifier = Modifier.height(8.dp))
                    Text("Your application has been successfully submitted.")
                }
            }
        } else {
            OutlinedTextField(
                value = grossAnnualIncome,
                onValueChange = { grossAnnualIncome = it },
                label = { Text("Gross Annual Income ") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedContainerColor = Color(0xFFD3D3D3),
                    focusedContainerColor = Color(0xFFD3D3D3)
                ),
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(12.dp))

            OutlinedTextField(
                value = requestedLoanAmount,
                onValueChange = { requestedLoanAmount = it },
                label = { Text("Requested Loan Amount") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedContainerColor = Color(0xFFD3D3D3),
                    focusedContainerColor = Color(0xFFD3D3D3)
                ),
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(12.dp))

            OutlinedTextField(
                value = existingDebt,
                onValueChange = { existingDebt = it },
                label = { Text("Existing Debt ") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedContainerColor = Color(0xFFD3D3D3),
                    focusedContainerColor = Color(0xFFD3D3D3)
                ),
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(12.dp))

            OutlinedTextField(
                value = termYears,
                onValueChange = { termYears = it },
                label = { Text("Term(Years) ") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedContainerColor = Color(0xFFD3D3D3),
                    focusedContainerColor = Color(0xFFD3D3D3)
                ),
                modifier = Modifier.fillMaxWidth()
            )


            Spacer(modifier = Modifier.height(16.dp))

            OutlinedTextField(
                value = deposit,
                onValueChange = { deposit = it },
                label = { Text("Deposit(€)") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                colors = OutlinedTextFieldDefaults.colors(
                    unfocusedContainerColor = Color(0xFFD3D3D3),
                    focusedContainerColor = Color(0xFFD3D3D3)
                ),
                modifier = Modifier.fillMaxWidth()
            )

            if (errorMessage != null) {
                Text(text = errorMessage!!, color = MaterialTheme.colorScheme.error)
                Spacer(modifier = Modifier.height(8.dp))
            }

            Spacer(modifier = Modifier.height(16.dp))

            Button(
                onClick = {
                    // Basic validation check
                    if (grossAnnualIncome.isBlank() || requestedLoanAmount.isBlank() || termYears.isBlank() || existingDebt.isBlank() || deposit.isBlank()) {
                        submissionMessage = "Please fill in all fields"
                        return@Button
                    }

                    coroutineScope.launch {
                        isLoading = true
                        submissionMessage = ""
                        val currentUser = FirebaseAuth.getInstance().currentUser

                        if (currentUser == null) {
                            submissionMessage = "Error: User not logged in"
                            isLoading = false
                            return@launch
                        }

                        currentUser.getIdToken(false)
                            .addOnSuccessListener { result ->
                                val token = "Bearer ${result.token}"
                                coroutineScope.launch {
                                    try {
                                        val request = ApplicationRequest(
                                            propertyId = "prop_123", // Replace with the actual propertyId generated from PropertyCheckerScreen if passed via nav/state
                                            requestedAmount = requestedLoanAmount.replace(",", "").toDoubleOrNull() ?: 0.0,
                                            termYears = termYears.toIntOrNull() ?: 0,
                                            grossAnnualIncome = grossAnnualIncome.replace(",", "").toDoubleOrNull() ?: 0.0,
                                            existingDebt = existingDebt.replace(",", "").toDoubleOrNull() ?: 0.0,
                                            deposit = deposit.replace(",", "").toDoubleOrNull() ?: 0.0
                                        )

                                        // Submit application to Core endpoint POST /applications
                                        val response = apiService.submitApplication(token, request)

                                        submissionMessage = "Success! Status: ${response.status} (ID: ${response.applicationId})"
                                    } catch (e: Exception) {
                                        submissionMessage = "Submission Failed: ${e.localizedMessage}"
                                    } finally {
                                        isLoading = false
                                    }
                                }
                            }
                            .addOnFailureListener { e ->
                                submissionMessage = "Auth Token Error: ${e.localizedMessage}"
                                isLoading = false
                            }
                    }
                },
                shape = RectangleShape,
                colors = ButtonDefaults.buttonColors(containerColor = SlateBlue),
                modifier = Modifier.fillMaxWidth(),
                enabled = !isLoading
            ) {
                if (isLoading) {
                    CircularProgressIndicator(modifier = Modifier.size(20.dp), color = Color.White)
                } else {
                    Text("Submit Application", fontSize = 16.sp, color = Color.White)
                }
            }

            // Display Feedback Message
            if (submissionMessage.isNotEmpty()) {
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = submissionMessage,
                    fontSize = 14.sp,
                    color = if (submissionMessage.startsWith("Success")) Color(0xFF2E7D32) else Color.Red
                )
            }
        }
    }

}