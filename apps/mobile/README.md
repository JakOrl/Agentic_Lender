# AL-Mobile

The Android app for borrowers, written in Kotlin with Jetpack Compose. The app only talks to Core, and uses Firebase Auth for sign up and log in. It never reads the database directly and never calls the AI service itself.

Owner: Luka

## Files and folders

All source paths are under `app/src/main/java/com/example/al_mobile/`.

| Path | What it does |
|---|---|
| `MainActivity.kt` | Starts the app. Holds the login state and the saved property and application ids, and owns the bottom bar, the shared snackbar, log out and the navigation between screens. |
| `FormValidation.kt` | The input checks for the property and application forms (numbers must be finite and in range, required fields) and the message text check (1 to 1000 characters after trimming, the same rule as Core). Kept separate so it can be unit tested. |
| `network/ApiService.kt` | The Retrofit client for Core. Defines the request and response classes and the routes: `GET /me`, `POST /properties`, `POST /applications`, `GET /applications`, `GET /applications/{id}`, `POST /properties/{id}/valuation`, `GET /applications/{id}/valuation`, `GET /applications/{id}/decision`, `POST /feedback`, `GET /applications/{id}/messages` and `POST /applications/{id}/messages`. `BASE_URL` is the live Core on Render, `https://agentic-lender.onrender.com/`. To run against a local Core, set it to `http://10.0.2.2:5000/`. Timeouts: connect 10 s, read 45 s, write 15 s, whole call 60 s. Logging is BASIC level with the `Authorization` header redacted, so tokens and request bodies are not written to Logcat. |
| `network/ApiErrors.kt` | `describeError` turns a failed call into a message for the screen: Core's own `{ "error": "..." }` text, a timeout message, or "Could not reach the server". |
| `network/AuthToken.kt` | `getBearerToken()` gets the current Firebase ID token that is sent to Core as `Authorization: Bearer`. |
| `ui/LoginScreen.kt` | Log in and sign up with Firebase Auth, then calls `GET /me` so Core creates the borrower record. |
| `ui/PropertyCheckerScreen.kt` | The property form, including the optional BER certificate field (GRN-02). Checks the input, creates the property in Core, and shows a snackbar with an Apply button. Has the Log out button. |
| `ui/ApplicationFormScreen.kt` | The loan and affordability form. Checks the input, submits the application, then requests the valuation. |
| `ui/ValuationStatusScreen.kt` | Valuation and AI recommendation screen (MOB-04). Loads the valuation and decision for the current application. Shows loading, no application, not valued yet (with a Request valuation button), error (with Try again) and the valued result. The retry only calls Core if the application is still `Applied`. It always states that a human underwriter makes the final decision. |
| `ui/ApplicationTimelineScreen.kt` | The list of the borrower's applications and their status (MOB-05), loaded from `GET /applications`. Includes the APR breakdown section (GRN-05). For approved and funded applications it also calls `GET /applications/{id}` to read the APR fields. Each card has a Messages button, and the header has a Support button. |
| `ui/MessagesScreen.kt` | The message thread with the assigned broker for one application (MOB-06). Loads `GET /applications/{id}/messages` when it opens and when Refresh is tapped, shows the borrower's messages on the right and the broker's on the left, and sends with `POST /applications/{id}/messages`. It also checks for new messages every 10 seconds while the thread is open, like the web portal. |
| `ui/FeedbackScreen.kt` | Support request and feedback form (MOB-08). The borrower picks a category and sends a message with `POST /feedback`, then sees a confirmation. Core stores it and the app never reads it back. |
| `ui/theme/Color.kt`, `Theme.kt`, `Type.kt` | The Compose theme. The shared colours and font from the web portal are not applied yet. |

Other files:

| Path | What it does |
|---|---|
| `app/src/main/AndroidManifest.xml` | Declares the app, the `INTERNET` permission and the network security config. |
| `app/src/main/res/xml/network_security_config.xml` | Allows plain `http` to `10.0.2.2` only. That is the address the emulator uses to reach the PC, and it is only needed for a local Core. The live address uses HTTPS. |
| `app/src/main/res/` | Icons, the house logo and the Android backup rules. |
| `app/build.gradle.kts` | The app's libraries: Compose, Navigation, Firebase Auth, Retrofit with Gson, and the OkHttp logger. There is no Firestore. |
| `build.gradle.kts` | Plugin versions for the whole project, including the Google services plugin. |
| `settings.gradle.kts`, `gradle.properties`, `gradle/`, `gradlew`, `gradlew.bat` | Gradle settings, the version catalog and the Gradle wrapper. |
| `google-services.json` | The real Firebase settings for the `al-agentic-lender` project (package `com.example.al_mobile`). The app uses them to sign in against the live Firebase project. |
| `app/src/test/.../ApplicationInputValidationTest.kt` | 12 unit tests for the form checks in `FormValidation.kt`. |
| `app/src/test/.../ApiErrorsTest.kt` | 4 unit tests for `describeError` (Core error text, timeout, no connection). |
| `app/src/test/.../MessageValidationTest.kt` | 6 unit tests for the message text check (empty, only spaces, the 1000 character limit, trimming). |
| `app/src/androidTest` | Android Studio's example instrumented test. Not replaced yet. |
| `.gitignore` | Keeps `.idea`, `build` and `local.properties` out of Git. |

## Run it

By default the app uses the live system. `BASE_URL` in `network/ApiService.kt` is `https://agentic-lender.onrender.com/`, the deployed Core on Render, and sign in uses the real Firebase project from `google-services.json`. Nothing has to run on your PC except the emulator. To run against a local Core instead, see "Run against a local Core" below.

### Run against the live system

1. Open `apps/mobile` in Android Studio and let Gradle sync.
2. Run the app on the Pixel 9 emulator.
3. Sign up a new borrower in the app, then log in.

The first request after a quiet period can be slow, because Render needs about a minute to wake up. If the app says the server took too long, wait a minute and try again.

### What you need

- Android Studio with a Pixel 9 emulator (API 35 or newer). Gradle needs JDK 17 or newer. Android Studio's own JDK is fine, and if you run `./gradlew` from a terminal, `JAVA_HOME` must point at Java 17 or newer, not Java 8.
- Only for a local run: Node.js and npm, the Firebase CLI, and Python 3.11 for the AI service.

### Run against a local Core

Two changes in the app are needed first, then rebuild:

1. In `network/ApiService.kt`, set `BASE_URL` to `http://10.0.2.2:5000/`.
2. In `MainActivity.kt`, at the start of `onCreate`, add the Auth emulator connection so the app signs in against the local Firebase emulator: `FirebaseAuth.getInstance().useEmulator("10.0.2.2", 9099)` inside a `try` that catches `IllegalStateException`.

Change both back to go to the live system again.

### Start the local system

Open each terminal at the repository root and leave it running. Start them in this order.

1. **Firebase emulators**
   ```
   cd firebase
   firebase emulators:start
   ```
2. **Core.** Copy `.env.example` to `.env` the first time.
   ```
   cd services/core
   npm install
   npm run seed
   npm run dev
   ```
   Run `npm run seed` again after every emulator restart. Core runs on port 5000.
3. **AI service**, in fixture mode (this is what the app was tested with, and the values are synthetic). On Windows PowerShell:
   ```
   cd services/ai
   py -3.11 -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   $env:AI_MODE = "fixture"
   .\.venv\Scripts\python.exe app.py
   ```
   It runs on port 5001. For the real model, see the run steps in `apps/web/README.md`.
4. **Web portal**, only needed for a broker to reply to messages or an underwriter to approve an application:
   ```
   cd apps/web
   npm install
   npm run dev
   ```
5. **Local blockchain**, only needed to mint an approved application. The steps are in `blockchain/README.md`.

Then open `apps/mobile` in Android Studio, let Gradle sync, and run the app on the Pixel 9 emulator.

### Test logins

The password for all of them is `password123`. These accounts come from `npm run seed`, so they exist in a local run. On the live system, sign up a new borrower in the app.

| Email | Role | Notes |
|---|---|---|
| `borrower1@al.test` | borrower | Owns the seeded €260,000 and €190,000 applications |
| `borrower2@al.test` | borrower | Owns the seeded €400,000 application |
| `broker1@al.test` | broker | Assigned to the €260,000 and €400,000 applications |
| `broker2@al.test` | broker | Assigned to the €190,000 application |
| `underwriter1@al.test` | underwriter | Approves and mints, on the web portal |

You can also sign up a new borrower in the app.

### Try what was built

Log in as `borrower1@al.test` unless a step says otherwise.

| Story | How to see it |
|---|---|
| MOB-01 log in, sign up, log out | Log in, or tap "Make one here" to sign up. Use Log out on the Property screen. |
| MOB-03 property form and GRN-02 certificate | On Property, fill in every field and enter a certificate such as `ABC12345` (letters and numbers only, up to 30, optional). Tap check. Core stores `berCertificateRef` on the property, which you can see in the Emulator UI at http://localhost:4000 under Firestore, `properties`. |
| MOB-02 application form | Tap Apply on the snackbar, or open the Apply tab, fill in the form and submit. The status shows `Applied`, then the app asks Core to value it. |
| MOB-04 valuation and AI recommendation | Tap View valuation. It shows the estimated value and range, the recommendation, the conditions and the note that a human underwriter decides. If the AI service was off, it shows "Not valued yet" and a Request valuation button. |
| MOB-05 my applications | Open the My applications tab. It lists only your applications, newest first. Tap a card to open its valuation. |
| GRN-05 APR breakdown | An application that is `Underwriter_Approved` or `Funded` shows the base APR, the discount and the final APR from Core. To get one, approve it as `underwriter1@al.test` on the web portal (and mint it if the blockchain is running). |
| MOB-06 messages | Tap Messages on an application, type a message and send it. To see a reply, log in to the web portal as the assigned broker and reply in the dossier. The reply shows in the app within 10 seconds, or straight away if you tap Refresh. |
| MOB-08 support and feedback | Tap Support at the top of My applications, choose a category, write a message and send it. Core stores it in the `feedback` collection. |

If the valuation call fails, the application stays `Applied` and the app shows the error Core returns. Use Try again or Request valuation on the valuation screen. To check the error handling, stop Core and use any screen: the app should say "Could not reach the server".

### Unit tests

Run them from Android Studio (right-click `app/src/test` and choose Run Tests), or from a terminal in `apps/mobile` with `./gradlew testDebugUnitTest`. There are 22 tests and no emulator is needed.

### If something goes wrong

- **The first request on the live system is slow or fails.** Render can take about a minute to wake up, and the app gives up after 45 seconds. Wait a minute and try again.
- **Local run: "Could not reach the server" and Core is meant to be running.** Check that Core is listening on port 5000 and that the emulators started first.
- **Local run: Core still answers after Ctrl+C.** On Windows, `npm run dev` (nodemon) can leave Node running. Find it with `netstat -ano | findstr :5000` and stop the PID on the `LISTENING` line with `taskkill /PID <number> /F`.
- **Local run: login fails after restarting the emulators.** Run `npm run seed` again in `services/core`.
- **Red errors about `androidx.compose` classes after a merge.** Use File, then Sync Project with Gradle Files. If they remain, Build then Clean Project, or File then Invalidate Caches.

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
| MOB-06 message thread | Done on the borrower side. Opens from the Messages button on an application. Sending and reading work against Core, and the thread checks for new messages every 10 seconds. A broker reply added in the Firestore emulator was checked. The broker side (WEB-09 on the web portal) is merged but has not been tested together with the app yet. |
| MOB-08 support and feedback | Done. The Support button on My applications opens the form. Core stores the message in `feedback`, and the app shows a confirmation. |

Test cases and the use case are in `docs/use_cases/UC-EP1-Mobile.md`. Wireframes are in `docs/wireframes/mobile/`.

## Known gaps

- The live system runs on Render, which can take about a minute to wake up after a quiet period. The first request can time out, because the app waits 45 seconds, and trying again works.
- Tested against the AI service in fixture mode only. The real model run has not been done from the app.
- The stored certificate reference is not used in a valuation yet.
- The APR breakdown was tested with data entered by hand in the emulator. A full run with a real underwriter approval and mint is still to do.
- The APR is read from the application, not from `GET /applications/{id}/loan-note`. Both hold the same values once the note is minted.
- The role from `GET /me` is not used by the app yet.
- The server address is a constant in code (`BASE_URL` in `ApiService.kt`). Switching between the live system and a local Core means editing it and rebuilding.
- The shared colours and font are not applied.
- The lists do not refresh on pull down. Reopen the screen to reload.
- `minSdk` is 35, which is high for real devices.
- The example instrumented test in `androidTest` is not replaced.
- A broker reply was checked with a message added in the Firestore emulator. The web portal's broker panel has not been tested together with the app yet.
- The message thread checks for new messages every 10 seconds. It is not instant, and a reply can take up to 10 seconds to show.
- Feedback is stored by Core only. The app can't read it back.
- Every Sprint 3 test case has been run. The broker reply was checked with an emulator message and not with the web portal. See the use case file.