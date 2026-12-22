#!/usr/bin/env bash
# Never overwrite an existing release, tag or asset.
set -euo pipefail
: "${GITHUB_REPOSITORY:?}" "${GITHUB_SHA:?}" "${VERSION:?}" "${BUILD_NUMBER:?}" "${IPA_NAME:?}"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+(\.[0-9]+)?$ ]]
[[ "$BUILD_NUMBER" =~ ^[0-9]+$ ]]
[[ "$IPA_NAME" == "Shanuuu_Subscription_Tracker_v$VERSION.ipa" ]]
tag="v$VERSION"
ipa="dist/$IPA_NAME"
test -f "$ipa"
unzip -t "$ipa" >/dev/null
# Read the packaged Info.plist rather than trusting a file name or CI output.
python3 - "$ipa" "$VERSION" "$BUILD_NUMBER" <<'PY'
import sys, zipfile, plistlib, struct
ipa, version, build = sys.argv[1:]
with zipfile.ZipFile(ipa) as z:
    p = "Payload/Shanuuu.app/"
    info = plistlib.loads(z.read(p+"Info.plist"))
    assert info["CFBundleIdentifier"] == "com.shanuuu.subscriptiontracker"
    assert info["CFBundleShortVersionString"] == version
    assert info["CFBundleVersion"] == build
    assert info["DTPlatformName"] == "iphoneos"
    assert struct.unpack("<II", z.read(p+info["CFBundleExecutable"])[:8]) == (0xfeedfacf, 0x100000c)
PY
visibility="$(gh repo view "$GITHUB_REPOSITORY" --json visibility --jq .visibility)"
if [[ "$visibility" != PRIVATE ]]; then
  echo "::error::Privacy guard: release publishing is allowed only in a private repository."
  exit 1
fi
releases="$(gh release list --repo "$GITHUB_REPOSITORY" --limit 1000 --json tagName,isDraft,isPrerelease)"
if jq -e --arg tag "$tag" 'any(.[]; .tagName == $tag)' <<< "$releases" >/dev/null; then
  echo "Release $tag already exists. Left unchanged; IPA remains in Actions artifacts."
  if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
    echo "Release $tag already exists. Left unchanged; download this build from Actions artifacts. Increment the marketing version and build number for a new release." >> "$GITHUB_STEP_SUMMARY"
  fi
  exit 0
fi
# Reject an existing unmatched tag instead of attaching a build to the wrong commit.
tags="$(gh api --paginate "repos/$GITHUB_REPOSITORY/tags?per_page=100" --jq '.[].name')"
if grep -Fxq "$tag" <<< "$tags"; then
  echo "::warning::Tag $tag already exists without a release. Left unchanged; create its release from the correct historical build, or increment version for a new release."
  exit 0
fi
# Reject a version that is older than or equal to any published stable release.
if ! RELEASES_JSON="$releases" python3 - "$VERSION" <<'PY'
import json, os, re, sys
def numeric(s):
    x=tuple(map(int,s.lstrip("v").split(".")))
    return x+(0,)*(3-len(x))
target=numeric(sys.argv[1])
latest=[numeric(r["tagName"]) for r in json.loads(os.environ["RELEASES_JSON"])
        if not r["isDraft"] and not r["isPrerelease"] and re.fullmatch(r"v[0-9]+\.[0-9]+(?:\.[0-9]+)?",r["tagName"])]
if latest and target<=max(latest): sys.exit(1)
PY
then
  echo "::warning::Version $VERSION is not newer than the last published stable release. Left releases unchanged."
  exit 0
fi
# Create one unsigned IPA, with a SHA-256 checksum, attached to the exact code commit.
(cd dist && sha256sum "$IPA_NAME" > "$IPA_NAME.sha256")
gh release create "$tag" "$ipa" "$ipa.sha256" \
  --repo "$GITHUB_REPOSITORY" \
  --target "$GITHUB_SHA" \
  --title "Shanuuu’s V$VERSION" \
  --notes "Version $VERSION (build $BUILD_NUMBER). Unsigned ARM64 iOS IPA. Sign and install with Feather using the same effective bundle identifier and compatible signing identity. Back up your data before updating." \
  --generate-notes --latest
if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  printf 'Published private release [%s](https://github.com/%s/releases/tag/%s). Download the IPA while signed into GitHub.\n' "$tag" "$GITHUB_REPOSITORY" "$tag" >> "$GITHUB_STEP_SUMMARY"
fi
