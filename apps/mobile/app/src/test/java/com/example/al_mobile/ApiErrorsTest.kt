package com.example.al_mobile

import com.example.al_mobile.network.describeError
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertEquals
import org.junit.Test
import retrofit2.HttpException
import retrofit2.Response
import java.io.IOException
import java.net.SocketTimeoutException

class ApiErrorsTest {

    private fun httpError(code: Int, body: String) = HttpException(
        Response.error<Any>(code, body.toResponseBody("application/json".toMediaType()))
    )

    @Test
    fun timeout_showsTimeoutMessage() {
        assertEquals(
            "The server took too long to answer. Check My applications before trying again.",
            describeError(SocketTimeoutException("timeout"))
        )
    }

    @Test
    fun unreachableServer_showsCouldNotReach() {
        assertEquals("Could not reach the server", describeError(IOException("Failed to connect")))
    }

    @Test
    fun coreErrorBody_isShownAsIs() {
        assertEquals(
            "berRating is not a valid BER rating",
            describeError(httpError(400, "{\"error\":\"berRating is not a valid BER rating\"}"))
        )
    }

    @Test
    fun errorWithoutBody_showsStatusCode() {
        assertEquals("Server error (502)", describeError(httpError(502, "")))
    }
}