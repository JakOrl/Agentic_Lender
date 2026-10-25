# Use Case UC-EP2: Staff Member Reviews Applications in the Web Portal

| | |
|---|---|
| **Feature** | EP2 Web Staff Portal |
| **Owner** | Victor Obiejesi |
| **Stories covered** | WEB-01, WEB-02, WEB-03, WEB-04 |
| **Primary actor** | Broker or Underwriter |
| **Other actors** | Firebase Auth (system), AL-Core (system) |
| **Wireframes** | `docs/wireframes/web/`: 1a Sign In, 2a and 2b Origination Pipeline, 3a and 3b Loan File and Collateral Dossier |

## Goal

A staff member logs in and reviews the loan applications their role allows them to see, including each application's property details.

## Preconditions

- The Firebase emulators, Core and the web app are running.
- The staff member has a broker or underwriter account (created by the seed script).
- Applications exist, created through Mobile or the seed script.

## Trigger

The staff member opens the web portal.

## Main flow

1. The staff member opens the landing page and chooses to log in.
2. They enter their email and password. Web signs them in with Firebase Auth. **(WEB-01)**
3. Web opens the Origination Pipeline. **(WEB-01)**
4. Web asks Core for the applications list, sending the login token. **(WEB-02)**
5. Core returns only the applications this role may see. A broker receives only the applications assigned to them, and an underwriter receives all applications. **(WEB-03)**
6. Web shows each application's id, requested amount and status in a table. **(WEB-02)**
7. The staff member clicks an application.
8. Web opens the Loan Dossier and asks Core for that application, then for its property. **(WEB-04)**
9. Web shows the borrower and loan details and the property details. **(WEB-04)**
10. The staff member logs out from the sidebar.

## Alternative flows

| At step | Condition | What happens |
|---|---|---|
| 2 | Wrong email or password | Firebase rejects the login and Web shows an error. The staff member stays on the login page |
| 3 to 9 | The staff member is not logged in, or the login has expired | Core returns 401 and Web sends them back to the login page |
| 5 | No applications are visible to this role | Web shows "No applications yet" |
| 8 | A broker opens an application that isn't assigned to them, for example through a typed link | Core returns 403 and Web shows an error instead of the dossier |
| 8 | The application doesn't exist | Core returns 404 and Web shows an error |

## Postconditions

- The staff member has seen only the applications and properties their role permits.
- Nothing has been changed. Approving or declining is Sprint 2 (WEB-07).

## Business rules

- Web does not filter applications itself. It shows exactly what Core returns, so a broker's browser never receives another broker's cases.
- Staff accounts are not created from the web sign-up page in Sprint 1. They come from the seed script.
- The AI report and recommendation are shown in Sprint 2 (WEB-05).

## Test cases

| ID | Story | Steps | Expected result |
|---|---|---|---|
| TC-WEB-01 | WEB-01 | Log in as `broker1@al.test` / `password123` | The pipeline opens |
| TC-WEB-02 | WEB-01 | Log in with a wrong password | An error is shown, the login page stays open |
| TC-WEB-03 | WEB-02 | Log in as `underwriter1@al.test` | The pipeline lists `app_seed_1`, `app_seed_2` and `app_seed_3` with amount and status |
| TC-WEB-04 | WEB-03 | Log in as `broker1@al.test` | The pipeline lists only `app_seed_1` and `app_seed_3` |
| TC-WEB-05 | WEB-03 | Log in as `broker2@al.test` | The pipeline lists only `app_seed_2` |
| TC-WEB-06 | WEB-04 | As the underwriter, click `app_seed_1` | The dossier shows the loan details and the Cork property |
| TC-WEB-07 | WEB-04 | As `broker2`, go to `/loan-dossier/app_seed_1` directly | An error is shown, not the dossier |
| TC-WEB-08 | WEB-01 | Log out, then go to `/pipeline` | The login page is shown |

Run `npm run seed` in `services/core` before testing.
