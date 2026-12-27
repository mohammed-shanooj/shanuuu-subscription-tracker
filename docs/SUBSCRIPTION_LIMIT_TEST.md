# Subscription entry regression

Related: #4. Reported on v1.5; not yet reproduced independently.

1. Use a disposable free-plan account and add three distinct subscriptions.
2. Check that the add control remains visible; add records 4 through 15.
3. Restart the app and verify all records persist.
4. Edit and delete record 15; confirm other records are unaffected.
5. Repeat after sign-out and sign-in, distinguishing local storage from cloud synchronization.

Expected: no arbitrary entry cap. Record build, OS, account tier and actual result. Do not use real payment data.
