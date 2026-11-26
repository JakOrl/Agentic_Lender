package com.example.al_mobile.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.al_mobile.network.ApiService
import com.example.al_mobile.network.FeedbackRequest
import com.example.al_mobile.network.describeError
import com.example.al_mobile.network.getBearerToken
import kotlinx.coroutines.launch

// MOB-08: the borrower sends a support request or feedback. Core stores it, nothing is read back.
@Composable
fun FeedbackScreen() {
    var category by rememberSaveable { mutableStateOf("support") }
    var message by rememberSaveable { mutableStateOf("") }
    var errorText by remember { mutableStateOf<String?>(null) }
    var isSending by remember { mutableStateOf(false) }
    var sent by remember { mutableStateOf(false) }

    val coroutineScope = rememberCoroutineScope()
    val apiService = remember { ApiService.create() }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp)
    ) {
        Text("Support and feedback", style = MaterialTheme.typography.titleLarge)
        Spacer(modifier = Modifier.height(16.dp))

        if (sent) {
            Card(
                colors = CardDefaults.cardColors(containerColor = LightGreyCard, contentColor = Color.Black),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("Message sent", fontWeight = FontWeight.Bold)
                    Spacer(modifier = Modifier.height(8.dp))
                    Text("We have received your message.")
                    Spacer(modifier = Modifier.height(12.dp))
                    Button(
                        onClick = { sent = false },
                        shape = RectangleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = SlateBlue)
                    ) {
                        Text("Send another message", color = Color.White)
                    }
                }
            }
        } else {
            Text("What is this about?")
            CategoryOption("Support request", selected = category == "support") { category = "support" }
            CategoryOption("Feedback", selected = category == "feedback") { category = "feedback" }
            Spacer(modifier = Modifier.height(12.dp))

            OutlinedTextField(
                value = message,
                onValueChange = {
                    message = it
                    errorText = null
                },
                label = { Text("Your message") },
                minLines = 4,
                maxLines = 8,
                isError = errorText != null,
                supportingText = { Text("${message.trim().length}/$MAX_MESSAGE_LENGTH") },
                modifier = Modifier.fillMaxWidth()
            )
            errorText?.let {
                Text(it, color = MaterialTheme.colorScheme.error)
            }
            Spacer(modifier = Modifier.height(12.dp))

            Button(
                enabled = !isSending,
                shape = RectangleShape,
                colors = ButtonDefaults.buttonColors(containerColor = SlateBlue),
                onClick = {
                    val problem = validateMessageText(message)
                    if (problem != null) {
                        errorText = problem
                        return@Button
                    }
                    isSending = true
                    coroutineScope.launch {
                        try {
                            val token = getBearerToken()
                            apiService.sendFeedback(token, FeedbackRequest(category, message.trim()))
                            message = ""
                            sent = true
                        } catch (e: Exception) {
                            errorText = describeError(e)
                        } finally {
                            isSending = false
                        }
                    }
                }
            ) {
                Text(if (isSending) "Sending..." else "Send", color = Color.White)
            }
        }
    }
}

@Composable
private fun CategoryOption(label: String, selected: Boolean, onSelect: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        RadioButton(selected = selected, onClick = onSelect)
        Text(label)
    }
}