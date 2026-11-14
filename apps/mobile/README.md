# AL-Mobile

The Android app for borrowers, written in Kotlin with Jetpack Compose. The app only talks to Core, and uses Firebase Auth for sign up and log in. It never reads the database directly and never calls the AI service itself.

Owner: Luka

## Files and folders

All source paths are under `app/src/main/java/com/example/al_mobile/`.

| Path | What it does |
|---|---|
| `MainActivity.kt` | Starts the app and points Firebase Auth at the emulator. Holds the login state and the saved property and application ids, and owns the bottom bar, the shared snackbar, log out and the navigation between screens. |
| `FormValidation.kt` | The input checks for the property and application forms (numbers must be finite and in range, required fields). Kept separate so it can be unit tested. |
| `network/ApiService.kt` | The Retrofit client for Core. Defines the request and response classes and the routes: `GET /me`, `POST /properties`, `POST /applications`, `GET /applications`, `GET /applications/{id}`, `POST /properties/{id}/valuation`, `GET /applications/{id}/valuation` and `GET /applications/{id}/decision`. Core is at `http://10.0.2.2:5000/`. Timeouts: connect 10 s, read 45 s, write 15 s, whole call 60 s. Logging is BASIC level with the `Authorization` header redacted, so tokens and request bodies are not written to Logcat. |
| `network/ApiErrors.kt` | `describeError` turns a failed call into a message for the screen: Core's own `{ "error": "..." }` text, a timeout message, or "Could not reach the server". |
| `network/AuthToken.kt` | `getBearerToken()` gets the current Firebase ID token that is sent to Core as `Authorization: Bearer`. |
| `ui/LoginScreen.kt` | Log in and sign up with Firebase Auth, then calls `GET /me` so Core creates the borrower record. |
| `ui/PropertyCheckerScreen.kt` | The property form, including the optional BER certificate field (GRN-02). Checks the input, creates the property in Core, and shows a snackbar with an Apply button. Has the Log out button. |
| `ui/ApplicationFormScreen.kt` | The loan and affordability form. Checks the input, submits the application, then requests the valuation. |
| `ui/ValuationStatusScreen.kt` | Valuation and AI recommendation screen (MOB-04). Loads the valuation and decision for the current application. Shows loading, no application, not valued yet (with a Request valuation button), error (with Try again) and the valued result. The retry only calls Core if the application is still `Applied`. It always states that a human underwriter makes the final decision. |
| `ui/ApplicationTimelineScreen.kt` | The list of the borrower's applications and their status (MOB-05), loaded from `GET /applications`. Includes the APR breakdown section (GRN-05). For approved and funded applications it also calls `GET /applications/{id}` to read the APR fields. |
| `ui/theme/Color.kt`, `Theme.kt`, `Type.kt` | The Compose theme. The shared colours and font from the web portal are not applied yet. |

Other files:

| Path | What it does |
|---|---|
| `app/src/main/AndroidManifest.xml` | Declares the app, the `INTERNET` permission and the network security config. |
| `app/src/main/res/xml/network_security_config.xml` | Allows plain `http` to `10.0.2.2` only. That is the address the emulator uses to reach the PC. |
| `app/src/main/res/` | Icons, the house logo and the Android backup rules. |
| `app/build.gradle.kts` | The app's libraries: Compose, Navigation, Firebase Auth, Retrofit with Gson, and the OkHttp logger. There is no Firestore. |
| `build.gradle.kts` | Plugin versions for the whole project, including the Google services plugin. |
| `settings.gradle.kts`, `gradle.properties`, `gradle/`, `gradlew`, `gradlew.bat` | Gradle settings, the version catalog and the Gradle wrapper. |
| `google-services.json` | Firebase settings for the `al-agentic-lender` project. The app uses it only to reach the Auth emulator. |
| `app/src/test/.../ApplicationInputValidationTest.kt` | 12 unit tests for the form checks in `FormValidation.kt`. |
| `app/src/test/.../ApiErrorsTest.kt` | 4 unit tests for `describeError` (Core error text, timeout, no connection). |
| `app/src/androidTest` | Android Studio's example instrumented test. Not replaced yet. |
| `.gitignore` | Keeps `.idea`, `build` and `local.properties` out of Git. |

## Run it

1. Start the Firebase emulators from the `firebase` folder: `firebase emulators:start`
2. In `services/core`, run `npm run seed`, then `npm run dev`. Core runs on port 5000.
3. Start the AI service on port 5001 (needed for a successful valuation). With `AI_MODE=fixture` the result is synthetic and Core marks it `synthetic_fixture`.
4. Open `apps/mobile` in Android Studio, let Gradle sync, and run the app on the Pixel 9 emulator.
5. Log in as `borrower1@al.test` with the seed password from the Core README.

If the valuation call fails, the application stays `Applied` and the app shows the error Core returns. Use Try again or Request valuation on the valuation screen.

On Windows, `npm run dev` (nodemon) can leave Node running on port 5000 after Ctrl+C. Find it with `netstat -ano | findstr :5000` and stop it with `taskkill /PID <number> /F`.

Run the unit tests with `./gradlew testDebugUnitTest` or from Android Studio (right-click `app/src/test`).

## Status

| Story | State |
|---|---|
| MOB-01 sign up and log in | Done. Firebase Auth, then `GET /me`. Log out added. |
| MOB-02 application form | Done. Checks the input and submits to Core. |
| MOB-03 property form | Done. Creates the property, and the valuation is requested after the application. |
| MOB-04 valuation and AI recommendation | Done. Verified on the emulator against Core and the AI service in fixture mode, including retry and Core switched off. |
| MOB-05 my applications | Done. Real `GET /applications`. |
| GRN-02 BER certificate field | Done. The field is sent to Core as `berCertificateRef` and Core stores it with `berRating`. Checked in the Firestore emulator. |
| GRN-05 APR breakdown | Done. For `Underwriter_Approved` and `Funded` applications the card shows the base APR, the discount and the final APR from `GET /applications/{id}`, or "No green discount applied" with Core's reason. Checked with test data entered by hand in the Firestore emulator. It has not been run through a real underwriter approval yet. |

Test cases and the use case are in `docs/use_cases/UC-EP1-Mobile.md`. Wireframes are in `docs/wireframes/mobile/`.

## Known gaps

- Tested against the AI service in fixture mode only. The real model run has not been done from the app.
- The stored certificate reference is not used in a valuation yet.
- The APR breakdown was tested with data entered by hand in the emulator. A full run with a real underwriter approval and mint is still to do.
- The APR is read from the application, not from `GET /applications/{id}/loan-note`. Both hold the same values once the note is minted.
- The role from `GET /me` is not used by the app yet.
- The server address is fixed to `10.0.2.2:5000`. It is not configurable.
- The shared colours and font are not applied.
- The lists do not refresh on pull down. Reopen the screen to reload.
- `minSdk` is 35, which is high for real devices.
- The example instrumented test in `androidTest` is not replaced.
- Some test cases (TC-MOB-15 to 22) are not run yet. See the use case file.