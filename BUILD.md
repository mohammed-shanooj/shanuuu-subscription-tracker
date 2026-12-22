# Shanuuu’s Subscription Tracker 1.1

- Home Screen name: Shanuuu’s
- Bundle identifier: com.shanuuu.subscriptiontracker
- Minimum iOS: 16.0. Native WKWebView shell and on-device screenshot OCR.
- Membership offers: 3 days free, then 1 month ₹99, 3 months ₹299, 6 months ₹599, 1 year ₹999. The trial is recorded on this device; it is not a verified server entitlement. No checkout, payment collection, auto-renewal, or paid activation is configured. A verified merchant gateway/backend is required before accepting money. Read/export/restore/delete remain available after trial expiry.
- Subscription projections use the original billing day, clamping shorter months, and show a year of dates. Native iOS reminders are scheduled at 9 AM the prior day with permission; alerts are grouped by date, capped at 60 pending dates, and refreshed on launch, foregrounding, and record edits. Delivery is controlled by iOS, including settings and Focus. Calendar export has a one-day alarm for each projected date.
- The built-in service catalog has 97 entries in eight categories. It uses locally embedded Simple Icons and Logos brand marks where available, with colored initial tiles for other services. Brand marks identify third-party services only and do not imply affiliation. Custom names remain supported.
- Updating from 1.0 changes the bundle identifier. Export your plans as JSON from old app Settings before installing 1.1, then import them in the new app. Do not delete the old app until the restored plans are verified. Feather may alter bundle identifiers depending on signing preferences.

## Build
Open Shanuuu.xcodeproj in Xcode, or run `bash build-ipa.sh` on macOS. The GitHub Actions workflow automatically runs on main pushes or manual dispatch, verifies ARM64, and uploads the unsigned IPA. Use a valid signing certificate and provisioning profile in Feather. No signing credentials are stored here.

## Test
Run `node tests/renewals.test.js`. Tests cover monthly/quarterly recurrence, leap dates, month-end clamping, cancellation, trial dates, membership pricing, and catalog size. On-device notification delivery and installation must still be tested.

## Brand logo sources
Simple Icons: https://github.com/simple-icons/simple-icons (CC0, individual marks may be subject to trademark rights).
Logos: https://github.com/gilbarbara/logos (brand artwork belongs to the respective owners).

## Automatic private release publishing

On every push to main, the workflow builds an unsigned IPA and uploads an Actions artifact. The release job then verifies the packaged bundle ID, version, build number, iPhone device architecture, and private repository visibility. If the marketing version is new, it creates a tag and release with the IPA and SHA-256 checksum, targeting the exact build commit. Existing releases and tags are never overwritten. For future app updates, increment MARKETING_VERSION and CURRENT_PROJECT_VERSION in both Xcode target configurations, but keep com.shanuuu.subscriptiontracker unchanged. The signing identity and effective installed bundle identifier in Feather must remain compatible. Download new releases while signed into GitHub, then import, sign and install over the existing app; do not uninstall first. No public update feed or embedded personal access token is used.
