# Use Case UC-EP1: Borrower Applies for a Mortgage in the Mobile App

| | |
|---|---|
| **Feature** | EP1 Mobile Borrower Journey |
| **Owner** | Luka Puskaric |
| **Stories covered** | MOB-01, MOB-02, MOB-03 |
| **Primary actor** | Borrower |
| **Other actors** | Firebase Auth (system), AL-Core (system), AI Engine (system, through Core) |
| **Wireframes** | `docs/wireframes/mobile/`: login screen, property checker, application form |

## Goal

A borrower creates an account, enters their property and loan details, and sends the application for AI valuation.

## Preconditions

- The Firebase emulators, Core and the AI Engine are running on the PC.
- The app is running on an Android emulator on the same PC.

## Trigger

The borrower opens the app.

## Main flow

1. The borrower opens the login screen and enters an email and password, either to register or to log in. **(MOB-01)**
2. The app signs them in with Firebase Auth, then calls Core once so Core registers them as a borrower. **(MOB-01)**
3. The borrower opens the property checker and enters the county, floor area, bedrooms, property type, BER rating and asking price. **(MOB-03)**
4. The app sends the property to Core, which saves it and returns a `propertyId`. **(MOB-03)**
5. The borrower opens the application form and enters their gross annual income, requested loan amount, existing debt, term in years and deposit. **(MOB-02)**
6. The app sends the application to Core with the `propertyId` from step 4. Core saves it and returns the status `Applied`. **(MOB-02)**
7. The app shows "Status: Applied" and a confirmation message. **(MOB-02)**
8. The app asks Core to value the application, using the `applicationId` from step 6. Core returns the status `AI_Deliberated`. **(MOB-03)**

## Alternative flows

| At step | Condition | What happens |
|---|---|---|
| 1 | Wrong password, or the email is already registered | Firebase rejects it and the app shows an error |
| 3, 5 | A field is missing or not a number | The app shows an error, or Core returns 400 and the app shows Core's message |
| 4, 6, 8 | The borrower isn't logged in | The app shows "User not logged in" and sends nothing |
| 6 | The property doesn't exist or belongs to someone else | Core returns 404 or 403 and the app shows the error |
| 8 | The AI Engine is down | Core returns 502 and the app shows the error. The application stays `Applied` and can be sent again |
| 4, 6, 8 | Core isn't running | The app shows a connection error |

## Postconditions

- **Success:** the borrower has an account, a saved property, and an application that is `Applied`, or `AI_Deliberated` once valued.
- **Failure:** the borrower sees an error message and nothing partial is saved.

## Business rules

- The app talks only to Firebase Auth and Core. It never reads or writes the database directly.
- Field names match `shared/contracts/api-contract.md` exactly.
- Showing the valuation result on screen is Sprint 2 (MOB-04).

## Sprint 1 status

Steps 1 to 4 work. In steps 6 and 8 the app currently sends placeholder ids (`prop_123` and `app_456`) instead of the real ids from steps 4 and 6, so Core returns 404 for a real user. Passing the real ids between screens is carried into Sprint 2.

## Test cases

| ID | Story | Steps | Expected result |
|---|---|---|---|
| TC-MOB-01 | MOB-01 | Register with a new email and password | The user is logged in. A `users` record with role `borrower` appears in Firestore |
| TC-MOB-02 | MOB-01 | Log in as `borrower1@al.test` / `password123` | The user is logged in |
| TC-MOB-03 | MOB-01 | Log in with a wrong password | An error is shown |
| TC-MOB-04 | MOB-03 | Fill in the property form with valid values and press "check" | The property is created in Core and appears in Firestore under `properties` |
| TC-MOB-05 | MOB-03 | Press "check" with the floor area left empty | An error is shown and nothing is saved |
| TC-MOB-06 | MOB-02 | Submit the application form with valid values for an existing property | "Status: Applied" is shown and the application appears in Firestore |
| TC-MOB-07 | MOB-02 | Submit the application form with the deposit left empty | An error is shown and nothing is saved |
| TC-MOB-08 | MOB-03 | Request a valuation for an `Applied` application | The status becomes `AI_Deliberated` |
| TC-MOB-09 | MOB-03 | Request a valuation with the AI Engine stopped | An error is shown. The application stays `Applied` |

TC-MOB-06 and TC-MOB-08 fail until the placeholder ids are replaced (see Sprint 1 status).
