# Shanuuu’s Subscription Tracker — Privacy Policy

**Effective date:** 27 December 2026  
**Version:** 1.1 — iOS, Android and web

Maintained by Mohammed Shanooj N S under the project brand **Manifest Studios LTZ**.

The current public notice is available at [shanuuu.xyz/privacy.html](https://shanuuu.xyz/privacy.html). It describes the documented web deployment, iOS V1.5 and Android V1.0.

## Information and purposes

- Authentication: email, unique account and member identifiers, sign-in provider and supplied or selected profile information. Supabase handles authentication and verification; Google or GitHub may process sign-in data. Auth emails may be delivered through Brevo.
- Subscription records: names, amounts, currencies, renewal dates, billing types, optional notes and links, and reminder preferences.
- Device permissions: selected mobile screenshots are processed using on-device OCR; users review extracted text before saving records. Optional profile photos and notifications depend on the relevant device or browser controls. Receipt text or files may be imported where supported.
- Support: feedback, contact or account-deletion requests may contain details chosen by the requester.

## Storage by platform

| Platform | Subscription records | Profile and session |
| --- | --- | --- |
| Web | Browser cache and account-owned, revisioned Supabase record. Web browsers can sync when connected. | Profile overrides and reminder history are browser-local. Remember-me stores a refresh token in local storage; otherwise session storage is used. |
| iOS V1.5 | Account-scoped device storage; no automatic native-to-web sync. | Local custom profile; optional Keychain-backed remembered token. |
| Android V1.0 | Account-scoped device storage; no automatic native-to-web sync. | Local custom profile; encrypted, Android Keystore-backed remembered token. |

Backups and calendar exports are separate user-controlled copies. Browser caches or native records can remain after sign-out. Export and protect your data before clearing it or upgrading.

## Providers and payments

Supabase supplies authentication and server data. Google, GitHub and Brevo may process data in the relevant sign-in or email flow. Site hosting and service providers may process technical request information for operation, security and delivery. The mobile development versions use **Razorpay Test Mode only**; simulated checkout can process test identifiers, plan choices and status, but no real funds are charged or real entitlements granted. Web checkout and live production billing are not enabled.

Provider notices: [Supabase](https://supabase.com/privacy), [Google](https://policies.google.com/privacy), [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), [Brevo](https://www.brevo.com/legal/privacypolicy/), [Razorpay](https://razorpay.com/privacy/).

## Your choices and account deletion

Edit profiles, control notification permission, export and restore backups, and remove saved plans through Settings. On web, clearing plans is a sync change that can remove the cloud plan snapshot. Native local copies and exports are separate.

Account deletion is currently a manual support process. Sign in → Settings → Privacy & account data → Danger zone → Request account deletion, or email [mohammedshanooj03@gmail.com](mailto:mohammedshanooj03@gmail.com?subject=Shanuuu%27s%20account%20deletion%20request) from the associated email address. Include your member ID if available, not a password or verification code. Support must verify identity before deleting an account. Sending a request does not immediately delete the account, erase independent local copies or cancel third-party subscriptions.

## Retention and security

Account data and synced web records are retained to provide service until removed through applicable controls or the deletion process. Exact server backup, operational-log and payment-test retention periods are under review; no specific deletion deadline is represented as implemented. Independent copies may persist. Report security issues privately and do not publish credentials, payment information or personal subscription records in issues. No independent security certification is claimed.

Contact: [mohammedshanooj03@gmail.com](mailto:mohammedshanooj03@gmail.com). Project: [shanuuu.xyz](https://shanuuu.xyz). The policy describes current functionality and known limitations, not a completed legal compliance assessment.
