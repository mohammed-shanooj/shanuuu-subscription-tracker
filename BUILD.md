# Shanuuu’s Subscription Tracker (iOS source)
This is an Xcode source project, not a compiled IPA. It bundles the tracker for offline use and provides a Photos picker with on-device Apple Vision OCR. It only reads the images you select. iOS does not permit direct enumeration of every App Store subscription or other app's purchases.

## Build an IPA
1. Unzip the project on a Mac with an up-to-date Xcode installation.
2. Open Fashabmu.xcodeproj. In Signing & Capabilities select your own team and use a unique bundle ID if necessary.
3. Select a physical iOS device or Any iOS Device (arm64), and choose Product > Archive.
4. In Organizer, export a development/release-testing IPA using an appropriate provisioning profile and signing identity. For Feather, use an IPA and certificate/profile compatible with your device and signing arrangement. No signing certificates are included.
5. Transfer the exported IPA to Files on the iPhone and import it into Feather. A source ZIP cannot be installed as an IPA.

This native project's Swift build and device installation could not be tested in the Linux development environment. The web tracker and bulk import were tested separately. Existing web data can be transferred by exporting a JSON backup in web Settings and importing it into the native app. The app does not sync with the web version.

## Automated unsigned build for Feather
The included build-ipa.sh must run on macOS with Xcode. Run `bash build-ipa.sh` from the extracted project directory. When it succeeds, the binary is packaged as build/Shanuuu_Subscription_Tracker.ipa. The package is unsigned: Feather will require your valid signing certificate and provisioning profile on the iPhone.

For a cloud build without your own Mac:
1. Create or choose a **private** GitHub repository. The app contains your personal photo, so keep the repository private.
2. Upload the contents of this project (including its hidden .github directory) to the repository root.
3. The workflow runs on a GitHub-hosted macOS runner after a push to main, or manually under Actions > Build unsigned iOS IPA > Run workflow.
4. After a successful run, download the Shanuuu-Subscription-Tracker-IPA artifact from Actions and extract the IPA. Import the IPA into Feather and sign it using your valid certificate/profile.
5. GitHub-hosted macOS runner usage is subject to repository/account allowances and billing settings. Do not add signing keys to the repository; the workflow does not need them.

The build script and workflow have been prepared but an Xcode compile has not been executed in the Linux environment. The IPA is not included.
