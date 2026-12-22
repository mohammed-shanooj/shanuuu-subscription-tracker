# shanuuu-subscription-tracker

It is a subscription tracker developed by me.

**Current build: 1.2** — official new logo, free access to all existing features, Try PRO membership preview, native notification controls, expanded service directory and flexible plan types. See [BUILD.md](BUILD.md) for build and upgrade instructions.

New versioned IPAs are automatically published to [private GitHub Releases](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/releases) when the marketing version is increased. See BUILD.md for details.

## v1.3 private preview
- First-launch sign-in screen, native Supabase Auth requests and account-specific on-device records.
- Email/password integration and recovery-code screens are implemented, but real customer signup, confirmation, password recovery and Google/Apple providers are not yet activated. The on-device tracker remains accessible so existing local records are not locked away. Export a backup before installing the preview or switching accounts; a new account has separate local records, and no cross-device sync is implemented.
- Account settings include contact support and feedback/review via email to mohammedshanooj03@gmail.com.
- Category symbols are shown in selection, listing and detail views. The build tries to bundle additional matching Simple Icons brand marks locally; unidentified brands show initials. Custom services remain supported.
- The preview is built in the private v1.3-preview branch, not released as the stable v1.3. The home-screen name and bundle identifier remain unchanged.

## v1.3.1 authentication and logo update (private preview)
- Removed the compile-time authentication readiness switches. The native app now checks live Supabase provider settings. Email registration, sign-in and recovery invoke the real auth endpoints; verified email remains required. Google and Apple buttons check the current provider status when tapped and open secure OAuth only after the provider is configured.
- Public provider settings do not show whether SMTP delivery or email templates are correct. Configure and verify the production email service, OAuth redirect allowlist and provider credentials before stable release. See BUILD.md. Existing local records remain accessible with the on-device option.
- Contact Support and Feedback & Review are at the bottom of Settings, both with the same support address.
- Offline brand catalog merges current and older Simple Icons marks, matching full-color SVG Logos, and selected App Store artwork validated by track ID and name. Unknown marks remain initials; no runtime logo tracking or guessed app icons.
