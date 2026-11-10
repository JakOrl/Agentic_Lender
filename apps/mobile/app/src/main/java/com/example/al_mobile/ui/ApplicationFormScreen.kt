package com.example.al_mobile.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.al_mobile.network.ApiService
import com.example.al_mobile.network.ApplicationRequest
import com.example.al_mobile.network.ValuationRequest
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.launch
import com.example.al_mobile.network.describeError

@Composable
fun ApplicationFormScreen(
    propertyId: String?,
    snackbarHostState: SnackbarHostState,
    onApplicationCreated: (String) -> Unit,
    onAddPropertyClicked: () -> Unit
) {
    var grossAnnualIncome by remember { mutableStateOf("") }
    var requestedLoanAmount by remember { mutableStateOf("") }
    var existingDebt by remember { mutableStateOf("") }
    var termYears by remember { mutableStateOf("") }
    var deposit by remember { mutableStateOf("") }

    var applicationStatus by remember { mutableStateOf<String?>(null) }

    val coroutineScope = rememberCoroutineScope()
    val apiService = remember { ApiService.create() }
    var isLoading by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp)
    ) {
        Text("Loan & Affordability Application", style = MaterialTheme.typography.titleLarge)
        Spacer(modifier = Modifier.height(16.dp))

        if (propertyId == null) {
            // Bug 2: no property has been saved yet, so there is nothing to apply for
            Text("Add a property first. An application needs a saved property.")
            Spacer(modifier = Modifier.height(12.dp))
            Button(
                onClick = onAddPropertyClicked,
                shape = RectangleShape,
                colors = ButtonDefaults.buttonColors(containerColor = SlateBlue)
            ) {
                Text("Go to property checker", color = Color.White)
            }
        } else if (applicationStatus != null) {
            Card(
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 16.dp)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text("Status: $applicationStatus", style = MaterialTheme.typography.headlineMedium)
                    Spacer(modifier = Modifier.height(8.dp))
                    Text("Your application has been successfully submitted.")
                }
            }
        } else {
            NumberField("Gross Annual Income (€)", grossAnnualIncome) { grossAnnualIncome = it }
            Spacer(modifier = Modifier.height(12.dp))
            NumberField("Requested Loan Amount (€)", requestedLoanAmount) { requestedLoanAmount = it }
            Spacer(modifier = Modifier.height(12.dp))
            NumberField("Existing Debt (€)", existingDebt) { existingDebt = it }
            Spacer(modifier = Modifier.height(12.dp))
            NumberField("Term (Years)", termYears) { termYears = it }
            Spacer(modifier = Modifier.height(12.dp))
            NumberField("Deposit (€)", deposit) { deposit = it }
            Spacer(modifier = Modifier.height(16.dp))

            Button(
                onClick = {
                    coroutineScope.launch {
                        // Bug 6: check every field before sending, instead of turning bad input into 0
                        val income = grossAnnualIncome.replace(",", "").trim().toDoubleOrNull()
                        val loanAmount = requestedLoanAmount.replace(",", "").trim().toDoubleOrNull()
                        val debt = existingDebt.replace(",", "").trim().toDoubleOrNull()
                        val years = termYears.trim().toIntOrNull()
                        val depositAmount = deposit.replace(",", "").trim().toDoubleOrNull()

                        if (income == null || income <= 0.0) {
                            snackbarHostState.showSnackbar("Gross annual income must be a number above 0")
                            return@launch
                        }
                        if (loanAmount == null || loanAmount <= 0.0) {
                            snackbarHostState.showSnackbar("Loan amount must be a number above 0")
                            return@launch
                        }
                        if (debt == null || debt < 0.0) {
                            snackbarHostState.showSnackbar("Existing debt must be a number, 0 or more")
                            return@launch
                        }
                        if (years == null || years < 1 || years > 40) {
                            snackbarHostState.showSnackbar("Term must be a whole number of years, 1 to 40")
                            return@launch
                        }
                        if (depositAmount == null || depositAmount < 0.0) {
                            snackbarHostState.showSnackbar("Deposit must be a number, 0 or more")
                            return@launch
                        }

                        isLoading = true
                        val currentUser = FirebaseAuth.getInstance().currentUser
                        if (currentUser == null) {
                            isLoading = false
                            snackbarHostState.showSnackbar("Error: User not logged in")
                            return@launch
                        }

                        currentUser.getIdToken(false)
                            .addOnSuccessListener { result ->
                                val token = "Bearer ${result.token}"
                                coroutineScope.launch {
                                    var message = ""
                                    try {
                                        // 1. Create the application using the real propertyId
                                        val application = apiService.submitApplication(
                                            token,
                                            ApplicationRequest(
                                                propertyId = propertyId,
                                                requestedAmount = loanAmount,
                                                termYears = years,
                                                grossAnnualIncome = income,
                                                existingDebt = debt,
                                                deposit = depositAmount
                                            )
                                        )
                                        onApplicationCreated(application.applicationId)
                                        applicationStatus = application.status
                                        message = "Application submitted (${application.status})"

                                        // 2. Bug 3: only now can the valuation run, with the real applicationId
                                        try {
                                            val valuation = apiService.requestValuation(
                                                token,
                                                propertyId,
                                                ValuationRequest(applicationId = application.applicationId)
                                            )
                                            applicationStatus = valuation.status
                                            message = "Application submitted and valued (${valuation.status})"
                                        } catch (e: Exception) {
                                            message = "Application submitted, but the valuation failed: ${describeError(e)}"
                                        }
                                    } catch (e: Exception) {
                                        message = "Submission failed: ${describeError(e)}"
                                    }

                                    // Stop the spinner first, because showSnackbar waits until it is dismissed
                                    isLoading = false
                                    snackbarHostState.showSnackbar(message)
                                }
                            }
                            .addOnFailureListener { e ->
                                isLoading = false
                                coroutineScope.launch {
                                    snackbarHostState.showSnackbar("Auth Token Error: ${e.localizedMessage}")
                                }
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
        }
    }
}

@Composable
private fun NumberField(label: String, value: String, onValueChange: (String) -> Unit) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label) },
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        colors = OutlinedTextFieldDefaults.colors(
            unfocusedContainerColor = Color(0xFFD3D3D3),
            focusedContainerColor = Color(0xFFD3D3D3)
        ),
        modifier = Modifier.fillMaxWidth()
    )
}