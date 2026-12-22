#!/usr/bin/env bash
# Build a device binary, not a simulator target. Feather must sign with your valid certificate/profile.
set -euo pipefail
cd "$(dirname "$0")"
if [[ "$(uname -s)" != Darwin ]] || ! command -v xcodebuild >/dev/null; then
  echo "A Mac with Xcode is required to compile this iOS application." >&2
  exit 1
fi
root="$(pwd)"
build="$root/build"
stage="$build/staging"
mkdir -p "$build" "$stage/Payload"
xcodebuild -project Shanuuu.xcodeproj -target Shanuuu -configuration Release \
  -sdk iphoneos -arch arm64 \
  CONFIGURATION_BUILD_DIR="$build/device" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" build
app="$build/device/Shanuuu.app"
test -d "$app"
test -f "$app/Info.plist"
plist="$app/Info.plist"
executable="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$plist")"
bundle_id="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$plist")"
version="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$plist")"
build_number="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$plist")"
test "$bundle_id" = "com.shanuuu.subscriptiontracker" || {
  echo "Bundle identifier changed; refusing to create a new installation identity." >&2
  exit 1
}
[[ "$version" =~ ^[0-9]+\.[0-9]+(\.[0-9]+)?$ ]] || { echo "Invalid marketing version" >&2; exit 1; }
[[ "$build_number" =~ ^[0-9]+$ ]] || { echo "Invalid build number" >&2; exit 1; }
test -f "$app/$executable"
xcrun lipo "$app/$executable" -verify_arch arm64
ipa_name="Shanuuu_Subscription_Tracker_v$version.ipa"
out="$build/$ipa_name"
rm -rf "$stage/Payload/Shanuuu.app"
ditto "$app" "$stage/Payload/Shanuuu.app"
rm -f "$out"
(cd "$stage" && /usr/bin/zip -qry "$out" Payload)
unzip -t "$out" >/dev/null
echo "Unsigned device IPA: $out"
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  {
    echo "version=$version"
    echo "build_number=$build_number"
    echo "ipa_name=$ipa_name"
    echo "ipa_path=build/$ipa_name"
    echo "artifact_name=Shanuuu-Subscription-Tracker-v$version-IPA"
  } >> "$GITHUB_OUTPUT"
fi
