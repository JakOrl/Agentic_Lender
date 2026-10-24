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


@Composable
fun ApplicationFormScreen() {
    var grossAnnualIncome by remember { mutableStateOf("") }
    var requestedLoanAmount by remember { mutableStateOf("") }
    var existingDebt by remember { mutableStateOf("") }
    var termYears by remember { mutableStateOf("") }
    var deposit by remember { mutableStateOf("") }

    var errorMessage by remember { mutableStateOf<String?>(null) }
    var applicationStatus by remember { mutableStateOf<String?>(null) }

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
                    val income = grossAnnualIncome.toDoubleOrNull()
                    val loan = requestedLoanAmount.toDoubleOrNull()
                    val term = termYears.toIntOrNull()
                    val debt = existingDebt.toDoubleOrNull()
                    val depositVal = deposit.toDoubleOrNull()

                    if (grossAnnualIncome.isBlank() || requestedLoanAmount.isBlank() || termYears.isBlank() || existingDebt.isBlank() || deposit.isBlank()) {
                        errorMessage = "All fields are required."
                    } else if (income == null || income <= 0 || loan == null || loan <= 0 || term == null || term <= 0 || debt == null || debt < 0 || depositVal == null || depositVal < 0) {
                        errorMessage = "Please enter valid positive numbers for all fields."
                    } else {
                        errorMessage = null
                        applicationStatus = "Applied"
                    }
                },
                shape = RectangleShape,
                colors = ButtonDefaults.buttonColors(containerColor = SlateBlue),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Submit Application")
            }
        }
    }

}