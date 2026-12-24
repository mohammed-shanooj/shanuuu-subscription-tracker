# Renewal notification acceptance checks

Related: #5. Use synthetic subscriptions on a physical iPhone.

- Deny notification permission on first launch; verify the app remains usable.
- Enable permission in iOS Settings and reopen the app.
- Create a renewal with a reminder due within the test window; verify delivery against the configured reminder date.
- Edit the renewal date and confirm the obsolete reminder does not fire.
- Delete the subscription and confirm its pending reminder is cancelled.
- Repeat with a timezone change and record the expected local delivery time.

Record OS, build, permission state and actual delivery time. Distinguish scheduling success from observed delivery. Results pending.
