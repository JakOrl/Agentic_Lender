# AL-Mobile Sprint 2 evidence

Owner: Luka. Branch: `AL_Android`. Folder: `apps/mobile`. Sprint ends Sun 15 Nov 2026.

Test cases and the use case are in `docs/use_cases/UC-EP1-Mobile.md`. Wireframes are in `docs/wireframes/mobile/`. The app was run on the Pixel 9 emulator against Core, the Firebase emulators and the AI service in fixture mode.

## Stories

| Story | State | Wireframe | Test cases | Screenshots | PR |
|---|---|---|---|---|---|
| Sprint 1 id fix and bug fixes | Done | n/a | TC-MOB-06, TC-MOB-08 | `<add file names>` | #44 |
| MOB-04 valuation and AI recommendation | Done | `valuation status.jpg` | TC-MOB-09 to 14 | valuation result screen: value, range, recommendation, conditions, human underwriter note | #44 |
| MOB-05 my applications | Done | `application timeline.jpg` | TC-MOB-23 to 25 | My applications list | #44 |
| GRN-02 BER certificate | Done | `property checker.jpg` (updated with the certificate field) | certificate valid and stored, empty, invalid | Emulator UI showing `berCertificateRef: "ABC12345"`; empty gives `null`; invalid shows "Certificate number must be 1 to 30 letters or numbers" | `<PR number>` |
| GRN-05 APR breakdown | Done, with a caveat | `application timeline.jpg` | APR with discount, APR without discount | Card showing base 4.50%, discount -0.25%, final 4.25%; card showing "No green discount applied." with final 4.50% | `<PR number>` |

Caveat for GRN-05: the screenshots use data entered by hand in the Firestore emulator (status `Underwriter_Approved` with `baseApr`, `discountBasisPoints`, `finalApr`, `greenDiscountReason`). They show the screen reads and displays Core's fields. A full run with a real underwriter approval is still to do.

## Automated tests

- `ApplicationInputValidationTest`: 12 tests, passing.
- `ApiErrorsTest`: 4 tests, passing.

## Other checks

- Retry on the valuation screen works. It only calls Core when the application is still `Applied`.
- With Core switched off the app shows "Could not reach the server".
- Logcat shows no tokens or request bodies (logging level BASIC, `Authorization` header redacted).

## Not done in this sprint

- TC-MOB-15 to 22 are not run. TC-MOB-21 and 22 need the demo data switch.
- A real underwriter approval and mint run for the APR section.
- A run against the real AI model. All runs used fixture mode.
- Broker messaging, sandbox payments and support or feedback (backlog, Sprint 3).