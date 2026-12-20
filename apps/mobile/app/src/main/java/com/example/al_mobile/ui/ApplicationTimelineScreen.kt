package com.example.al_mobile.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.al_mobile.network.ApiService
import com.example.al_mobile.network.describeError
import com.example.al_mobile.network.getBearerToken
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

// Set to true to show the example cards (useful for screenshots of the APR section)
private const val USE_DEMO_DATA = false

data class ApplicationSummary(
    val applicationId: String,
    val status: String,
    val requestedAmount: Double,
    val createdAt: String,
    val baseApr: Double? = null,
    val greenDiscount: Double? = null,
    val finalApr: Double? = null,
    val greenDiscountReason: String? = null
)


sealed interface ApplicationListUiState {
    object Loading : ApplicationListUiState
    data class Error(val message: String) : ApplicationListUiState
    data class Loaded(val applications: List<ApplicationSummary>) : ApplicationListUiState
}

private val demoApplications = ApplicationListUiState.Loaded(
    listOf(
        ApplicationSummary("app_900", "Applied", 240000.0, "2026-11-08T09:15:00Z"),
        ApplicationSummary(
            "app_789", "Underwriter_Approved", 350000.0, "2026-11-02T10:30:00Z",
            baseApr = 4.00, greenDiscount = 0.25, finalApr = 3.75
        ),
        ApplicationSummary("app_456", "AI_Deliberated", 280000.0, "2026-10-10T09:00:00Z"),
        ApplicationSummary(
            "app_123", "Funded", 190000.0, "2026-10-05T14:20:00Z",
            baseApr = 4.00, greenDiscount = 0.0, finalApr = 4.00
        )
    )
)

@Composable
fun ApplicationTimelineScreen(
    onApplicationClick: (String) -> Unit = {},
    onFeedbackClick: () -> Unit = {},
    onMessagesClick: (String) -> Unit = {}
) {
    var state by remember { mutableStateOf<ApplicationListUiState>(ApplicationListUiState.Loading) }
    val apiService = remember { ApiService.create() }

    // Runs each time the screen opens, so the list is always fresh
    LaunchedEffect(Unit) {
        if (USE_DEMO_DATA) {
            state = demoApplications
            return@LaunchedEffect
        }
        state = ApplicationListUiState.Loading
        state = try {
            val token = getBearerToken()
            val response = apiService.getApplications(token)
            ApplicationListUiState.Loaded(
                response.applications.map { item ->
                    var baseApr: Double? = null
                    var greenDiscount: Double? = null
                    var finalApr: Double? = null
                    var reason: String? = null
                    if (item.status == "Underwriter_Approved" || item.status == "Funded") {
                        try {
                            val detail = apiService.getApplication(token, item.applicationId)
                            baseApr = detail.baseApr
                            // Core sends the discount in basis points, 100 = 1%
                            greenDiscount = detail.discountBasisPoints?.let { it / 100.0 }
                            finalApr = detail.finalApr
                            reason = detail.greenDiscountReason
                        } catch (e: Exception) {
                            // Leave the rate empty; the card shows "Rate not available yet"
                        }
                    }
                    ApplicationSummary(
                        applicationId = item.applicationId,
                        status = item.status,
                        requestedAmount = item.requestedAmount,
                        createdAt = item.createdAt,
                        baseApr = baseApr,
                        greenDiscount = greenDiscount,
                        finalApr = finalApr,
                        greenDiscountReason = reason
                    )
                }
            )
        } catch (e: Exception) {
            ApplicationListUiState.Error(describeError(e))
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("My applications", style = MaterialTheme.typography.titleLarge)
            TextButton(onClick = onFeedbackClick) { Text("Support") }
        }
        Spacer(modifier = Modifier.height(16.dp))

        when (val currentState = state) {
            is ApplicationListUiState.Loading -> CircularProgressIndicator()
            is ApplicationListUiState.Error -> Text(currentState.message, color = MaterialTheme.colorScheme.error)
            is ApplicationListUiState.Loaded -> {
                if (currentState.applications.isEmpty()) {
                    Text("You have no applications yet.")
                } else {
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        items(currentState.applications) { application ->
                            ApplicationCard(application, onApplicationClick, onMessagesClick)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ApplicationCard(
    application: ApplicationSummary,
    onClick: (String) -> Unit,
    onMessagesClick: (String) -> Unit
) {
    Card(
        colors = CardDefaults.cardColors(containerColor = LightGreyCard, contentColor = Color.Black),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick(application.applicationId) }
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(formatEuro(application.requestedAmount), fontSize = 22.sp, fontWeight = FontWeight.Bold)
                Surface(color = statusColor(application.status), shape = RoundedCornerShape(8.dp)) {
                    // Shown exactly as Core sends it, so the status names match the schema
                    Text(
                        application.status,
                        color = Color.White,
                        fontSize = 12.sp,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }
            Text("Applied on ${formatDate(application.createdAt)}", fontSize = 14.sp)
            TextButton(onClick = { onMessagesClick(application.applicationId) }) { Text("Messages") }

            if (application.status == "Underwriter_Approved" || application.status == "Funded") {
                HorizontalDivider()
                AprSection(application)
            }
        }
    }
}

@Composable
private fun AprSection(application: ApplicationSummary) {
    val baseApr = application.baseApr
    val finalApr = application.finalApr
    val discount = application.greenDiscount ?: 0.0

    Text("Your rate", fontSize = 12.sp)
    if (baseApr == null || finalApr == null) {
        Text("Rate not available yet", fontSize = 14.sp)
    } else {
        Text("Base APR: ${formatPercent(baseApr)}", fontSize = 14.sp)
        if (discount > 0.0) {
            Text("Green discount: -${formatPercent(discount)}", fontSize = 14.sp)
        } else {
            Text("No green discount applied.", fontSize = 14.sp)
            application.greenDiscountReason?.let { Text(discountReasonText(it), fontSize = 12.sp) }
        }
        Text("Final APR: ${formatPercent(finalApr)}", fontSize = 16.sp, fontWeight = FontWeight.Bold)
    }
}

private fun discountReasonText(reason: String): String = when (reason) {
    "ber_not_eligible" -> "The property's BER rating is not eligible."
    "no_certificate" -> "No BER certificate provided."
    "not_confirmed" -> "The BER certificate has not been confirmed yet."
    else -> reason
}

private fun formatEuro(value: Double): String = "€" + String.format(Locale.US, "%,.0f", value)

private fun formatPercent(value: Double): String = String.format(Locale.US, "%.2f%%", value)

private fun formatDate(iso: String): String = try {
    DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)
        .withZone(ZoneId.systemDefault())
        .format(Instant.parse(iso))
} catch (e: Exception) {
    iso
}

// Red when declined, green when approved or funded, the normal colour for every other status
private fun statusColor(status: String): Color = when (status) {
    "Declined" -> Color(0xFFC62828)
    "Underwriter_Approved", "Funded" -> Color(0xFF2E7D32)
    else -> SlateBlue
}