# shanuuu-subscription-tracker

It is a subscription tracker developed by me.

**Current version: 1.4 (build 9)** — includes the v1.4 preview authentication and account changes, expanded offline service artwork, existing free tracker features and compatible iPhone installation identity. See [BUILD.md](BUILD.md) for build and upgrade instructions.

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

## v1.3 release (corrected numbering)
- Promotes the v1.4 preview to the private stable release line with marketing version 1.3 and build 8. Google and GitHub OAuth are supported; email verification and recovery depend on configured Supabase SMTP/provider settings. Live sign-in and email delivery require an end-to-end device test.
- Restores remembered sessions without briefly displaying sign-in; editable account name and photo are stored locally per account. Verified email changes require confirmation. Logo bundling attempts official site icons in addition to package marks and App Store artwork. Unavailable marks retain initials.
- Export a backup, sign the unsigned IPA in Feather and install over the existing app using the same effective bundle identifier and compatible signing identity. Paid checkout remains unavailable; no public update feed or cross-device sync is implemented.

The originally numbered v3.0 release was a numbering mistake. The corrected release is v1.3 with the same functionality. Back up records; a lower marketing version may be treated as a downgrade by an installer.

## v1.4 stable release
Promotes the current tracker to official version 1.4 (build 9), preserves v1.3 as a prior private release, and returns release automation to normal increasing-version checks. No feature changes are made in this version-only release. OAuth and SMTP delivery still require real device testing.
