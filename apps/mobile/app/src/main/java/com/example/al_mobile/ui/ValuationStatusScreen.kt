package com.example.al_mobile.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.util.Locale

data class ValuationDetails(
    val estimatedValue: Double,
    val rangeLow: Double,
    val rangeHigh: Double,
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

// Fake data until the read routes from Core are connected
private val fakeValuation = ValuationUiState.Valued(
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
fun ValuationStatusScreen(state: ValuationUiState = fakeValuation) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("Valuation result", style = MaterialTheme.typography.titleLarge)

        when (state) {
            is ValuationUiState.Loading -> CircularProgressIndicator()
            is ValuationUiState.NoApplication -> Text("Submit an application first.")
            is ValuationUiState.NotValuedYet -> Text("Not valued yet. Check back once your application has been reviewed.")
            is ValuationUiState.Error -> Text(state.message, color = MaterialTheme.colorScheme.error)
            is ValuationUiState.Valued -> ValuedContent(state.details)
        }
    }
}

@Composable
private fun ValuedContent(details: ValuationDetails) {
    InfoCard {
        Text("Estimated value", fontSize = 12.sp)
        Text(formatEuro(details.estimatedValue), fontSize = 32.sp, fontWeight = FontWeight.Bold)
        Text("Likely range: ${formatEuro(details.rangeLow)} to ${formatEuro(details.rangeHigh)}", fontSize = 14.sp)
    }

    InfoCard {
        Text("AI recommendation", fontSize = 12.sp)
        Text(details.recommendation.replace("_", " "), fontSize = 22.sp, fontWeight = FontWeight.Bold)
        Text(details.reasoningSummary, fontSize = 14.sp)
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