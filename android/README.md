# Shanuuu’s Subscription Tracker — Android V1.3
Android companion to the iOS tracker. Package: com.shanuuu.subscriptiontracker; versionName 1.3, versionCode 5; Android 8.0+ (API 26); target SDK 35.

## Build
Install Android Studio with Android SDK 35 and JDK 17. Open this folder as an Android Studio project. Use the Gradle wrapper (Gradle 8.9 / AGP 8.7.3) or run `gradle :app:assembleDebug`. The debug APK is at app/build/outputs/apk/debug/app-debug.apk. Run shared JavaScript checks with `for f in tests/*.js; do node "$f"; done`. The private CI repository builds the android/ subtree without publishing the APK publicly.

## Architecture and data
- Android WebView displays the original responsive tracker resources. Native origin-scoped bridge handles authentication, private storage, notifications, files and email intents. Google and GitHub use the system browser with PKCE. Keep Android System WebView up to date.
- Existing Supabase project and callback shanuuu-auth://callback are reused. Only the publishable key is bundled. Never add a service role key, SMTP password or Razorpay secret to this project. Existing backend SQL and Edge Function source are included for reference; do not rerun them blindly.
- Subscription plans are stored per verified account on the device. Manual cloud backup and opt-in foreground sync can share plans with iOS; local profile overrides are not synced. Import/export remains available. A verified online session is required at startup; tracking can work offline once signed in. Saved refresh tokens are encrypted with Android Keystore. Google/GitHub and OTP authentication require the existing online service.
- Notifications use inexact Android alarms (around 9 AM the day before), and require permission. Battery restrictions and force-stop may delay or prevent delivery. On boot, remembered-account alarms are rescheduled. The Scan & Import feature is removed. Users can enter subscriptions manually or restore a JSON backup.
- Membership uses existing Razorpay **TEST** checkout; all prices remain those in iOS V1.5. The ₹1 trial verification is simulated; no real money or real membership is activated. Real membership is read only from the server. No production payment credential or customer data is bundled.
- Support: mohammedshanooj03@gmail.com.

## Distribution
The delivered APK is a debug-signed sideload build, not a Google Play release. For production, generate an owner-controlled release/upload signing key in Android Studio, keep it secure, build a signed AAB and follow Google Play billing and distribution requirements. Android updates must use the same application ID and signing certificate and an increased versionCode. The debug signing key used by temporary CI is not a production signing identity; switching to a release key normally requires uninstalling the debug build after exporting a backup.

## Validation
Shared UI regression tests exercise the tracker, auth mock bridge, plan prices, test membership and forecast. CI compiles APK and validates signature and manifest. End-to-end physical Android testing of live email/OAuth, file picker, reminder timing and Razorpay test checkout is still needed.

## Android 1.2 — private preview
- Optional account-scoped automatic cloud sync while the app is open; a manual upload or restore establishes the baseline. No credentials are exposed to the web UI.
- Revision-checked compare-and-swap uploads; concurrent changes, empty copies and sample records stop automatic synchronization. A manual comparison and explicit decision are required to resolve conflicts.
- Restore preserves subscription IDs, rejects malformed renewal amounts, and never starts while a plan form is open. Export a backup before replacing either copy.
- More bundled static brand artwork: 464 of 1,627 catalog entries use a verified mark or explicit parent-brand alias; others keep initials. Attribution is in the bundled notices.
- Account deletion is support-only; automatic deletion is not available. No live membership billing changes.
- Existing local data remains device/account-scoped. Real-device notification, OAuth, and cross-device sync smoke tests are still required before public release.

## 1.2.1 — private patch
- Removed the automated online account-deletion option and native endpoint integration. Account-deletion requests remain available through verified support. Cloud backup, local record clearing and existing accounts are unchanged.

## Android 1.3 / code 5 — private layout and reminder preview
- Removed Scan & import tab, banner, parser and native screenshot recognition; manual JSON backups and profile photo selection remain available.
- Monthly estimate and Upcoming dates appear immediately beneath membership; Add plan is centered beneath the filtered list. Currency totals remain separated.
- Added repair reminders, next queued time and more reliable catch-up for missed imminent alerts. Device notification permissions and delivery policies still apply.
