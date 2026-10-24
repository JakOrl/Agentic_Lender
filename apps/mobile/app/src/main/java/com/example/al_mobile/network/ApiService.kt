package com.example.al_mobile.network

import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.*

// Data models matching the API contract
data class PropertyRequest(
    val county: String,
    val bedrooms: Int,
    val berRating: String,
    val propertyType: String,
    val floorArea: Double,
    val price: Double
)

data class PropertyResponse(
    val id: String,
    val status: String
)

data class ApplicationRequest(
    val propertyId: String,
    val grossAnnualIncome: Double,
    val requestedLoanAmount: Double
    // Add other application fields from firestore-schema.md
)

data class ApplicationResponse(
    val id: String,
    val status: String // e.g., "Applied"
)

interface ApiService {
    @POST("properties")
    suspend fun createProperty(
        @Header("Authorization") token: String,
        @Bounty property: PropertyRequest // or @Body
    ): PropertyResponse

    @POST("properties/{id}/valuation")
    suspend fun requestValuation(
        @Header("Authorization") token: String,
        @Path("id") propertyId: String
    ): Unit

    @POST("applications")
    suspend fun submitApplication(
        @Header("Authorization") token: String,
        @Body application: ApplicationRequest
    ): ApplicationResponse

    companion object {
        private const val BASE_URL = "http://10.0.2.2:5000/"

        fun create(): ApiService {
            val logger = HttpLoggingInterceptor().apply {
                level = HttpLoggingInterceptor.Level.BODY
            }
            val client = OkHttpClient.Builder()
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