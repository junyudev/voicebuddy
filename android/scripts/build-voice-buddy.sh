#!/bin/sh
# Builds VoiceBuddy Cloud's Rust client (crates/voice-buddy-jni) for Android as
# <out>/arm64-v8a/libvoicebuddy.so. Gradle runs it before packaging (app/build.gradle.kts).
#
#   ANDROID_NDK_HOME=<ndk> android/scripts/build-voice-buddy.sh <out>
set -eu
out=${1:?usage: build-voice-buddy.sh <out>}
root=$(cd "$(dirname "$0")/../.." && pwd)
: "${ANDROID_NDK_HOME:?Set ANDROID_NDK_HOME to the NDK}"
PATH="$HOME/.cargo/bin:$PATH"
bin=$(ls -d "$ANDROID_NDK_HOME"/toolchains/llvm/prebuilt/*/bin | head -1)
target=aarch64-linux-android
export CARGO_TARGET_DIR="$root/target/voice-buddy-android" ANDROID_PLATFORM=android-31
export CC_aarch64_linux_android="$bin/${target}31-clang" AR_aarch64_linux_android="$bin/llvm-ar"
export CARGO_TARGET_AARCH64_LINUX_ANDROID_LINKER="$CC_aarch64_linux_android"
# Android 15 phones with 16 KB pages load only libraries aligned to them.
export CARGO_TARGET_AARCH64_LINUX_ANDROID_RUSTFLAGS="-C link-arg=-Wl,-z,max-page-size=16384"
cd "$root/crates/voice-buddy-jni"
rustup target list --installed | grep -qx "$target" || rustup target add "$target"
cargo build --quiet --locked --release --target "$target"
mkdir -p "$out/arm64-v8a"
cp "$CARGO_TARGET_DIR/$target/release/libvoicebuddy.so" "$out/arm64-v8a/libvoicebuddy.so"
