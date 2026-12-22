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
out="$build/Shanuuu_Subscription_Tracker.ipa"
mkdir -p "$build" "$stage/Payload"
xcodebuild -project Fashabmu.xcodeproj -target Fashabmu -configuration Release \
  -sdk iphoneos -arch arm64 \
  CONFIGURATION_BUILD_DIR="$build/device" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" build
app="$build/device/Fashabmu.app"
test -d "$app"
test -f "$app/Info.plist"
executable="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Info.plist")"
test -f "$app/$executable"
xcrun lipo -verify_arch arm64 "$app/$executable"
rm -rf "$stage/Payload/Fashabmu.app"
ditto "$app" "$stage/Payload/Fashabmu.app"
rm -f "$out"
(cd "$stage" && /usr/bin/zip -qry "$out" Payload)
unzip -t "$out" >/dev/null
echo "Unsigned device IPA: $out"
