#!/bin/sh
# Uploads this checkout's VoiceBuddy for iPhone to TestFlight (docs/features/release.md).
# Apple signs the upload in the cloud, so this Mac needs no distribution certificate.
#
#   HEX_TEAM_ID=<team> HEX_NOTARY_KEY=<.p8 path> HEX_NOTARY_KEY_ID=<id> \
#   HEX_NOTARY_ISSUER=<uuid> ios/scripts/testflight.sh
#
# The App Store Connect key needs the Admin role. The build number is the UTC
# time, so it always grows; the version is project.yml's MARKETING_VERSION.
set -eu
cd "$(dirname "$0")/.."
: "${HEX_TEAM_ID:?Set HEX_TEAM_ID}"
: "${HEX_NOTARY_KEY:?Set HEX_NOTARY_KEY to an App Store Connect .p8 key}"
: "${HEX_NOTARY_KEY_ID:?Set HEX_NOTARY_KEY_ID}"
: "${HEX_NOTARY_ISSUER:?Set HEX_NOTARY_ISSUER}"

build=$(date -u +%Y%m%d%H%M)
work=.voicebuddy/testflight
archive="$work/VoiceBuddy.xcarchive"
rm -rf "$archive"
mkdir -p "$work"
"${XCODEGEN:-xcodegen}" generate --quiet

xcode() {
  xcodebuild -quiet -allowProvisioningUpdates -authenticationKeyPath "$HEX_NOTARY_KEY" \
    -authenticationKeyID "$HEX_NOTARY_KEY_ID" -authenticationKeyIssuerID "$HEX_NOTARY_ISSUER" "$@"
}
xcode archive -project HEXMobile.xcodeproj -scheme HEXMobile -configuration Release \
  -destination generic/platform=iOS -derivedDataPath "$work/build" -archivePath "$archive" \
  DEVELOPMENT_TEAM="$HEX_TEAM_ID" CURRENT_PROJECT_VERSION="$build"

cat > "$work/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>upload</string>
<key>signingStyle</key><string>automatic</string>
<key>teamID</key><string>$HEX_TEAM_ID</string>
<key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
PLIST
xcode -exportArchive -archivePath "$archive" -exportOptionsPlist "$work/export.plist" -exportPath "$work/export"
echo "Uploaded build $build. App Store Connect takes a few minutes to process it."
