<div align="center">

<img src="Shanuuu/Assets.xcassets/AppIcon.appiconset/AppIcon.png" alt="Shanuuu’s official app icon" width="128" height="128" />

# Shanuuu’s Subscription Tracker

**One place for every subscription.**

A subscription management app designed to help people understand recurring expenses, organize memberships and stay ahead of renewal dates.

[Website](https://shanuuu.xyz) · [Releases](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/releases) · [Documentation](BUILD.md) · [Roadmap](docs/ROADMAP.md)

![iOS](https://img.shields.io/badge/iOS-16%2B-111111?logo=apple)
![Status](https://img.shields.io/badge/status-active%20development-blue)
![Platform](https://img.shields.io/badge/platform-iPhone-lightgrey)

</div>

## Why Shanuuu’s?

Subscriptions are easy to start and difficult to keep track of. Shanuuu’s brings recurring and fixed-term memberships into a single organized experience, with renewal planning and reminders.

## Features

| Feature | Description |
| --- | --- |
| Subscription management | Organize recurring, prepaid, complimentary and lifetime memberships. |
| Renewal calendar | Project upcoming recurring renewal dates. |
| Reminders | Request native iOS notifications before renewals. |
| Service catalog | Browse worldwide and Indian services across eight categories, or add custom services. |
| Account access | Supabase-backed authentication; provider availability depends on configuration. |
| Backup | Export local records before upgrades or account changes. |

## Get started

| Platform | Availability |
| --- | --- |
| iOS | [GitHub Releases](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/releases) — iOS 16 or later |
| Android | Separate development branch; see available repository builds |
| Web | [Project website](https://shanuuu.xyz) |

iOS release artifacts may be unsigned and require compatible signing and provisioning before installation. Back up existing data before upgrading. This repository does not imply App Store availability.

## Development

The iOS application uses a native WKWebView shell, web-based application logic and Supabase authentication.

```bash
git clone https://github.com/mohammed-shanooj/shanuuu-subscription-tracker.git
cd shanuuu-subscription-tracker
node tests/renewals.test.js
```

On macOS, open `Shanuuu.xcodeproj` in Xcode or run `bash build-ipa.sh`. See [BUILD.md](BUILD.md) for prerequisites, signing and release details.

## Project status

This project is under active development. The default branch documentation previously identified iOS 1.4 (build 9); consult the release assets for distributed versions. Paid checkout, cross-device synchronization and automatic subscription discovery should not be assumed available. Authentication and notifications require physical-device verification.

## Documentation

- [Build and upgrade guide](BUILD.md)
- [Version history](CHANGELOG.md)
- [Development roadmap](docs/ROADMAP.md)
- [Contribution guidelines](CONTRIBUTING.md)
- [Security reporting](SECURITY.md)

### Additional resources

- [Architecture](docs/ARCHITECTURE.md)
- [Installation](docs/INSTALLATION.md)
- [Testing](docs/TESTING.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Support](SUPPORT.md)
- [Community standards](CODE_OF_CONDUCT.md)

## Feedback and support

Report reproducible bugs through [GitHub Issues](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/issues), or contact the project maintainer at mohammedshanooj03@gmail.com. Do not include credentials, payment details or personal subscription records in public reports.

## Licensing

No open-source license is declared here. Third-party artwork and dependencies retain their respective terms.

---

<div align="center">

**Shanuuu’s** · Built to make subscription management simpler.

</div>
