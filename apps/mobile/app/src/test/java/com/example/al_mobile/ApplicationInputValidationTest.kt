package com.example.al_mobile

import com.example.al_mobile.ui.ApplicationInputResult
import com.example.al_mobile.ui.validateApplicationInput
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ApplicationInputValidationTest {

    // Valid values by default, so each test only changes the field it is about
    private fun validate(
        income: String = "65000",
        loanAmount: String = "280000",
        debt: String = "400",
        termYears: String = "30",
        deposit: String = "35000"
    ) = validateApplicationInput(income, loanAmount, debt, termYears, deposit)

    private fun assertInvalid(expectedMessage: String, result: ApplicationInputResult) {
        assertTrue("Expected Invalid but got $result", result is ApplicationInputResult.Invalid)
        assertEquals(expectedMessage, (result as ApplicationInputResult.Invalid).message)
    }

    private fun assertValid(result: ApplicationInputResult) {
        assertTrue("Expected Valid but got $result", result is ApplicationInputResult.Valid)
    }

    @Test
    fun validInput_isAcceptedAndParsed() {
        val result = validate()
        assertValid(result)
        val input = (result as ApplicationInputResult.Valid).input
        assertEquals(65000.0, input.grossAnnualIncome, 0.0)
        assertEquals(280000.0, input.requestedAmount, 0.0)
        assertEquals(400.0, input.existingDebt, 0.0)
        assertEquals(30, input.termYears)
        assertEquals(35000.0, input.deposit, 0.0)
    }

    @Test
    fun commasInAmounts_areAccepted() {
        val result = validate(income = "65,000")
        assertValid(result)
        assertEquals(65000.0, (result as ApplicationInputResult.Valid).input.grossAnnualIncome, 0.0)
    }

    @Test
    fun blankIncome_isRejected() {
        assertInvalid("Gross annual income must be a number above 0", validate(income = ""))
    }

    @Test
    fun zeroIncome_isRejected() {
        assertInvalid("Gross annual income must be a number above 0", validate(income = "0"))
    }

    @Test
    fun negativeLoanAmount_isRejected() {
        assertInvalid("Loan amount must be a number above 0", validate(loanAmount = "-5"))
    }

    @Test
    fun textInsteadOfNumber_isRejected() {
        assertInvalid("Gross annual income must be a number above 0", validate(income = "abc"))
    }

    @Test
    fun notANumberValue_isRejected() {
        assertInvalid("Gross annual income must be a number above 0", validate(income = "NaN"))
    }

    @Test
    fun zeroDebtAndZeroDeposit_areAccepted() {
        assertValid(validate(debt = "0", deposit = "0"))
    }

    @Test
    fun negativeDebt_isRejected() {
        assertInvalid("Existing debt must be a number, 0 or more", validate(debt = "-1"))
    }

    @Test
    fun termBoundaries_oneAndFortyAreAccepted() {
        assertValid(validate(termYears = "1"))
        assertValid(validate(termYears = "40"))
    }

    @Test
    fun termOutsideRange_isRejected() {
        val message = "Term must be a whole number of years, 1 to 40"
        assertInvalid(message, validate(termYears = "0"))
        assertInvalid(message, validate(termYears = "41"))
    }

    @Test
    fun decimalTerm_isRejected() {
        assertInvalid("Term must be a whole number of years, 1 to 40", validate(termYears = "2.5"))
    }
}