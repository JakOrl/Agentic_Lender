package com.example.al_mobile.network

import com.google.firebase.auth.FirebaseAuth
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlin.coroutines.suspendCoroutine

// Gets the Firebase login token as "Bearer <token>", ready for the Authorization header
suspend fun getBearerToken(): String = suspendCoroutine { continuation ->
    val user = FirebaseAuth.getInstance().currentUser
    if (user == null) {
        continuation.resumeWithException(IllegalStateException("User not logged in"))
    } else {
        user.getIdToken(false)
            .addOnSuccessListener { continuation.resume("Bearer ${it.token}") }
            .addOnFailureListener { continuation.resumeWithException(it) }
    }
}