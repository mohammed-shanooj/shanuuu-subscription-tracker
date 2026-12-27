# Account deletion — development draft
Do not enable on production until an isolated test identity has successfully exercised OTP delivery, invalid/expired OTP, cross-account rejection, session revocation, storage ownership, cascade deletion, lost response recovery and sign-in after deletion.
- The edge handler is disabled unless the server-side environment explicitly enables `ACCOUNT_DELETION_ENABLED=true`.
- Use the server-side service role; never embed privileged keys in a client or repository.
- Test using a disposable identity only. Never test deletion on a real customer's account.
- Before enabling, confirm the Sign In OTP email template works for every supported provider, review authentication rate limits, retention obligations and payment-provider state. Confirm existing tokens cannot write after deletion and review session expiry.
- Web and Android need their own post-delete local cleanup UI; until verified, publish the existing manual deletion policy.
