# Shanuuu’s Subscription Tracker v1.5

Version 1.5 · Build 13 — changes since v1.4

## Sign-in and account security
- Sign-in is now required; removed the guest/on-device-tracker bypass.
- Sign-in providers reordered: Email, Google, GitHub.
- Added back navigation on signup, email-code verification and password recovery screens.
- Added 60-second resend-code countdown for email verification and password recovery, with native request cooldown.
- Email-code registration flow and clearer auth/SMTP error handling; verification still depends on Supabase and Brevo delivery.
- Independent show/hide control for the confirm-password field; password AutoFill field semantics and optional Keychain-backed remembered sessions.
- Sequential member IDs starting with sbt-11111; existing users are migrated in registration order. Supabase UUIDs remain internal.
- Account data and sessions are scoped to signed-in accounts; existing local records are preserved.

## Settings and interface
- Refreshed white settings UI with membership, preferences, notifications, account details and grouped help sections.
- Added step-by-step subscription cancellation and refund guidance and a shortcut to Apple Subscriptions.
- Added feature/bug/other feedback form, optional reply email, support and review via email, and invite/share option.
- Account details, profile editing, account-data export, deletion request and session management are accessible. Account deletion requests go to support; devices cannot be individually enumerated.
- Removed the three-step membership timeline and moved plans higher on screen.

## Membership and pricing
- Free: ₹0; all existing tracking functions remain accessible after sign-in.
- 30-day Plus free trial: ₹0, with a clearly disclosed refundable ₹1 verification payment in Razorpay Test Mode.
- Plus: ₹79 / 1 month; ₹199 / 3 months.
- Pro: ₹379 / 6 months; ₹649 / 1 year.
- Lifetime Pro: ₹999 one-time.
- Active trial/paid membership labels and expiry-aware fallback to Free; lifetime has no scheduled expiry.
- Prepaid and auto-renewing choices for fixed periods; lifetime prepaid only.

## Razorpay test integration
- Secure Supabase Edge Function creates Razorpay Test Mode checkout links, validates authenticated user and server-side plan amounts, and checks payment status.
- Isolated test ledger and simulated refund verification for the trial; test purchases never grant actual paid memberships or charge real funds.
- Test payment status, resume and cancellation options; refresh after returning from checkout. Webhooks and live payments are not configured.
- Real payment availability and card/UPI methods depend on merchant activation and Razorpay eligibility. No production automatic billing.
- The backend health check succeeded; end-to-end testing on a physical iPhone is still required.

## Installation
Unsigned ARM64 iOS IPA. Sign with Feather using the same compatible signing identity and effective bundle identifier. Back up local data before updating. No reinstall is intended. The signed associated-domain setup required for a native system password-save prompt is not yet configured. Service artwork/catalog from v1.4 is retained; missing brand artwork may still use initials.

## iOS 1.8 — private preview
- Optional account-scoped automatic cloud sync while the app is open; a manual upload or restore establishes the baseline. No credentials are exposed to the web UI.
- Revision-checked compare-and-swap uploads; concurrent changes, empty copies and sample records stop automatic synchronization. A manual comparison and explicit decision are required to resolve conflicts.
- Restore preserves subscription IDs, rejects malformed renewal amounts, and never starts while a plan form is open. Export a backup before replacing either copy.
- More bundled static brand artwork: 464 of 1,627 catalog entries use a verified mark or explicit parent-brand alias; others keep initials. Attribution is in the bundled notices.
- Account deletion is support-only; automatic deletion is not available. No live membership billing changes.
- Existing local data remains device/account-scoped. Real-device notification, OAuth, and cross-device sync smoke tests are still required before public release.

## 1.8.1 — private patch
- Removed the automated online account-deletion option and native endpoint integration. Account-deletion requests remain available through verified support. Cloud backup, local record clearing and existing accounts are unchanged.

## iOS 1.9 / build 18 — private layout and reminder preview
- Removed Scan & import tab, banner, parser and native screenshot recognition; manual JSON backups and profile photo selection remain available.
- Monthly estimate and Upcoming dates appear immediately beneath membership; Add plan is centered beneath the filtered list. Currency totals remain separated.
- Added repair reminders, next queued time and more reliable catch-up for missed imminent alerts. Device notification permissions and delivery policies still apply.
