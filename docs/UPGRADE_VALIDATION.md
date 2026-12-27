# iOS upgrade validation

Related: #8. Use a test device and synthetic records.

- Record installed version, effective bundle identifier and signing identity before upgrading.
- Export a backup and verify it is readable before installing another build.
- Include monthly, annual and non-renewing records with known dates.
- Upgrade with compatible signing; compare record counts, dates and reminder settings.
- If installation fails, preserve the existing installation and backup; do not uninstall as a first troubleshooting step.
- Record pass/fail and observed data loss separately. Never publish personal backup contents.

See [Installation](INSTALLATION.md). No upgrade results are asserted here.
