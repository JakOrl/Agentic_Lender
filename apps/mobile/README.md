\# AL-Mobile



The Android app for borrowers, written in Kotlin with Jetpack Compose. The app only talks to Core, and uses Firebase Auth for sign up and log in. It never reads the database directly.



Owner: Luka



\## Files and folders



All source paths are under `app/src/main/java/com/example/al\_mobile/`.



| Path | What it does |

|---|---|

| `MainActivity.kt` | Starts the app and points Firebase Auth at the emulator. Holds the login state and the saved property and application ids, and owns the bottom bar, the snackbar and the navigation between screens. |

| `network/ApiService.kt` | The Retrofit client for Core. Defines the request and response classes and the routes for `GET /me`, `POST /properties`, `POST /applications` and `POST /properties/{id}/valuation`. Core is at `http://10.0.2.2:5000/`. |

| `network/ApiErrors.kt` | `describeError` turns a failed call into a message for the screen: Core's own error text, or "Could not reach the server". |

| `ui/LoginScreen.kt` | Log in and sign up with Firebase Auth, then calls `GET /me` so Core creates the borrower record. |

| `ui/PropertyCheckerScreen.kt` | The property form. Checks the input, creates the property in Core, and shows a snackbar with an Apply button. |

| `ui/ApplicationFormScreen.kt` | The loan and affordability form. Checks the input, submits the application, then requests the valuation. |

| `ui/ValuationStatusScreen.kt` | Placeholder for the valuation and AI recommendation screen (MOB-04). |

| `ui/ApplicationTimelineScreen.kt` | Placeholder for the application list and status (MOB-05). |

| `ui/theme/Color.kt`, `Theme.kt`, `Type.kt` | The Compose theme. The shared colours and font from the web portal are not applied yet. |



Other files:



| Path | What it does |

|---|---|

| `app/src/main/AndroidManifest.xml` | Declares the app, the `INTERNET` permission and the network security config. |

| `app/src/main/res/xml/network\_security\_config.xml` | Allows plain `http` to `10.0.2.2` only. That is the address the emulator uses to reach the PC. |

| `app/src/main/res/` | Icons, the house logo and the Android backup rules. |

| `app/build.gradle.kts` | The app's libraries: Compose, Navigation, Firebase Auth, Retrofit and the OkHttp logger. |

| `build.gradle.kts` | Plugin versions for the whole project, including the Google services plugin. |

| `settings.gradle.kts`, `gradle.properties`, `gradle/`, `gradlew`, `gradlew.bat` | Gradle settings, the version catalog and the Gradle wrapper. |

| `google-services.json` | Firebase settings for the `al-agentic-lender` project. The app uses it only to reach the Auth emulator. |

| `app/src/test`, `app/src/androidTest` | Android Studio's example tests. Not replaced yet. |

| `.gitignore` | Keeps `.idea`, `build` and `local.properties` out of Git. |



\## Run it



1\. Start the Firebase emulators from the `firebase` folder: `firebase emulators:start`

2\. In `services/core`, run `npm run seed`, then `npm run dev`. Core runs on port 5000.

3\. Open `apps/mobile` in Android Studio, let Gradle sync, and run the app on the Pixel 9 emulator.

4\. Log in as `borrower1@al.test` with the seed password from the Core README.



The AI service on port 5001 is also needed for a successful valuation. Without it, the application is saved as `Applied` and the app shows the error Core returns.



\## Status



| Story | State |

|---|---|

| MOB-01 sign up and log in | Done. Firebase Auth, then `GET /me`. |

| MOB-02 application form | Done. Checks the input and submits to Core. |

| MOB-03 property form | Done. Creates the property, and the valuation is requested after the application. |

| MOB-04, MOB-05, GRN-02, GRN-05 | Not built yet. |



\## Known gaps



\- The valuation and timeline screens are placeholders.

\- There is no retry button if the valuation fails. The application stays `Applied`.

\- The shared colours and font are not applied.

\- The tests are still Android Studio's examples.

