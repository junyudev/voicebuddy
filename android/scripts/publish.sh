#!/bin/sh
# Publishes VoiceBuddy for Android (docs/features/release.md): builds and signs
# the APK, uploads it to R2 behind dl.voicebuddy.jyu.app, creates the GitHub
# release android-v<version>, and only then points the channel's manifest at
# it, which is when the app and the website's download see it.
#
#   CLOUDFLARE_API_TOKEN=<token> CLOUDFLARE_ACCOUNT_ID=<id> android/scripts/publish.sh
#
# versionCode and versionName are app/build.gradle.kts's; the notes, one line
# per change for the app's update card, are docs/features/releases/android-<version>.md.
# Needs JDK 21, the Android SDK, gh signed in, wrangler, jq and the signing key
# (docs/features/release.md). Android only updates to APKs signed with that same key.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
gradle="$root/android/app/build.gradle.kts"
version=$(sed -n 's/^ *versionName = "\(.*\)"$/\1/p' "$gradle")
code=$(sed -n 's/^ *versionCode = \([0-9]*\)$/\1/p' "$gradle")
minsdk=$(sed -n 's/^ *minSdk = \([0-9]*\)$/\1/p' "$gradle")
notes="$root/docs/features/releases/android-$version.md"
repo=junyudev/voicebuddy
bucket=voicebuddy-releases
host=https://dl.voicebuddy.jyu.app
manifest=voicebuddy/android/stable.json
# The signing certificate's SHA-256.
signer=e171480a9b1ac6b5b92b20df89d51be2ad9bfb6ee674332db4fef9de021b535d

die() {
  echo "$*" >&2
  exit 1
}

: "${CLOUDFLARE_API_TOKEN:?Set CLOUDFLARE_API_TOKEN to a token that can write R2}"
: "${CLOUDFLARE_ACCOUNT_ID:?Set CLOUDFLARE_ACCOUNT_ID}"
: "${ANDROID_HOME:=$HOME/Library/Android/sdk}"
export ANDROID_HOME
[ -f "$notes" ] || die "Write the release notes at docs/features/releases/android-$version.md first."
published=$(curl -fsS "$host/$manifest" 2>/dev/null | jq -r .versionCode || true)
[ "$code" -gt "${published:-0}" ] || die "versionCode $code is not above the published $published."
if gh release view "android-v$version" --repo "$repo" >/dev/null 2>&1; then
  die "GitHub release android-v$version already exists."
fi

(cd "$root/android" && ./gradlew -q :app:assemblePreview) >&2
apk="$root/android/app/build/outputs/apk/preview/app-preview.apk"
tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
"$tools/apksigner" verify --print-certs "$apk" | grep -q "SHA-256 digest: $signer" ||
  die "The APK isn't signed with VoiceBuddy's key."
"$tools/aapt2" dump badging "$apk" |
  grep -q "^package: name='app.jyu.voicebuddy.mobile' versionCode='$code' versionName='$version'" ||
  die "The APK isn't VoiceBuddy $version ($code)."

sha=$(shasum -a 256 "$apk" | cut -d' ' -f1)
key="voicebuddy/files/$sha/VoiceBuddy.apk"
if ! curl -fsSI "$host/$key" >/dev/null 2>&1; then
  wrangler r2 object put "$bucket/$key" --remote --file "$apk" \
    --content-type application/vnd.android.package-archive \
    --content-disposition 'attachment; filename="VoiceBuddy.apk"' \
    --cache-control "public, max-age=31536000, immutable" >&2
fi
work=$(mktemp -d "${TMPDIR:-/tmp}/voicebuddy-android.XXXXXX")
trap 'rm -rf "$work"' EXIT HUP INT TERM
cp "$apk" "$work/voicebuddy-$version-android.apk"
gh release create "android-v$version" "$work/voicebuddy-$version-android.apk" --repo "$repo" \
  --target "$(git -C "$root" rev-parse HEAD)" --latest=false \
  --title "VoiceBuddy for Android $version" --notes-file "$notes" >&2

jq -n --argjson code "$code" --arg version "$version" --argjson minsdk "$minsdk" \
  --arg date "$(date -u +%Y-%m-%d)" --arg url "$host/$key" --argjson size "$(stat -f%z "$apk")" --arg sha "$sha" \
  --rawfile notes "$notes" '{
    versionCode: $code, versionName: $version, version: $version, minSdk: $minsdk, published: $date,
    apk: {url: $url, size: $size, sha256: $sha},
    notes: [$notes | split("\n")[] | select(startswith("- ")) | ltrimstr("- ")]
  }' > "$work/stable.json"
wrangler r2 object put "$bucket/$manifest" --remote --file "$work/stable.json" \
  --content-type application/json --cache-control no-cache >&2
live=$(curl -fsS "$host/$manifest?v=$code" | jq -r .versionCode)
[ "$live" = "$code" ] || die "The manifest still names $live."
echo "Published VoiceBuddy for Android $version: https://voicebuddy.jyu.app/download/android"
