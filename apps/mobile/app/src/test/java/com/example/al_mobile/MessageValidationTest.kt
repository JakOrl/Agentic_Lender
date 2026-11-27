package com.example.al_mobile

import com.example.al_mobile.ui.MAX_MESSAGE_LENGTH
import com.example.al_mobile.ui.validateMessageText
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class MessageValidationTest {

    @Test
    fun normalText_isAccepted() {
        assertNull(validateMessageText("I can't see my valuation."))
    }

    @Test
    fun emptyText_isRejected() {
        assertEquals("Message can't be empty", validateMessageText(""))
    }

    @Test
    fun onlySpaces_isRejected() {
        assertEquals("Message can't be empty", validateMessageText("   \n  "))
    }

    @Test
    fun textAtTheLimit_isAccepted() {
        assertNull(validateMessageText("a".repeat(MAX_MESSAGE_LENGTH)))
    }

    @Test
    fun textOverTheLimit_isRejected() {
        assertEquals(
            "Message must be 1000 characters or fewer",
            validateMessageText("a".repeat(MAX_MESSAGE_LENGTH + 1))
        )
    }

    @Test
    fun spacesAroundTheText_doNotCountTowardsTheLimit() {
        // Core trims the text before it checks the length, so the app does the same
        assertNull(validateMessageText("  " + "a".repeat(MAX_MESSAGE_LENGTH) + "  "))
    }
}