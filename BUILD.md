# Build and verification — v2.0 draft
Do not publish this draft. The archived workflow .github/workflows/build-ipa.yml.disabled is intentionally inert. Restore the release workflow from the live repository after the owner approves final release; preserve newer CI changes.

## Email authentication: verify SMTP delivery
Project: https://supabase.com/dashboard/project/oompbwhxbebfbweaczcg
On 22 December 2026, Supabase Auth logged SMTP 535 (authentication failed) for signup and 422 (OTP signups not allowed) for a not-yet-registered account. The v2.0 client allows OTP account creation when verified email registration is enabled, and handles the OTP-disabled error explicitly. This code does not repair rejected SMTP credentials. The owner subsequently updated SMTP settings; live delivery has not been re-tested.

1. From Brevo Settings > SMTP & API, copy the actual Login, not the host. In Supabase Authentication > Emails > SMTP Settings, use smtp-relay.brevo.com, port 587, exact SMTP login, and active SMTP key. Sender email must be a verified Brevo sender. Reuse an existing key if active and original value is saved; never expose it in source or chat. If revoked, expired or lost, it must be replaced.
2. Keep email confirmation and signups enabled. Include the numeric {{ .Token }} code in Confirm signup, Magic Link/OTP, Reset Password and Change Email Address templates. Never bypass verification.
3. Verify real signup, confirmation, password login, email-code login and recovery with a test address outside the Supabase organization. For each email challenge, confirm Request a new code stays disabled for 60 seconds (including with backgrounding), then check it sends a real request, retains the address and purpose, and allows the newest code to be verified. Check that the back arrow cancels the in-progress challenge without signing in. Check Auth logs and Brevo transaction status. If IP authorization fails, inspect Brevo's security log and authorize legitimate sending infrastructure with the provider.
4. Google and GitHub sign-in use the existing native PKCE flow. Supabase allowlist: shanuuu-auth://callback. OAuth callback: https://oompbwhxbebfbweaczcg.supabase.co/auth/v1/callback.

## Verification
Run node tests/auth.test.js, node tests/renewals.test.js and node tests/settings-v2.test.js. These cover mocked account state, settings, resend countdown and native request routes by source checks, and date calculations but not live SMTP or native device APIs.
Build on macOS using Shanuuu.xcodeproj or bash build-ipa.sh; sign with compatible certificate/provisioning profile in Feather. Keep effective bundle identifier unchanged. Verify app update, profile and account isolation, remembered login, iOS sharing, notification permission and delivery, and all sign-in flows on a real iPhone. Records remain local, not synced.

## PRO
30-day free trial, day-28 local reminder with notification permission, day-30 Free access. Prices: ₹99/month, ₹299/3 months, ₹599/6 months, ₹999/year. No checkout, auto conversion, redemption or purchase restoration. Don't advertise features that are not implemented.
## Brand artwork
Existing catalog and marks are retained. Future CI may fetch additional verified artwork when available; unidentified brands retain initials. Simple Icons and Logos marks remain subject to individual brand rights.

## V2.0 build 11
The trial remains per-account on this device and shows PRO until its stored expiry. All tracking tools remain free. Paid entitlements are read exclusively from Supabase tracker_members; checkout is not connected. The member registration migration assigns IDs to existing auth users in registration order and future users on insert. Only the account itself can read its membership data. The internal UUID stays unchanged. Native Remember me uses an opt-in Keychain session prompt; Password AutoFill field semantics are provided, but the separate system Passwords save prompt requires a signed associated domain and AASA configuration.
