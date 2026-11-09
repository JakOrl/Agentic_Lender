package com.example.al_mobile.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.al_mobile.network.ApiService
import com.example.al_mobile.network.describeError
import com.example.al_mobile.network.getBearerToken
import retrofit2.HttpException
import java.util.Locale

// Set to true to show example values (useful for screenshots while the AI service is off)
private const val USE_DEMO_DATA = false

data class ValuationDetails(
    val estimatedValue: Double,
    val rangeLow: Double?,
    val rangeHigh: Double?,
    val recommendation: String,
    val reasoningSummary: String,
    val conditions: List<String>
)

sealed interface ValuationUiState {
    object Loading : ValuationUiState
    object NoApplication : ValuationUiState
    object NotValuedYet : ValuationUiState
    data class Error(val message: String) : ValuationUiState
    data class Valued(val details: ValuationDetails) : ValuationUiState
}

private val demoValuation = ValuationUiState.Valued(
    ValuationDetails(
        estimatedValue = 295000.0,
        rangeLow = 280000.0,
        rangeHigh = 310000.0,
        recommendation = "Conditionally_Approve",
        reasoningSummary = "Strong affordability; LTV slightly above target band.",
        conditions = listOf("Increase deposit by €5,000")
    )
)

@Composable
fun ValuationStatusScreen(applicationId: String?) {
    var state by remember { mutableStateOf<ValuationUiState>(ValuationUiState.Loading) }
    val apiService = remember { ApiService.create() }

    // Runs when the screen opens, and again if a different application is picked
    LaunchedEffect(applicationId) {
        if (USE_DEMO_DATA) {
            state = demoValuation
            return@LaunchedEffect
        }
        if (applicationId == null) {
            state = ValuationUiState.NoApplication
            return@LaunchedEffect
        }
        state = ValuationUiState.Loading
        state = try {
            val token = getBearerToken()
            val valuation = apiService.getValuation(token, applicationId)
            val decision = apiService.getDecision(token, applicationId)
            ValuationUiState.Valued(
                ValuationDetails(
                    estimatedValue = valuation.estimatedValue,
                    rangeLow = valuation.confidenceRange?.firstOrNull(),
                    rangeHigh = valuation.confidenceRange?.lastOrNull(),
                    recommendation = decision.decision,
                    reasoningSummary = decision.reasoningSummary ?: "",
                    conditions = decision.conditions?.map { it.description } ?: emptyList()
                )
            )
        } catch (e: HttpException) {
            // Core returns 404 until the application has been valued
            if (e.code() == 404) ValuationUiState.NotValuedYet else ValuationUiState.Error(describeError(e))
        } catch (e: Exception) {
            ValuationUiState.Error(describeError(e))
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("Valuation result", style = MaterialTheme.typography.titleLarge)

        when (val currentState = state) {
            is ValuationUiState.Loading -> CircularProgressIndicator()
            is ValuationUiState.NoApplication -> Text("Submit an application first.")
            is ValuationUiState.NotValuedYet -> Text("Not valued yet. Check back once your application has been reviewed.")
            is ValuationUiState.Error -> Text(currentState.message, color = MaterialTheme.colorScheme.error)
            is ValuationUiState.Valued -> ValuedContent(currentState.details)
        }
    }
}

@Composable
private fun ValuedContent(details: ValuationDetails) {
    InfoCard {
        Text("Estimated value", fontSize = 12.sp)
        Text(formatEuro(details.estimatedValue), fontSize = 32.sp, fontWeight = FontWeight.Bold)
        if (details.rangeLow != null && details.rangeHigh != null) {
            Text(
                "Likely range: ${formatEuro(details.rangeLow)} to ${formatEuro(details.rangeHigh)}",
                fontSize = 14.sp
            )
        }
    }

    InfoCard {
        Text("AI recommendation", fontSize = 12.sp)
        Text(details.recommendation.replace("_", " "), fontSize = 22.sp, fontWeight = FontWeight.Bold)
        if (details.reasoningSummary.isNotBlank()) {
            Text(details.reasoningSummary, fontSize = 14.sp)
        }
    }

    InfoCard {
        Text("Conditions", fontSize = 12.sp)
        if (details.conditions.isEmpty()) {
            Text("No conditions", fontSize = 14.sp)
        } else {
            details.conditions.forEach { condition -> Text("• $condition", fontSize = 14.sp) }
        }
    }

    Card(
        colors = CardDefaults.cardColors(containerColor = SlateBlue, contentColor = Color.White),
        modifier = Modifier.fillMaxWidth()
    ) {
        Text(
            "A human underwriter makes the final decision.",
            modifier = Modifier.padding(16.dp),
            fontWeight = FontWeight.Medium
        )
    }
}

@Composable
private fun InfoCard(content: @Composable ColumnScope.() -> Unit) {
    Card(
        colors = CardDefaults.cardColors(containerColor = LightGreyCard, contentColor = Color.Black),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
            content = content
        )
    }
}

private fun formatEuro(value: Double): String = "€" + String.format(Locale.US, "%,.0f", value)