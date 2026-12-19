package com.example.al_mobile.network

import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.*
import java.util.concurrent.TimeUnit

data class PropertyRequest(
    val county: String,
    val sizeSqm: Double,
    val bedrooms: Int,
    val propertyType: String,
    val berRating: String,
    val askingPrice: Double,
    val berCertificateRef: String? = null
)

data class PropertyResponse(
    val propertyId: String,
    val borrowerId: String,
    val county: String,
    val sizeSqm: Double,
    val bedrooms: Int,
    val propertyType: String,
    val berRating: String,
    val askingPrice: Double
)

data class ValuationRequest(
    val applicationId: String
)

data class ValuationResponse(
    val applicationId: String,
    val status: String
)

data class ApplicationRequest(
    val propertyId: String,
    val requestedAmount: Double,
    val termYears: Int,
    val grossAnnualIncome: Double,
    val existingDebt: Double,
    val deposit: Double
)

data class ApplicationResponse(
    val applicationId: String,
    val status: String,
    val createdAt: String
)

data class MeResponse(val uid: String, val role: String, val email: String)

data class ApplicationListItem(
    val applicationId: String,
    val status: String,
    val requestedAmount: Double,
    val createdAt: String
)

data class ApplicationListResponse(val applications: List<ApplicationListItem>)

data class SavedValuationResponse(
    val estimatedValue: Double,
    val confidenceRange: List<Double>?,
    val modelVersion: String?
)

data class DecisionCondition(val type: String?, val description: String)

data class DecisionResponse(
    val decision: String,
    val reasoningSummary: String?,
    val conditions: List<DecisionCondition>?
)

data class ApplicationDetailResponse(
    val applicationId: String,
    val propertyId: String,
    val status: String,
    val baseApr: Double? = null,
    val discountBasisPoints: Double? = null,
    val finalApr: Double? = null,
    val greenDiscountReason: String? = null
)

data class FeedbackRequest(val category: String, val message: String)

data class FeedbackResponse(val feedbackId: String, val createdAt: String)

data class MessageItem(
    val messageId: String,
    val applicationId: String,
    val senderId: String,
    val senderRole: String,
    val text: String,
    val createdAt: String
)

data class MessagesResponse(val messages: List<MessageItem>)

data class SendMessageRequest(val text: String)

interface ApiService {
    @POST("properties")
    suspend fun createProperty(
        @Header("Authorization") token: String,
        @Body property: PropertyRequest
    ): PropertyResponse

    @POST("properties/{id}/valuation")
    suspend fun requestValuation(
        @Header("Authorization") token: String,
        @Path("id") propertyId: String,
        @Body body: ValuationRequest
    ): ValuationResponse

    @POST("applications")
    suspend fun submitApplication(
        @Header("Authorization") token: String,
        @Body application: ApplicationRequest
    ): ApplicationResponse

    @GET("me")
    suspend fun getMe(@Header("Authorization") token: String): MeResponse

    @GET("applications")
    suspend fun getApplications(@Header("Authorization") token: String): ApplicationListResponse

    @POST("feedback")
    suspend fun sendFeedback(
        @Header("Authorization") token: String,
        @Body body: FeedbackRequest
    ): FeedbackResponse

    @GET("applications/{id}/messages")
    suspend fun getMessages(
        @Header("Authorization") token: String,
        @Path("id") applicationId: String
    ): MessagesResponse

    @POST("applications/{id}/messages")
    suspend fun sendMessage(
        @Header("Authorization") token: String,
        @Path("id") applicationId: String,
        @Body body: SendMessageRequest
    ): MessageItem

    @GET("applications/{id}/valuation")
    suspend fun getValuation(
        @Header("Authorization") token: String,
        @Path("id") applicationId: String
    ): SavedValuationResponse

    @GET("applications/{id}/decision")
    suspend fun getDecision(
        @Header("Authorization") token: String,
        @Path("id") applicationId: String
    ): DecisionResponse

    @GET("applications/{id}")
    suspend fun getApplication(
        @Header("Authorization") token: String,
        @Path("id") applicationId: String
    ): ApplicationDetailResponse

    companion object {
        private const val BASE_URL = "https://agentic-lender.onrender.com/"

        fun create(): ApiService {
            val logger = HttpLoggingInterceptor().apply {
                // BASIC logs only the method, URL and status. It no longer prints request bodies or tokens
                level = HttpLoggingInterceptor.Level.BASIC
                redactHeader("Authorization")
            }
            val client = OkHttpClient.Builder()
                .connectTimeout(10, TimeUnit.SECONDS)
                .readTimeout(45, TimeUnit.SECONDS)
                .writeTimeout(15, TimeUnit.SECONDS)
                .callTimeout(60, TimeUnit.SECONDS)
                .addInterceptor(logger)
                .build()

            return Retrofit.Builder()
                .baseUrl(BASE_URL)
                .client(client)
                .addConverterFactory(GsonConverterFactory.create())
                .build()
                .create(ApiService::class.java)
        }
    }
}