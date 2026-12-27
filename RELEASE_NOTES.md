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
