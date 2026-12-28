#!/bin/bash
# CI validates the hardware build without accessing any Apple account or secrets.
set -euo pipefail
cd "$(dirname "$0")/.."
archive="$PWD/build/AIverse-iOS.xcarchive"
mkdir -p build
xcodebuild -project ios/AIverse.xcodeproj -scheme AIverse -configuration Release \
  -destination 'generic/platform=iOS' -sdk iphoneos \
  -derivedDataPath "$PWD/build/ReleaseDerived" -archivePath "$archive" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO archive
app="$archive/Products/Applications/AIverse.app"
test -s "$app/AIverse"
xcrun lipo "$app/AIverse" -verify_arch arm64
plutil -lint "$archive/Info.plist" "$app/Info.plist" "$app/PrivacyInfo.xcprivacy"
python3 - "$app" <<'PY'
import sys, pathlib, plistlib
app = pathlib.Path(sys.argv[1])
info = plistlib.loads((app / "Info.plist").read_bytes())
assert "iPhoneOS" in info["CFBundleSupportedPlatforms"]
assert info["CFBundleIcons"]["CFBundlePrimaryIcon"]["CFBundleIconName"] == "AppIcon"
for name in ("Studio/index.html", "Studio/project.js", "Studio/app.js", "Studio/studio.css", "assist.js", "sky.mp4", "tide.mp4", "sky.webp", "tide.webp", "worlds.webp", "Assets.car"):
    assert (app / name).stat().st_size, name
print("Verified iPhoneOS", info["CFBundleIdentifier"], info["CFBundleShortVersionString"], "build", info["CFBundleVersion"])
PY
echo "Unsigned release archive verified. App Store distribution still requires Apple signing."
