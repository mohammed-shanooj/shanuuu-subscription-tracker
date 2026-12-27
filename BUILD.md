# Shanuuu’s Subscription Tracker — build and historical release notes

> Historical version-specific instructions follow; pricing and Apple sign-in instructions below are archived, not current configuration. The latest published release is [v1.5 (build 13)](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/releases/tag/v1.5), and this reconciliation candidate restores the tagged v1.5 source (build 13) without changing the published release. The repository is now public; the documented private-only release guard may prevent release publishing. Verify the current workflow and version metadata before distributing any build. Do not remove signing or secret protections.

- Home Screen name: Shanuuu’s
- Bundle identifier: com.shanuuu.subscriptiontracker
- Minimum iOS: 16.0. Native WKWebView shell and on-device screenshot OCR.
- Free plan: all existing features remain available indefinitely. Optional 3-day PRO preview and proposed prices (₹99/month, ₹299/3 months, ₹599/6 months, ₹999/year) are shown; paid checkout and entitlements are not implemented. No charges or automatic conversion.
- Auto-renewing plans project dates for the coming year; manual renewals, prepaid plans, complimentary access, trials and lifetime plans can instead track a single date or optional review date as applicable. Native reminders at 9 AM the prior day require permission. Alerts are grouped by date, capped at 60 pending dates, and refreshed on launch, foregrounding and edits. Settings includes an explicit iOS permission request, notification settings access and test alert. Delivery is controlled by iOS, including Focus.
- The built-in offline catalog has 1,627 entries across eight categories, with worldwide and Indian services. Some historical names may be included. Existing embedded brand marks are retained; other names use colored initial tiles. Custom names remain supported without an artificial limit.
- Version 1.2 retains the version 1.1 bundle identifier. Export a JSON backup before updating; use the same effective bundle identifier and compatible signing identity in Feather. Version 1.0 used a different identifier and requires backup/restore for migration.

## Build
Open Shanuuu.xcodeproj in Xcode, or run `bash build-ipa.sh` on macOS. The IPA workflow is triggered on main pushes or manual dispatch, but its build and release jobs are restricted to private repositories and are skipped in this public repository. Use a valid signing certificate and provisioning profile in Feather. No signing credentials are stored here.

## Test
Run `node --test tests/*.test.js`. Tests cover monthly/quarterly recurrence, leap dates, month-end clamping, cancellation, trial dates, membership pricing, and catalog size. On-device notification delivery and installation must still be tested.

## Brand logo sources
Simple Icons: https://github.com/simple-icons/simple-icons (CC0, individual marks may be subject to trademark rights).
Logos: https://github.com/gilbarbara/logos (brand artwork belongs to the respective owners).

## Automatic private release publishing

On every push to main, the workflow builds an unsigned IPA and uploads an Actions artifact. The release job verifies the packaged bundle ID, version, build number, iPhone device architecture, and private repository visibility. For a new marketing version it creates a private tag and release with the IPA and SHA-256 checksum, targeting the exact build commit. Existing releases and tags are never overwritten. Increment MARKETING_VERSION and CURRENT_PROJECT_VERSION in both Xcode target configurations for future updates; preserve com.shanuuu.subscriptiontracker. Download while signed into GitHub, then import, sign and install over the existing app in Feather. No public update feed or embedded access token is used.

## Activate customer authentication (before publishing a stable v1.3)
1. Open the existing Supabase project in the Dashboard. Keep the email provider and email confirmation enabled. Set up a production SMTP provider under Authentication > Emails and test delivery to an external account. Supabase built-in email delivery is not suitable for public registration.
2. Configure Confirm signup, Magic Link and Reset Password email templates to include the numeric `{{ .Token }}` code. Test confirmation, password login, email OTP and recovery end-to-end. Never use a service-role key in the application.
3. Configure Google OAuth in Google Cloud and Apple Sign In in the Apple Developer portal, then enter the credentials in Supabase provider settings. Register the Supabase OAuth callback URL with both providers; add `shanuuu-auth://callback` to Supabase redirect allowlist. Review Apple/Google provider policy and verify browser return on a physical iPhone signed with the intended identity.
4. Once each flow is verified, enable the corresponding flags in `Shanuuu/Web/auth-config.json`. Do not enable emailReady until an explicit migration/backup strategy for existing local-only records is ready and tested.
5. Test account creation, sign-in, email delivery, OTP reset, remember-me, sign-out, per-account records and notification behavior on a physical iPhone. The preview UI bridge tests are not a substitute for a real provider test. Paid plans remain previews; existing free features remain accessible.

## v1.3.1 provider activation checklist
Public auth settings are now fetched live at app startup and on OAuth selection; the previous static flags are removed. Do not edit or add readiness flags. Use the dashboard to configure actual services:
- Supabase project: https://supabase.com/dashboard/project/oompbwhxbebfbweaczcg
- Configure a verified SMTP sender and SMTP credentials in Authentication > Emails > SMTP Settings. Confirm signup, Magic Link / OTP, and Reset Password templates must include the numeric {{ .Token }} code. Keep Confirm email enabled.
- Redirect URL allowlist: shanuuu-auth://callback
- OAuth callback for Google and Apple: https://oompbwhxbebfbweaczcg.supabase.co/auth/v1/callback
- Google: create a Web application OAuth client in Google Auth Platform and enter credentials only in Supabase provider settings.
- Apple: enroll in the Apple Developer Program if needed, register a Sign in with Apple App ID / Services ID, configure callback and enter the generated secret in Supabase. Rotate Apple client secret before expiry.
- CI checks only the public provider flags without sending email. Test real signup and delivery to a customer outside the Supabase organization, then OTP recovery, password login, Google and Apple on an iPhone. Never claim that a successful build proves authentication delivery.

## Version 1.4 preview
- GitHub replaces Apple on the login screen. Create a GitHub OAuth App at https://github.com/settings/applications/new; callback: https://oompbwhxbebfbweaczcg.supabase.co/auth/v1/callback. Enter its client ID and secret only into Supabase Authentication > Sign In / Providers > GitHub. This instruction applied to the historical private repository; the repository is now public. The existing shanuuu-auth://callback allowlist entry is still required.
- Sign-up returned SMTP 535 Authentication failed. Resolve the SMTP credentials and authorized sending configuration at the provider, then verify signup and recovery; never disable email confirmation as a workaround.
- Startup checks the remembered Keychain session before showing the login form. Name and avatar are read from verified identity metadata and locally editable per account. Changing login email uses Supabase email-change confirmation; include {{ .Token }} in the Change Email Address email template. Name/photo overrides and subscriptions remain local to the device.
- Additional icons are downloaded during CI from mapped official website domains when available; exact asset source URLs are recorded in site-artwork-sources.json. Icon availability is not universal; unmatched or blocked sites retain initials.

## Version 1.3 release (corrected numbering)
The v1.4 preview is promoted to the private release line. No new feature changes beyond the version label/cache revision are included in the corrected release. Keep the existing bundle identifier. The release workflow compiles and validates the device IPA and produces a SHA-256 checksum. A CI success does not prove physical-device OAuth or SMTP delivery; verify both in the installed app. Auth uses live provider settings, so credential changes do not require recompiling the IPA.

The accidental v3.0 is replaced by v1.3 (build 8) at the owner's request. The correction workflow checks the old tag, verifies the new IPA and checksum, and removes the accidental release only after the replacement is confirmed. Future releases resume normal version checks.

## Version 1.4 stable release
Version 1.4 (build 9) retains the current tracker features and bundle identifier. The one-time version correction is complete; future release jobs use the normal no-overwrite, increasing-version checks. Compile and verify the IPA before publishing. Back up device data before upgrading with compatible Feather signing.
