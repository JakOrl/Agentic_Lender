package com.example.al_mobile.network

import com.google.gson.Gson
import retrofit2.HttpException
import java.io.IOException

data class ErrorResponse(val error: String?)

// Turns any failure from a Core call into a message that is safe to show on screen
fun describeError(e: Exception): String {
    if (e is HttpException) {
        val body = try {
            e.response()?.errorBody()?.string()
        } catch (ioException: IOException) {
            null
        }
        val coreMessage = try {
            Gson().fromJson(body, ErrorResponse::class.java)?.error
        } catch (parseException: Exception) {
            null
        }
        return coreMessage ?: "Server error (${e.code()})"
    }
    if (e is IOException) return "Could not reach the server"
    return e.localizedMessage ?: "Something went wrong"
}