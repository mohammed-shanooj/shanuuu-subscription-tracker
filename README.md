<div align="center">

<img src="Shanuuu/Assets.xcassets/AppIcon.appiconset/AppIcon.png" alt="Shanuuu’s official app icon" width="128" height="128" />

# Shanuuu’s Subscription Tracker

**One place for every subscription.**

A digital subscription management platform designed to bring clarity to recurring expenses, simplify membership organization and help individuals make more informed decisions about their digital services.

[Website](https://shanuuu.xyz) · [Releases](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/releases) · [Documentation](BUILD.md) · [Roadmap](docs/ROADMAP.md)

![iOS](https://img.shields.io/badge/iOS-16%2B-111111?logo=apple)
![Status](https://img.shields.io/badge/status-active%20development-blue)
![Platform](https://img.shields.io/badge/platform-iPhone-lightgrey)
[![Regression checks](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/actions/workflows/ci.yml)

</div>

<div align="center">
  <img src="IMG_5086.png" alt="Product showcase featuring login, subscription management, dashboard, renewal calendar and membership screens in device mockups" width="100%" />
</div>

## Why Shanuuu’s?

### Overview

Shanuuu’s Subscription Tracker is an independently developed software project focused on simplifying the management of digital subscriptions. It brings recurring payments, fixed-term memberships, complimentary access and other subscription arrangements into a unified tracking experience.

The project is designed for individuals who use multiple digital services, including entertainment platforms, productivity tools, educational resources, cloud storage and software memberships. Instead of relying on scattered receipts, separate applications or memory, users can maintain an organized record of their services and upcoming renewal dates.

### The problem

Subscription-based services have become a common part of everyday life. Managing multiple billing cycles, introductory offers and expiration dates can become difficult, particularly when services use different renewal arrangements. Unnoticed renewals and forgotten expiration dates can make it harder to understand ongoing spending.

Shanuuu’s addresses this organizational problem by providing a central place to record subscriptions and plan ahead. It is a tracking tool, not a bank, payment processor or automatic cancellation service.

### Mission and vision

Our mission is to make subscription management simpler, more transparent and accessible. The long-term vision is to develop a reliable cross-platform experience that helps users understand their digital commitments and manage them with greater confidence.

The project prioritizes usability, clear renewal information, responsible handling of user data and continuous improvement. Planned capabilities are evaluated separately from features already implemented.

### Who it is for

- Individuals managing entertainment, music and streaming memberships.
- Students organizing educational tools and complimentary access.
- Professionals tracking productivity software and cloud services.
- Anyone who wants a clearer overview of recurring and fixed-term digital commitments.

## Features

| Feature | Description |
| --- | --- |
| Subscription management | Organize recurring, prepaid, complimentary and lifetime memberships. |
| Renewal calendar | Project upcoming recurring renewal dates. |
| Reminders | Request native iOS notifications before renewals. |
| Service catalog | Browse worldwide and Indian services across eight categories, or add custom services. |
| Account access | Supabase-backed authentication; provider availability depends on configuration. |
| Backup | Export local records before upgrades or account changes. |

### Subscription lifecycle

The tracker is designed around the lifecycle of a membership: adding its details, identifying its billing arrangement, reviewing upcoming dates and updating the record when the membership changes. Recurring plans can project future dates, while prepaid and non-renewing plans can be tracked against their expiration or review dates.

The documented service catalog includes eight categories: Entertainment, Productivity, AI & Software, Education, Music, Cloud & Storage, Security and Others. Custom entries support services outside the catalog.

### How it works

1. Select a service from the catalog or create a custom entry.
2. Record the relevant membership details and renewal arrangement.
3. Review upcoming dates using the renewal calendar.
4. Enable reminders where supported and permitted by the device.
5. Update records when a plan changes, expires or is cancelled externally.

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

### Technical approach

The documented iOS implementation combines a native application shell with web-based interface logic. Supabase provides authentication services, while the documented subscription records remain on-device. Native iOS capabilities support reminders and screenshot OCR. Authentication alone does not establish cloud synchronization.

Development emphasizes renewal-date correctness, compatible application upgrades and reproducible builds. Automated renewal tests cover date calculations; physical-device testing remains necessary for authentication, installation and notification delivery.

### Privacy and responsible development

Users should retain control over their subscription records. The project encourages backups before upgrades and avoids requesting credentials or personal subscription information through public issue reports. Security concerns should be reported through the documented private contact channel.

This section describes development principles rather than a formal privacy policy or a claim of independent security certification.

## Community and contributions

- [Discussions](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/discussions): share ideas and ask questions.
- [Open issues](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/issues): report reproducible problems and find development tasks.
- [Pull requests](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/pulls): review proposed changes; drafts are not shipped features.
- [Release history](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/releases): check distributed builds before installing.

## Project status

This project is under active development. The latest published iOS release is [v1.5 (build 13)](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/releases/tag/v1.5). Main currently declares v1.4 (build 9); the tagged release and main source must be reconciled before the next build. The IPA workflow is private-only and skips builds in this public repository. The v1.5 release notes describe Razorpay Test Mode only; production checkout, cross-device synchronization and automatic subscription discovery should not be assumed available. Authentication and notifications require physical-device verification.

### Future direction

The roadmap includes improvements to subscription entry and renewal reliability, mobile and web usability, authentication verification, secure synchronization research and evaluation of privacy-preserving subscription discovery. Payment integration must be validated before checkout is enabled. These are development objectives, not guaranteed release commitments.

## Documentation

- [Build and upgrade guide](BUILD.md)
- [Version history](CHANGELOG.md)
- [Development roadmap](docs/ROADMAP.md)
- [Contribution guidelines](CONTRIBUTING.md)
- [Security reporting](SECURITY.md)
- [Privacy policy — initial iOS notice](PRIVACY.md)

### Additional resources

- [Frequently asked questions](docs/FAQ.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Installation](docs/INSTALLATION.md)
- [Testing](docs/TESTING.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Support](SUPPORT.md)
- [Community standards](CODE_OF_CONDUCT.md)

## Our Roadmap

See what is planned, what is under development and what has shipped in our [development roadmap](docs/ROADMAP.md). Follow the living backlog in [GitHub Issues](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/issues).

Please review the [contribution guidelines](CONTRIBUTING.md) and [Code of Conduct](CODE_OF_CONDUCT.md) before participating.

## Getting in touch

- [GitHub Issues](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/issues) — bugs and feature requests.
- [GitHub Discussions](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/discussions) — questions and ideas.
- [mohammedshanooj03@gmail.com](mailto:mohammedshanooj03@gmail.com) — project contact.
- [SECURITY.md](SECURITY.md) — private security reporting, not the public tracker.
- [Website](https://shanuuu.xyz) — product information.

Do not include credentials, payment details or personal subscription records in public reports.

## ❤️ Contributors

[<img src="https://github.com/mohammed-shanooj.png?size=64" width="48" height="48" alt="Mohammed Shanooj N S" />](https://github.com/mohammed-shanooj)

**[Mohammed Shanooj N S](https://github.com/mohammed-shanooj)** — Founder and maintainer.

Thank you to everyone who helps improve the project through genuine feedback, testing and contributions. See the [repository contributor history](https://github.com/mohammed-shanooj/shanuuu-subscription-tracker/graphs/contributors) for recorded contributions.

## License

[All Rights Reserved](LICENSE) — original proprietary project materials. Public repository visibility does not constitute an open-source license. Third-party materials retain their respective terms, and applicable GitHub terms and statutory rights remain unaffected.
