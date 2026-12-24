# Authentication verification

Related: #6 and #7. Use disposable test accounts; do not record passwords, tokens or OTPs.

| Scenario | Expected behavior |
|---|---|
| Incorrect password | Clear error; no authenticated session |
| Expired recovery code | Rejected; recovery remains available |
| Valid recovery | New password works; old password fails |
| Cancel provider sign-in | Return to sign-in without a stuck loading state |
| Relaunch after sign-in | Restore valid session or request authentication |
| Sign out | Protected account views are no longer accessible |

Run against the configured test environment and record provider, build, OS and actual result. Authentication success alone does not prove cloud synchronization.
