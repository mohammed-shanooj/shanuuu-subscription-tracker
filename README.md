# Shanuuu’s Subscription Tracker — v2.0 draft
Unpublished local source checkpoint. This is NOT a release or installable IPA.
- Version 2.0, build 10. Bundle identifier and Home Screen name remain unchanged.
- Original white interface with account details, profile editing, membership, notifications, backup, account-data export, session controls, cancellation/refund guides, support, review, feedback form and invitation.
- Signed-in, email-confirmed accounts only. No guest access. Email, Google, GitHub provider order. Back arrow on signup, email-code, password recovery and verification screens. Email-code registration is allowed if Supabase permits verified email registration.
- Email code resend for signup, email sign-in and forgotten-password recovery: 60-second countdown after a request and a native cooldown on repeat requests. No guarantee of email delivery; the configured SMTP service and templates must work.
- Existing signed-in accounts retain local records. Older unsigned records are not deleted or silently assigned; signed-in users can export a previous device-only backup after confirming ownership. Back up before upgrading.
- Optional 30-day PRO preview. Existing four price choices remain informational; no checkout, purchase restoration, voucher redemption or automatic billing. All existing features remain free. Existing preview dates are retained and use the 30-day duration.
- Support and feedback open an email composer. White feedback form includes Feature, Bug, Other and optional reply address; Rate opens a dedicated review form. Account deletion is a support request, not instant self-service. Data download uses iOS sharing; device controls revoke refresh sessions but cannot enumerate remote devices.
- Physical iPhone testing and live SMTP delivery verification still required.
- No GitHub posting, CI build or IPA compiled for v2.0. Draft workflow disabled to prevent accidental release.
See BUILD.md for the verification checklist.
