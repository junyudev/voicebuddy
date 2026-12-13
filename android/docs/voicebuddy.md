# VoiceBuddy on Android

Part of [the Android app](../README.md). [Releasing](../../docs/features/release.md#android)
and [identity](../../docs/features/branding.md#android) cover the APK and its names.

## Speech

**Settings › Dictation › Speech** chooses where recordings are transcribed, as on
[iPhone](../../ios/docs/dictation.md). Setup offers VoiceBuddy Cloud first and
the model on this phone second; the phone's model downloads only when chosen.
Each recording keeps the choice it started with.

- **VoiceBuddy Cloud** streams the audio while you speak, so its words show in
  the strip. The client is the desktop's Rust one (`crates/voice-buddy`) behind
  JNI (`crates/voice-buddy-jni`); Gradle's `BuildVoiceBuddy` task runs
  `scripts/build-voice-buddy.sh`, which needs `cargo` with the
  `aarch64-linux-android` target.
- **GPT** signs in to ChatGPT with a device code and keeps that session on this
  phone. When VoiceBuddy Cloud is set up too, it supplies the live words (off
  with **Live words**), and GPT stands in for a dictation
  the Cloud couldn't finish (off with **Fall back to GPT**).
- **Buddy** edits what you just said, or proposes a rule that waits for your OK
  above the keys, or on Home when the keyboard is gone. It needs GPT.

The Kotlin lives in `app/src/main/java/ly/anoma/hex/voicebuddy`. `HexSpeech`
picks the service for the shared recorder, `SpeechSetup` registers and signs in,
and `SecretStore` seals both identities with a Keystore key, outside backups.

## Try it without a microphone

Debug builds hear a file instead of the microphone, in real time, from each
dictation's start:

```sh
adb push speech.wav /sdcard/Android/data/app.jyu.voicebuddy.mobile.debug/files/audio-fixture.wav
```

It is 16 kHz mono 16-bit WAV with a 44-byte header. Delete it to use the
microphone again.
