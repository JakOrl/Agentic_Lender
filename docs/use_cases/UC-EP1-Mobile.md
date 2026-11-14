# Use Case UC-EP1: Borrower Applies for a Mortgage in the Mobile App

| | |
|---|---|
| **Feature** | EP1 Mobile Borrower Journey |
| **Owner** | Luka Puskaric |
| **Stories covered** | MOB-01, MOB-02, MOB-03, MOB-04, MOB-05, GRN-02, GRN-05 |
| **Primary actor** | Borrower |
| **Other actors** | Firebase Auth (system), AL-Core (system), AI Engine (system, through Core) |
| **Wireframes** | `docs/wireframes/mobile/`: login screen, property checker, application form, valuation status, application timeline |

## Goal

A borrower creates an account, enters their property and loan details, sends the application for AI valuation, reads the valuation and recommendation, and tracks their applications.

## Preconditions

- The Firebase emulators, Core and the AI Engine are running on the PC.
- The app is running on an Android emulator on the same PC.

## Trigger

The borrower opens the app.

## Main flow

1. The borrower opens the login screen and enters an email and password, either to register or to log in. **(MOB-01)**
2. The app signs them in with Firebase Auth, then calls Core once so Core registers them as a borrower. **(MOB-01)**
3. The borrower opens the property checker and enters the county, floor area, bedrooms, property type, BER rating, asking price and, optionally, the BER certificate number. **(MOB-03, GRN-02)**
4. The app checks the values and sends the property to Core, which saves it and returns a `propertyId`. The app shows "Property saved" with an Apply button. **(MOB-03)**
5. The borrower taps Apply and enters their gross annual income, requested loan amount, existing debt, term in years and deposit. **(MOB-02)**
6. The app checks the values and sends the application to Core with the `propertyId` from step 4. Core saves it and returns the status `Applied`. **(MOB-02)**
7. The app shows "Status: Applied", a confirmation message and a View valuation button. **(MOB-02)**
8. The app asks Core to value the application, using the `applicationId` from step 6. Core returns the status `AI_Deliberated`. **(MOB-03)**
9. The borrower taps View valuation. The app reads the saved valuation and decision from Core and shows the estimated value and range, the AI recommendation with its reasoning, any conditions, and the note "A human underwriter makes the final decision." **(MOB-04)**
10. The borrower opens My applications. The app lists their applications from Core, newest first, each with the amount, the status and the date. Tapping one opens its valuation. **(MOB-05)**
11. For an application that is `Underwriter_Approved` or `Funded`, the card shows the base APR, the green discount and the final APR from Core, or says that no green discount applied. **(GRN-05)**
12. The borrower logs out. The app signs out of Firebase, clears the saved property and application, and returns to the login screen. **(MOB-01)**

## Alternative flows

| At step | Condition | What happens |
|---|---|---|
| 1 | Wrong password, or the email is already registered | Firebase rejects it and the app shows an error |
| 3, 5 | A field is missing, not a number (including Infinity or NaN), or out of range | The app shows a message and sends nothing |
| 3 | The certificate number has symbols or is longer than 30 characters | The app shows a message and sends nothing |
| 4, 6, 8, 9, 10 | The borrower isn't logged in | The app shows "User not logged in" or returns to the login screen, and sends nothing |
| 4, 6 | Core returns 400, 403 or 404 | The app shows Core's own error message |
| 5 | No property has been saved yet | The form says "Add a property first" and links to the property checker |
| 8 | The AI Engine is down | Core returns an error and the app shows Core's message. The application stays `Applied` |
| 9 | The application hasn't been valued yet, for example after step 8 failed | Core returns 404 and the app shows "Not valued yet" with a Request valuation button. The button checks that the application is still `Applied`, then asks Core to value that same application again. It never creates a new application |
| 9 | Loading the valuation fails for another reason | The app shows the error with a Try again button |
| 9 | No application has been chosen in this session | The app shows "Submit an application first" |
| 10 | The borrower has no applications | The app shows "You have no applications yet" |
| 11 | The application has no green discount | The card says "No green discount applied" |
| 4, 6, 8, 9, 10 | Core isn't running | The app shows "Could not reach the server" |
| 4, 6, 8, 9, 10 | A request takes longer than the limit (45 seconds to read, 60 for the whole call) | The app says the server took too long, and to check My applications before trying again |
| 12 | The borrower presses Back after logging out | The app doesn't return to a signed-in screen |

## Postconditions

- **Success:** the borrower has an account, a saved property, and an application that is `Applied`, or `AI_Deliberated` once valued, and can read the result and see their applications.
- **Failure:** the borrower sees an error message and nothing partial is saved. A failed valuation leaves the application `Applied` and can be requested again.

## Business rules

- The app talks only to Firebase Auth and Core. It never reads or writes the database directly.
- Field names match `shared/contracts/api-contract.md` exactly.
- Statuses are shown exactly as Core sends them (for example `AI_Deliberated`).
- The valuation screen never shows the full agent report, which is for staff. It always shows that a human underwriter makes the final decision.
- The app never works out the APR or the green discount itself. It only shows what Core returns.
- Each user sees only their own applications. Logging out clears the saved ids.
- The app never writes the login token, request bodies or response bodies to the log.
- A retry only values an application that is still `Applied`, so one application is never valued twice.

## Sprint 2 status

- Steps 1 to 10 and 12 work against Core running locally, including the retry in step 9. The AI Engine ran in fixture mode, so every value shown is a synthetic example and not a real model estimate.
- Step 11 works. For `Underwriter_Approved` and `Funded` applications the app reads `baseApr`, `discountBasisPoints`, `finalApr` and `greenDiscountReason` from `GET /applications/{id}` and shows them. It was checked with those fields entered by hand in the Firestore emulator, because no real underwriter approval was run through the app. The screenshots for TC-MOB-21 and 22 are marked as manual test data.
- The certificate number is sent as `berCertificateRef` and Core stores it. An empty certificate is stored as `null`. This was checked in the Firestore emulator (TC-MOB-18 and 20).
- Run on the emulator with screenshots: TC-MOB-06, 08, 09, 10, 11, 12, 13, 14, 18, 19, 20, 21, 22, 23, 24 and 25. Not yet run: TC-MOB-15, 16 and 17. TC-MOB-01 to 05 and 07 are from Sprint 1 and were not re-run for this status.
- Not tested against the real AI model, and the app does not use the role from `/me` yet, so a staff login can open the borrower screens.

## Automated tests

16 unit tests run from Android Studio with no emulator:

- `ApplicationInputValidationTest` (12 tests) checks the application form rules: blank, zero, negative, text and NaN values, amounts with commas, and the term limits of 1 and 40 years.
- `ApiErrorsTest` (4 tests) checks the messages for a timeout, an unreachable server, Core's own error text and a bare status code.

## Test cases

| ID | Story | Steps | Expected result |
|---|---|---|---|
| TC-MOB-01 | MOB-01 | Register with a new email and password | The user is logged in. A `users` record with role `borrower` appears in Firestore |
| TC-MOB-02 | MOB-01 | Log in as `borrower1@al.test` with the seed password from the Core README | The user is logged in |
| TC-MOB-03 | MOB-01 | Log in with a wrong password | An error is shown |
| TC-MOB-04 | MOB-03 | Fill in the property form with valid values and press "check" | The property is created in Core and appears in Firestore under `properties`, and "Property saved" is shown with an Apply button |
| TC-MOB-05 | MOB-03 | Press "check" with the floor area left empty | An error is shown and nothing is saved |
| TC-MOB-06 | MOB-02 | Submit the application form with valid values for the saved property | "Status: Applied" is shown and the application appears in Firestore |
| TC-MOB-07 | MOB-02 | Submit the application form with the deposit left empty | An error is shown and nothing is saved |
| TC-MOB-08 | MOB-03 | Submit a valid application with the AI Engine running | The status becomes `AI_Deliberated` |
| TC-MOB-09 | MOB-03 | Submit a valid application with the AI Engine stopped | An error from Core is shown. The application stays `Applied` |
| TC-MOB-10 | MOB-04 | Open View valuation for an `AI_Deliberated` application | The estimated value and range, the recommendation, the conditions and the note "A human underwriter makes the final decision." are shown |
| TC-MOB-11 | MOB-04 | Open the valuation of an application that is still `Applied` | "Not valued yet" is shown with a Request valuation button, and no error |
| TC-MOB-12 | MOB-04 | Log in and open the Valuation tab before choosing an application | "Submit an application first" is shown |
| TC-MOB-13 | MOB-04 | Stop Core and press "check", or open the valuation screen | "Could not reach the server" is shown |
| TC-MOB-14 | MOB-05 | Log in as `borrower1@al.test` and open My applications | Only that borrower's applications are listed, newest first, each with the amount, the status and the date |
| TC-MOB-15 | MOB-05 | Log in as `borrower2@al.test` and open My applications | Only borrower2's applications are listed, none of borrower1's |
| TC-MOB-16 | MOB-05 | Tap an application in the list | The valuation screen for that application opens |
| TC-MOB-17 | MOB-05 | Register a new account and open My applications | "You have no applications yet" is shown |
| TC-MOB-18 | GRN-02 | Enter `ABC12345` as the certificate number and press "check" | The property is saved and `berCertificateRef: "ABC12345"` appears on the property in Firestore |
| TC-MOB-19 | GRN-02 | Enter `ABC-123!` as the certificate number and press "check" | "Certificate number must be 1 to 30 letters or numbers" is shown and nothing is sent. No new property appears in Firestore |
| TC-MOB-20 | GRN-02 | Leave the certificate number empty and press "check" | The property is saved and `berCertificateRef` is `null` in Firestore |
| TC-MOB-21 | GRN-05 | Open My applications for an `Underwriter_Approved` application with `baseApr` 4.5, `discountBasisPoints` 25 and `finalApr` 4.25 (entered by hand in the emulator) | The card shows Base APR 4.50%, Green discount -0.25% and Final APR 4.25% |
| TC-MOB-22 | GRN-05 | Open My applications for an approved application with `discountBasisPoints` 0 and `finalApr` 4.5 (entered by hand in the emulator) | The card says "No green discount applied." and shows Final APR 4.50% |
| TC-MOB-23 | MOB-01 | Tap Log out, then press Back | The login screen is shown. The app doesn't return to a signed-in screen, and the Apply tab says to add a property first after logging in again |
| TC-MOB-24 | MOB-04 | Stop the AI Engine, submit a valid application, open View valuation, start the AI Engine, then tap Request valuation | The same application is valued and the screen shows the value, recommendation and conditions. My applications lists one application for it, now `AI_Deliberated`, and no second application is created |
| TC-MOB-25 | MOB-03 | Filter Logcat on `OkHttp`, then save a property and submit an application | Only the method, URL, status code and size are logged. No request or response bodies, and no `Authorization` or `Bearer` text appear |