# Shanuuu’s Subscription Tracker — Android V1.0
Android port of the owner's iOS V1.5 (build 13). Package: com.shanuuu.subscriptiontracker; versionName 1.0, versionCode 1; Android 8.0+ (API 26); target SDK 35.

## Build
Install Android Studio with Android SDK 35 and JDK 17. Open this folder as an Android Studio project. Use the Gradle wrapper (Gradle 8.9 / AGP 8.7.3) or run `gradle :app:assembleDebug`. The debug APK is at app/build/outputs/apk/debug/app-debug.apk. Run shared JavaScript checks with `for f in tests/*.js; do node "$f"; done`. The private GitHub workflow is in .github/workflows; in the private original repository it builds the android/ subtree. If using this ZIP as a standalone repository, change workflow paths/working directory accordingly.

## Architecture and data
- Android WebView displays the original responsive tracker resources. Native origin-scoped bridge handles authentication, private storage, notifications, files, email intents and bundled Latin-text OCR via ML Kit. Google and GitHub use the system browser with PKCE. Keep Android System WebView up to date.
- Existing Supabase project and callback shanuuu-auth://callback are reused. Only the publishable key is bundled. Never add a service role key, SMTP password or Razorpay secret to this project. Existing backend SQL and Edge Function source are included for reference; do not rerun them blindly.
- Subscription plans and profile overrides are stored per verified account on the device, not synced to the cloud. Import an exported iOS JSON backup to move plans. A verified online session is required at startup; tracking can work offline once signed in. Saved refresh tokens are encrypted with Android Keystore. Google/GitHub and OTP authentication require the existing online service.
- Notifications use inexact Android alarms (around 9 AM the day before), and require permission. Battery restrictions and force-stop may delay or prevent delivery. On boot, remembered-account alarms are rescheduled. Screenshots and text files are selected explicitly; the app cannot silently enumerate Google Play subscriptions.
- Membership uses existing Razorpay **TEST** checkout; all prices remain those in iOS V1.5. The ₹1 trial verification is simulated; no real money or real membership is activated. Real membership is read only from the server. No production payment credential or customer data is bundled.
- Support: mohammedshanooj03@gmail.com.

## Distribution
The delivered APK is a debug-signed sideload build, not a Google Play release. For production, generate an owner-controlled release/upload signing key in Android Studio, keep it secure, build a signed AAB and follow Google Play billing and distribution requirements. Android updates must use the same application ID and signing certificate and an increased versionCode. The debug signing key used by temporary CI is not a production signing identity; switching to a release key normally requires uninstalling the debug build after exporting a backup.

## Validation
Shared UI regression tests exercise the tracker, auth mock bridge, plan prices, test membership and forecast. CI compiles APK and validates signature and manifest. End-to-end physical Android testing of live email/OAuth, OCR, file picker, reminder timing and Razorpay test checkout is still needed.
