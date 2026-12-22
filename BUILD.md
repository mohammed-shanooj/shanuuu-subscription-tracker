# Shanuuu’s Subscription Tracker 1.2

- Home Screen name: Shanuuu’s
- Bundle identifier: com.shanuuu.subscriptiontracker
- Minimum iOS: 16.0. Native WKWebView shell and on-device screenshot OCR.
- Free plan: all existing features remain available indefinitely. Optional 3-day PRO preview and proposed prices (₹99/month, ₹299/3 months, ₹599/6 months, ₹999/year) are shown; paid checkout and entitlements are not implemented. No charges or automatic conversion.
- Auto-renewing plans project dates for the coming year; manual renewals, prepaid plans, complimentary access, trials and lifetime plans can instead track a single date or optional review date as applicable. Native reminders at 9 AM the prior day require permission. Alerts are grouped by date, capped at 60 pending dates, and refreshed on launch, foregrounding and edits. Settings includes an explicit iOS permission request, notification settings access and test alert. Delivery is controlled by iOS, including Focus.
- The built-in offline catalog has 1,627 entries across eight categories, with worldwide and Indian services. Some historical names may be included. Existing embedded brand marks are retained; other names use colored initial tiles. Custom names remain supported without an artificial limit.
- Version 1.2 retains the version 1.1 bundle identifier. Export a JSON backup before updating; use the same effective bundle identifier and compatible signing identity in Feather. Version 1.0 used a different identifier and requires backup/restore for migration.

## Build
Open Shanuuu.xcodeproj in Xcode, or run `bash build-ipa.sh` on macOS. The GitHub Actions workflow automatically runs on main pushes or manual dispatch, verifies ARM64, and uploads the unsigned IPA. Use a valid signing certificate and provisioning profile in Feather. No signing credentials are stored here.

## Test
Run `node tests/renewals.test.js`. Tests cover monthly/quarterly recurrence, leap dates, month-end clamping, cancellation, trial dates, membership pricing, and catalog size. On-device notification delivery and installation must still be tested.

## Brand logo sources
Simple Icons: https://github.com/simple-icons/simple-icons (CC0, individual marks may be subject to trademark rights).
Logos: https://github.com/gilbarbara/logos (brand artwork belongs to the respective owners).

## Automatic private release publishing

On every push to main, the workflow builds an unsigned IPA and uploads an Actions artifact. The release job verifies the packaged bundle ID, version, build number, iPhone device architecture, and private repository visibility. For a new marketing version it creates a private tag and release with the IPA and SHA-256 checksum, targeting the exact build commit. Existing releases and tags are never overwritten. Increment MARKETING_VERSION and CURRENT_PROJECT_VERSION in both Xcode target configurations for future updates; preserve com.shanuuu.subscriptiontracker. Download while signed into GitHub, then import, sign and install over the existing app in Feather. No public update feed or embedded access token is used.
