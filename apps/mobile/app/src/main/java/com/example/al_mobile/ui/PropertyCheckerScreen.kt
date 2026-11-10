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
import com.example.al_mobile.network.describeError
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.launch

val SlateBlue = Color(0xFF667F91)
val LightGreyCard = Color(0xFFE2E2E2)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PropertyCheckerScreen(
    navController: NavController,
    snackbarHostState: SnackbarHostState,
    onPropertyCreated: (String) -> Unit,
    onApplyClicked: () -> Unit,
    onLogoutClicked: () -> Unit
) {
    // Form field states
    var county by remember { mutableStateOf("Cork") }
    var bedrooms by remember { mutableStateOf("3") }
    var berRating by remember { mutableStateOf("B2") }
    var berCertificateRef by remember { mutableStateOf("") }
    var propertyType by remember { mutableStateOf("Detached") }
    var floorArea by remember { mutableStateOf("95") }
    var price by remember { mutableStateOf("150,000") }

    // Dropdown expanded states & options
    var countyExpanded by remember { mutableStateOf(false) }
    val counties = listOf("Cork", "Dublin", "Galway", "Limerick", "Waterford")

    var berExpanded by remember { mutableStateOf(false) }
    val berOptions = listOf(
        "A1", "A2", "A3", "B1", "B2", "B3", "C1", "C2", "C3",
        "D1", "D2", "E1", "E2", "F", "G"
    )

    var typeExpanded by remember { mutableStateOf(false) }
    val propertyTypes = listOf("Detached", "Semi-Detached", "Terraced", "Apartment")

    // API
    val coroutineScope = rememberCoroutineScope()
    val apiService = remember { ApiService.create() }
    var isLoading by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(end = 8.dp),
            horizontalArrangement = Arrangement.End
        ) {
            TextButton(onClick = onLogoutClicked) {
                Text("Log out")
            }
        }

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

                // BER certificate number (optional, GRN-02)
                Text(text = "BER certificate number (optional):", fontSize = 12.sp, color = Color.DarkGray)
                OutlinedTextField(
                    value = berCertificateRef,
                    onValueChange = { berCertificateRef = it },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    textStyle = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Medium),
                    modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = Color.White,
                        unfocusedContainerColor = Color.White,
                        focusedBorderColor = Color.Transparent,
                        unfocusedBorderColor = Color.Transparent
                    )
                )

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
                            // Check the input before sending anything to Core
                            val sizeSqm = floorArea.trim().toDoubleOrNull()
                            val bedroomCount = bedrooms.trim().toIntOrNull()
                            val askingPrice = price.replace(",", "").trim().toDoubleOrNull()
                            val certificateRef = berCertificateRef.trim()

                            if (sizeSqm == null || sizeSqm <= 0.0) {
                                snackbarHostState.showSnackbar("Floor area must be a number above 0")
                                return@launch
                            }
                            if (bedroomCount == null || bedroomCount < 0) {
                                snackbarHostState.showSnackbar("Bedrooms must be a whole number, 0 or more")
                                return@launch
                            }
                            if (askingPrice == null || askingPrice <= 0.0) {
                                snackbarHostState.showSnackbar("Price must be a number above 0")
                                return@launch
                            }
                            if (certificateRef.isNotEmpty() && !certificateRef.matches(Regex("^[A-Za-z0-9]{1,30}$"))) {
                                snackbarHostState.showSnackbar("Certificate number must be 1 to 30 letters or numbers")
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
                                        var savedPropertyId: String? = null
                                        var errorText = ""
                                        try {
                                            val request = PropertyRequest(
                                                county = county,
                                                sizeSqm = sizeSqm,
                                                bedrooms = bedroomCount,
                                                propertyType = if (propertyType == "Apartment") "apartment" else "house",
                                                berRating = berRating,
                                                askingPrice = askingPrice,
                                                berCertificateRef = certificateRef.ifEmpty { null }
                                            )
                                            savedPropertyId = apiService.createProperty(token, request).propertyId
                                        } catch (e: Exception) {
                                            errorText = describeError(e)
                                        }

                                        // Stop the spinner before the snackbar, because showSnackbar waits until it is dismissed
                                        isLoading = false

                                        if (savedPropertyId != null) {
                                            onPropertyCreated(savedPropertyId)
                                            val snackbarResult = snackbarHostState.showSnackbar(
                                                message = "Property saved",
                                                actionLabel = "Apply",
                                                duration = SnackbarDuration.Long
                                            )
                                            if (snackbarResult == SnackbarResult.ActionPerformed) {
                                                onApplyClicked()
                                            }
                                        } else {
                                            snackbarHostState.showSnackbar(errorText)
                                        }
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