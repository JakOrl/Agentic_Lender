package com.example.al_mobile.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.al_mobile.network.ApiService
import com.example.al_mobile.network.MessageItem
import com.example.al_mobile.network.SendMessageRequest
import com.example.al_mobile.network.describeError
import com.example.al_mobile.network.getBearerToken
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.delay

sealed interface MessagesUiState {
    object Loading : MessagesUiState
    data class Error(val message: String) : MessagesUiState
    data class Loaded(val messages: List<MessageItem>) : MessagesUiState
}

// MOB-06: the borrower's message thread with the assigned broker for one application
@Composable
fun MessagesScreen(applicationId: String?) {
    if (applicationId == null) {
        Column(modifier = Modifier.fillMaxSize().padding(24.dp)) {
            Text("Messages", style = MaterialTheme.typography.titleLarge)
            Spacer(modifier = Modifier.height(16.dp))
            Text("Choose an application in My applications first.")
        }
    } else {
        MessageThread(applicationId)
    }
}

@Composable
private fun MessageThread(applicationId: String) {
    var state by remember(applicationId) { mutableStateOf<MessagesUiState>(MessagesUiState.Loading) }
    var reloadCounter by remember { mutableStateOf(0) }
    var draft by rememberSaveable(applicationId) { mutableStateOf("") }
    var sendError by remember { mutableStateOf<String?>(null) }
    var isSending by remember { mutableStateOf(false) }

    val listState = rememberLazyListState()
    val coroutineScope = rememberCoroutineScope()
    val apiService = remember { ApiService.create() }

    // Loads the thread when the screen opens, and again after a send or a tap on Refresh
    LaunchedEffect(applicationId, reloadCounter) {
        if (state !is MessagesUiState.Loaded) state = MessagesUiState.Loading
        state = try {
            val token = getBearerToken()
            MessagesUiState.Loaded(apiService.getMessages(token, applicationId).messages)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            MessagesUiState.Error(describeError(e))
        }
    }

    // Scrolls to the newest message only when the number of messages changes
    val messageCount = (state as? MessagesUiState.Loaded)?.messages?.size ?: 0
    LaunchedEffect(messageCount) {
        if (messageCount > 0) listState.scrollToItem(messageCount - 1)
    }

    // Same 10 second auto-refresh as the web. Only runs while the thread is showing and
    // stops by itself when the screen is left. Skips a round while a message is being sent.
    LaunchedEffect(applicationId) {
        while (true) {
            delay(10_000)
            if (state is MessagesUiState.Loaded && !isSending) reloadCounter++
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .imePadding()
            .padding(24.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Messages", style = MaterialTheme.typography.titleLarge)
            TextButton(onClick = { reloadCounter++ }) { Text("Refresh") }
        }
        Text("Chat with your assigned broker about this application.", fontSize = 14.sp)
        Spacer(modifier = Modifier.height(12.dp))

        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            when (val current = state) {
                is MessagesUiState.Loading -> CircularProgressIndicator()
                is MessagesUiState.Error -> Column {
                    Text(current.message, color = MaterialTheme.colorScheme.error)
                    Spacer(modifier = Modifier.height(8.dp))
                    Button(
                        onClick = { reloadCounter++ },
                        shape = RectangleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = SlateBlue)
                    ) {
                        Text("Try again", color = Color.White)
                    }
                }
                is MessagesUiState.Loaded -> {
                    if (current.messages.isEmpty()) {
                        Text("No messages yet. Send the first one below.")
                    } else {
                        LazyColumn(
                            state = listState,
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            items(current.messages) { message -> MessageBubble(message) }
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(8.dp))
        sendError?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            OutlinedTextField(
                value = draft,
                onValueChange = {
                    draft = it
                    sendError = null
                },
                label = { Text("Message") },
                maxLines = 4,
                modifier = Modifier.weight(1f)
            )
            Spacer(modifier = Modifier.width(8.dp))
            Button(
                enabled = !isSending,
                shape = RectangleShape,
                colors = ButtonDefaults.buttonColors(containerColor = SlateBlue),
                onClick = {
                    val problem = validateMessageText(draft)
                    if (problem != null) {
                        sendError = problem
                        return@Button
                    }
                    isSending = true
                    coroutineScope.launch {
                        try {
                            val token = getBearerToken()
                            apiService.sendMessage(token, applicationId, SendMessageRequest(draft.trim()))
                            draft = ""
                            reloadCounter++
                        } catch (e: Exception) {
                            sendError = describeError(e)
                        } finally {
                            isSending = false
                        }
                    }
                }
            ) {
                Text(if (isSending) "..." else "Send", color = Color.White)
            }
        }
    }
}

@Composable
private fun MessageBubble(message: MessageItem) {
    val isMine = message.senderRole == "borrower"
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = if (isMine) Arrangement.End else Arrangement.Start
    ) {
        Card(
            colors = CardDefaults.cardColors(
                containerColor = if (isMine) SlateBlue else LightGreyCard,
                contentColor = if (isMine) Color.White else Color.Black
            ),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.widthIn(max = 280.dp)
        ) {
            Column(modifier = Modifier.padding(12.dp)) {
                Text(if (isMine) "You" else "Broker", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text(message.text)
                Text(formatMessageTime(message.createdAt), fontSize = 11.sp)
            }
        }
    }
}

private fun formatMessageTime(iso: String): String = try {
    DateTimeFormatter.ofPattern("d MMM, HH:mm", Locale.ENGLISH)
        .withZone(ZoneId.systemDefault())
        .format(Instant.parse(iso))
} catch (e: Exception) {
    iso
}