# Releasing VoiceBuddy

VoiceBuddy ships as a notarized download for Apple silicon Macs, an unsigned
Windows beta for x64 and ARM64, whose Setup brings up Windows' security
prompt, an Android APK, and an iPhone app on TestFlight. Linux stays a source
build.

```ts
voicebuddy.jyu.app                     web/ → Worker voicebuddy-web
├── /                                  the page, English or Chinese (?lang=zh)
├── /privacy
├── /skill.md                          the agent skill the app also installs (web/public/skill.md)
├── /download/mac                      302 → the stable manifest's DMG
├── /download/windows(-arm64)          302 → its Windows Setup
└── /download/android                  302 → the Android manifest's APK
dl.voicebuddy.jyu.app                  R2 bucket voicebuddy-releases
└── voicebuddy/
    ├── desktop/stable.json, dev.json  what the app polls (release-service schema)
    ├── android/stable.json            what the Android app polls
    └── files/<sha256>/VoiceBuddy.dmg  immutable, like VoiceBuddy.zip (the update),
                                       VoiceBuddySetup.exe, voicebuddy.exe and .com,
                                       VoiceBuddy.apk
```

The manifests follow [the release service's schema](../plans/release-service.md);
the updater reads them from `dl.voicebuddy.jyu.app`. On a Mac it installs
only notarized builds signed by team `8HGUT3HC4Z`
([`app/update-requirement.txt`](../../app/update-requirement.txt)). An
installed Windows beta updates from the same manifests, trusting the SHA-256
they name over HTTPS until builds are signed (`AUTHENTICODE_SIGNER` in
`src/updater/windows.rs`). Every channel follows stable until VoiceBuddy
publishes prereleases. Source and `scripts/dev.sh` builds never update
themselves.

## Version

[`app/version.txt`](../../app/version.txt) is VoiceBuddy's version: the app,
its `--version`, the bundle and the microphone driver report it. The crate
version stays the Hex release the fork builds on, so upstream syncs and tests
keep it.

## Publish

1. Raise `app/version.txt` and write `docs/features/releases/<version>.md`.
2. Commit and push `dev`.
3. Build Windows from it: `gh workflow run voicebuddy-windows.yml --ref dev`
   ([the workflow](../../.github/workflows/voicebuddy-windows.yml), about an
   hour).
4. Run [`scripts/publish-release.sh`](../../scripts/publish-release.sh) with
   the signing team, the App Store Connect notary key and a Cloudflare token
   that can write R2.

It refuses a version already published or a commit Windows wasn't built
from, then builds and notarizes the Mac app, uploads it with the Windows
run's files, creates the GitHub release `v<version>`, and switches the
manifests last.
A site change deploys on its own: `wrangler deploy` from `web/`, which also
bundles `web/src` ([the site](../../web/README.md)).

## Android

[`android/scripts/publish.sh`](../../android/scripts/publish.sh) publishes the
APK with the same Cloudflare token:

1. Raise `versionCode` and `versionName` in `android/app/build.gradle.kts` and
   write `docs/features/releases/android-<version>.md`. Its `- ` lines are what
   the app's update card shows.
2. Commit, push `dev` and run the script.

The app checks the manifest itself and opens the APK in the browser; Android
installs it only when it is signed with VoiceBuddy's key. The key lives outside
the repository, in `~/.config/voicebuddy-android` or where
`HEX_ANDROID_PREVIEW_KEYSTORE_PROPERTIES` points. Keep a backup: without it,
nobody who installed the app can update.

## iPhone

[`ios/scripts/testflight.sh`](../../ios/scripts/testflight.sh) archives and
uploads a build with the App Store Connect key. The version is
`MARKETING_VERSION` in `ios/project.yml` and the build number is the UTC time.
Testers inside the team get it once Apple has processed it; people with the
public link get it after Beta App Review, which looks at the first build of
each version.

The website's iPhone buttons open that link,
<https://testflight.apple.com/join/ErRR9PDX>. A new version needs its build added to the
**Public beta** group and submitted for review in App Store Connect.
