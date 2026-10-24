package com.example.al_mobile.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import com.example.al_mobile.R
import com.example.al_mobile.network.ApiService
import com.example.al_mobile.network.PropertyRequest
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.launch
import com.example.al_mobile.network.ValuationRequest

val SlateBlue = Color(0xFF667F91)
val LightGreyCard = Color(0xFFE2E2E2)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PropertyCheckerScreen(navController: NavController) {
    // Form field states
    var county by remember { mutableStateOf("Cork") }
    var bedrooms by remember { mutableStateOf("3") }
    var berRating by remember { mutableStateOf("B2") }
    var propertyType by remember { mutableStateOf("Detached") }
    var floorArea by remember { mutableStateOf("95") }
    var price by remember { mutableStateOf("150,000") }

    // Dropdown expanded states & options
    var countyExpanded by remember { mutableStateOf(false) }
    val counties = listOf("Cork", "Dublin", "Galway", "Limerick", "Waterford")

    var berExpanded by remember { mutableStateOf(false) }
    val berOptions =
        listOf("A1", "A2", "A3", "B1", "B2", "B3", "C1", "C2", "C3", "D1", "D2", "E", "F", "G")

    var typeExpanded by remember { mutableStateOf(false) }
    val propertyTypes = listOf("Detached", "Semi-Detached", "Terraced", "Apartment")

    // API
    val coroutineScope = rememberCoroutineScope()
    val apiService = remember { ApiService.create() }
    var isLoading by remember { mutableStateOf(false) }
    var apiResponseMessage by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 24.dp, bottom = 16.dp)
            ) {
                Image(
                    painter = painterResource(id = R.drawable.house_icon),
                    contentDescription = "House Icon",
                    modifier = Modifier.size(36.dp)
                )
                Spacer(modifier = Modifier.width(10.dp))
                Text(
                    text = "Agentic Lender",
                    fontSize = 26.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }

        Spacer(modifier = Modifier.height(24.dp))

        // Main Form Card Centered
        Card(
            colors = CardDefaults.cardColors(containerColor = LightGreyCard),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier
                .fillMaxWidth(0.85f)
                .padding(horizontal = 16.dp)
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // County Dropdown
                Text(text = "County:", fontSize = 12.sp, color = Color.DarkGray)
                ExposedDropdownMenuBox(
                    expanded = countyExpanded,
                    onExpandedChange = { countyExpanded = !countyExpanded }
                ) {
                    OutlinedTextField(
                        value = county,
                        onValueChange = {},
                        readOnly = true,
                        shape = RoundedCornerShape(12.dp),
                        textStyle = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Medium),
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = countyExpanded) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .menuAnchor(),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = Color.White,
                            unfocusedContainerColor = Color.White,
                            focusedBorderColor = Color.Transparent,
                            unfocusedBorderColor = Color.Transparent
                        )
                    )
                    ExposedDropdownMenu(
                        expanded = countyExpanded,
                        onDismissRequest = { countyExpanded = false }
                    ) {
                        counties.forEach { item ->
                            DropdownMenuItem(
                                text = { Text(item) },
                                onClick = {
                                    county = item
                                    countyExpanded = false
                                }
                            )
                        }
                    }
                }

                // Bedrooms & BER Rating Row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    // Bedrooms
                    Column(modifier = Modifier.weight(1f)) {
                        Text(text = "Bedrooms:", fontSize = 12.sp, color = Color.DarkGray)
                        OutlinedTextField(
                            value = bedrooms,
                            onValueChange = { bedrooms = it },
                            shape = RoundedCornerShape(12.dp),
                            textStyle = TextStyle(
                                fontSize = 20.sp,
                                fontWeight = FontWeight.Bold,
                                textAlign = TextAlign.Start
                            ),
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = Color.White,
                                unfocusedContainerColor = Color.White,
                                focusedBorderColor = Color.Transparent,
                                unfocusedBorderColor = Color.Transparent
                            )
                        )
                    }


                    // BER Rating Dropdown
                    Column(modifier = Modifier.weight(1f)) {
                        Text(text = "BER rating:", fontSize = 12.sp, color = Color.DarkGray)
                        ExposedDropdownMenuBox(
                            expanded = berExpanded,
                            onExpandedChange = { berExpanded = !berExpanded }
                        ) {
                            OutlinedTextField(
                                value = berRating,
                                onValueChange = {},
                                readOnly = true,
                                shape = RoundedCornerShape(12.dp),
                                textStyle = TextStyle(
                                    fontSize = 20.sp,
                                    fontWeight = FontWeight.Bold,
                                    textAlign = TextAlign.Start
                                ),
                                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = berExpanded) },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .menuAnchor(),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedContainerColor = Color.White,
                                    unfocusedContainerColor = Color.White,
                                    focusedBorderColor = Color.Transparent,
                                    unfocusedBorderColor = Color.Transparent
                                )
                            )
                            ExposedDropdownMenu(
                                expanded = berExpanded,
                                onDismissRequest = { berExpanded = false }
                            ) {
                                berOptions.forEach { option ->
                                    DropdownMenuItem(
                                        text = { Text(option) },
                                        onClick = {
                                            berRating = option
                                            berExpanded = false
                                        }
                                    )
                                }
                            }
                        }
                    }
                }

                // Property Type Dropdown
                Text(text = "Property Type:", fontSize = 12.sp, color = Color.DarkGray)
                ExposedDropdownMenuBox(
                    expanded = typeExpanded,
                    onExpandedChange = { typeExpanded = !typeExpanded }
                ) {
                    OutlinedTextField(
                        value = propertyType,
                        onValueChange = {},
                        readOnly = true,
                        shape = RoundedCornerShape(12.dp),
                        textStyle = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Medium),
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = typeExpanded) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .menuAnchor(),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = Color.White,
                            unfocusedContainerColor = Color.White,
                            focusedBorderColor = Color.Transparent,
                            unfocusedBorderColor = Color.Transparent
                        )
                    )
                    ExposedDropdownMenu(
                        expanded = typeExpanded,
                        onDismissRequest = { typeExpanded = false }
                    ) {
                        propertyTypes.forEach { option ->
                            DropdownMenuItem(
                                text = { Text(option) },
                                onClick = {
                                    propertyType = option
                                    typeExpanded = false
                                }
                            )
                        }
                    }
                }

                // Floor Area & Price Row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    // Floor Area
                    Column(modifier = Modifier.weight(1f)) {
                        Text(text = "Floor Area m²:", fontSize = 12.sp, color = Color.DarkGray)
                        OutlinedTextField(
                            value = floorArea,
                            onValueChange = { floorArea = it },
                            shape = RoundedCornerShape(12.dp),
                            textStyle = TextStyle(
                                fontSize = 20.sp,
                                fontWeight = FontWeight.Bold,
                                textAlign = TextAlign.Start
                            ),
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = Color.White,
                                unfocusedContainerColor = Color.White,
                                focusedBorderColor = Color.Transparent,
                                unfocusedBorderColor = Color.Transparent
                            )
                        )
                    }

                    // Price
                    Column(modifier = Modifier.weight(1f)) {
                        Text(text = "Price:", fontSize = 12.sp, color = Color.DarkGray)
                        OutlinedTextField(
                            value = price,
                            onValueChange = { price = it },
                            shape = RoundedCornerShape(12.dp),
                            textStyle = TextStyle(
                                fontSize = 20.sp,
                                fontWeight = FontWeight.Bold,
                                textAlign = TextAlign.Start
                            ),
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = Color.White,
                                unfocusedContainerColor = Color.White,
                                focusedBorderColor = Color.Transparent,
                                unfocusedBorderColor = Color.Transparent
                            )
                        )
                    }
                }

                Spacer(modifier = Modifier.height(8.dp))

                // Check Button with Network Logic
                Button(
                    onClick = {
                        coroutineScope.launch {
                            isLoading = true
                            apiResponseMessage = ""
                            val currentUser = FirebaseAuth.getInstance().currentUser

                            if (currentUser == null) {
                                apiResponseMessage = "Error: User not logged in"
                                isLoading = false
                                return@launch
                            }

                            currentUser.getIdToken(false)
                                .addOnSuccessListener { result ->
                                    val token = "Bearer ${result.token}"
                                    coroutineScope.launch {
                                        try {
                                            val request = PropertyRequest(
                                                county = county,
                                                sizeSqm = floorArea.toDoubleOrNull() ?: 0.0,
                                                bedrooms = bedrooms.toIntOrNull() ?: 0,
                                                propertyType = propertyType.lowercase(), // matches contract (house/apartment)
                                                berRating = berRating,
                                                askingPrice = price.replace(",", "").toDoubleOrNull() ?: 0.0
                                            )

                                            // 1. Create Property
                                            val propertyResponse = apiService.createProperty(token, request)

                                            // 2. Request Valuation (requires applicationId in body per contract)
                                            // Note: Ensure you have an active applicationId or pass a test ID here
                                            val valuationReq = ValuationRequest(applicationId = "app_456")
                                            apiService.requestValuation(token, propertyResponse.propertyId, valuationReq)

                                            apiResponseMessage = "Valuation requested successfully! ID: ${propertyResponse.propertyId}"
                                        } catch (e: Exception) {
                                            apiResponseMessage = "Failed: ${e.localizedMessage}"
                                        } finally {
                                            isLoading = false
                                        }
                                    }
                                }
                                .addOnFailureListener { e ->
                                    apiResponseMessage = "Auth Token Error: ${e.localizedMessage}"
                                    isLoading = false
                                }
                        }
                    },
                    shape = RectangleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = SlateBlue),
                    modifier = Modifier.align(Alignment.CenterHorizontally),
                    enabled = !isLoading
                ) {
                    if (isLoading) {
                        CircularProgressIndicator(modifier = Modifier.size(20.dp), color = Color.White)
                    } else {
                        Text("check", fontSize = 16.sp)
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(24.dp))

        Button(
            onClick = { /* Toggle or navigate to My Properties */ },
            shape = RectangleShape,
            colors = ButtonDefaults.buttonColors(containerColor = SlateBlue)
        ) {
            Text("my properties", fontSize = 16.sp, color = Color.White)
        }
    }
}