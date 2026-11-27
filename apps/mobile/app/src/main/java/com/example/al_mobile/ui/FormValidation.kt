package com.example.al_mobile.ui

data class ValidApplicationInput(
    val grossAnnualIncome: Double,
    val requestedAmount: Double,
    val existingDebt: Double,
    val termYears: Int,
    val deposit: Double
)

sealed interface ApplicationInputResult {
    data class Valid(val input: ValidApplicationInput) : ApplicationInputResult
    data class Invalid(val message: String) : ApplicationInputResult
}

// Turns "65,000" into 65000.0, and returns null for anything that is not a normal number
private fun parseMoney(text: String): Double? =
    text.replace(",", "").trim().toDoubleOrNull()?.takeIf { it.isFinite() }

private fun invalid(message: String) = ApplicationInputResult.Invalid(message)

fun validateApplicationInput(
    grossAnnualIncome: String,
    requestedAmount: String,
    existingDebt: String,
    termYears: String,
    deposit: String
): ApplicationInputResult {
    val income = parseMoney(grossAnnualIncome)
    val loanAmount = parseMoney(requestedAmount)
    val debt = parseMoney(existingDebt)
    val years = termYears.trim().toIntOrNull()
    val depositAmount = parseMoney(deposit)

    if (income == null || income <= 0.0) return invalid("Gross annual income must be a number above 0")
    if (loanAmount == null || loanAmount <= 0.0) return invalid("Loan amount must be a number above 0")
    if (debt == null || debt < 0.0) return invalid("Existing debt must be a number, 0 or more")
    if (years == null || years < 1 || years > 40) return invalid("Term must be a whole number of years, 1 to 40")
    if (depositAmount == null || depositAmount < 0.0) return invalid("Deposit must be a number, 0 or more")

    return ApplicationInputResult.Valid(
        ValidApplicationInput(income, loanAmount, debt, years, depositAmount)
    )
}

// Core limits support, feedback and chat messages to 1000 characters after trimming
const val MAX_MESSAGE_LENGTH = 1000

// Returns a message to show on screen, or null when the text is fine to send
fun validateMessageText(text: String): String? {
    val trimmed = text.trim()
    if (trimmed.isEmpty()) return "Message can't be empty"
    if (trimmed.length > MAX_MESSAGE_LENGTH) return "Message must be $MAX_MESSAGE_LENGTH characters or fewer"
    return null
}