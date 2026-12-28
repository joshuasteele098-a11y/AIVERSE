#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
xcodebuild -version
plutil -lint ios/AIverse/Info.plist ios/AIverse/PrivacyInfo.xcprivacy ios/AIverse.xcodeproj/project.pbxproj
xcodebuild -project ios/AIverse.xcodeproj -scheme AIverse -configuration Debug \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$PWD/build/Derived" ONLY_ACTIVE_ARCH=NO CODE_SIGNING_ALLOWED=NO build
app="$PWD/build/Derived/Build/Products/Debug-iphonesimulator/AIverse.app"
for file in Studio/index.html Studio/studio.css Studio/app.js Studio/project.js assist.js sky.mp4 tide.mp4 worlds.webp sky.webp tide.webp PrivacyInfo.xcprivacy; do
  test -s "$app/$file"
done
identifier=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist")
device="$(xcrun simctl list devices available -j | python3 -c '
import json,sys
devices=[d for key,items in json.load(sys.stdin)["devices"].items() if ".iOS-" in key for d in items if d["name"].startswith("iPhone") and d["isAvailable"]]
assert devices,"Install an iPhone simulator runtime in Xcode"
print(max(devices,key=lambda d:("Pro Max" in d["name"],d["name"]))["udid"])
')"
if ! xcrun simctl list devices booted | grep -q "$device"; then
  xcrun simctl boot "$device"
  trap 'xcrun simctl shutdown "$device" || true' EXIT
fi
xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" "$app"
run="$(uuidgen | tr '[:lower:]' '[:upper:]')"
xcrun simctl launch --terminate-running-process "$device" "$identifier" -studio-check "$run"
container="$(xcrun simctl get_app_container "$device" "$identifier" data)"
for _ in {1..45}; do
  if test -s "$container/tmp/$run.ok"; then break; fi
  sleep 1
done
xcrun simctl io "$device" screenshot "$PWD/build/AIverse-Discover.png"
test -s "$container/tmp/$run.ok" || { echo "Studio launch or movie export check failed"; exit 1; }
test -s "$container/tmp/$run.mp4"
cp "$container/tmp/$run.mp4" "$PWD/build/AIverse-test.mp4"
echo "Open build/AIverse-Discover.png and check the artwork, cards and controls."
