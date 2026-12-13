//! Java interface to the VoiceBuddy Cloud client for the Android app and
//! keyboard (`ly.anoma.hex.voicebuddy.CloudNative`).
//!
//! Calls that reach the service block their thread until it answers, so the
//! app makes them on its transcription thread or a worker. An answer is
//! `[status, text]`: the transcript, the configuration, the words heard before
//! a failure, or a message naming the problem. Handles are pointers the Kotlin
//! wrappers free once. Nothing here logs, reads the microphone or writes files.

use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::{Arc, Mutex, PoisonError};

use jni::JNIEnv;
use jni::objects::{JByteArray, JClass, JObject, JShortArray, JString};
use jni::sys::{jboolean, jbyteArray, jint, jlong, jobjectArray, jstring};
use voice_buddy::{Canceller, Config, Failed, Failure, Options, Session};

/// Stops one job: its registration, its whole-clip request, or the end of its
/// live session. Cancelling before the work starts stops it as it starts.
#[derive(Default)]
struct Stop {
    own: Canceller,
    ending: Mutex<(bool, Option<Canceller>)>,
}

impl Stop {
    fn cancel(&self) {
        self.own.cancel();
        let mut ending = self.ending.lock().unwrap_or_else(PoisonError::into_inner);
        ending.0 = true;
        if let Some(session) = &ending.1 {
            session.cancel();
        }
    }
    fn follow(&self, session: Canceller) {
        let mut ending = self.ending.lock().unwrap_or_else(PoisonError::into_inner);
        if ending.0 {
            session.cancel();
        }
        ending.1 = Some(session);
    }
}

type Answer = (&'static str, String);

fn failed(failure: &Failure, text: String) -> Answer {
    let status = match failure {
        Failure::Connection(_) => "connection",
        Failure::TimedOut => "timeout",
        Failure::Rejected(_) => "rejected",
        Failure::Service(_) | Failure::Internal(_) => "service",
    };
    (status, text)
}

fn transcript(result: Result<String, Failed>) -> Answer {
    match result {
        Ok(text) => ("ok", text),
        Err(ended) => failed(&ended.failure, ended.heard),
    }
}

fn identity(config: &Config) -> String {
    String::from_utf8_lossy(&config.to_json()).into_owned()
}

/// The voice options as Kotlin's `CloudOptions.bits` packs them.
fn options(config: &Config, bits: jint) -> Options {
    Options {
        polish: bits & 1 != 0,
        traditional: bits & 2 != 0,
        paragraph: bits & 4 != 0,
        reduce_redundancy: bits & 8 != 0,
        ..config.options()
    }
}

fn bits(options: Options) -> i32 {
    i32::from(options.polish)
        | i32::from(options.traditional) << 1
        | i32::from(options.paragraph) << 2
        | i32::from(options.reduce_redundancy) << 3
}

fn parse(env: &JNIEnv, bytes: &JByteArray) -> Result<Config, Answer> {
    let bytes = env
        .convert_byte_array(bytes)
        .map_err(|_| ("invalid", String::new()))?;
    Config::parse(&bytes).map_err(|error| ("invalid", error.to_string()))
}

fn samples(env: &JNIEnv, pcm: &JShortArray, from: jint, count: jint) -> Vec<f32> {
    let mut shorts = vec![0i16; usize::try_from(count).unwrap_or(0)];
    if env.get_short_array_region(pcm, from, &mut shorts).is_err() {
        return Vec::new();
    }
    shorts.iter().map(|s| f32::from(*s) / 32_768.0).collect()
}

/// A panic never crosses into Java; it reads as the service failing.
fn answer(env: &mut JNIEnv, call: impl FnOnce(&mut JNIEnv) -> Answer) -> jobjectArray {
    let (status, text) = catch_unwind(AssertUnwindSafe(|| call(env)))
        .unwrap_or_else(|_| ("service", String::new()));
    let build = |env: &mut JNIEnv| -> jni::errors::Result<jobjectArray> {
        let array = env.new_object_array(2, "java/lang/String", JObject::null())?;
        for (index, value) in [(0, status), (1, text.as_str())] {
            let value = env.new_string(value.replace('\0', ""))?;
            env.set_object_array_element(&array, index, value)?;
        }
        Ok(array.into_raw())
    };
    build(env).unwrap_or(std::ptr::null_mut())
}

/// # Safety
/// `handle` is 0 or came from `Box::into_raw` for a `T` still alive.
unsafe fn borrow<'a, T>(handle: jlong) -> Option<&'a T> {
    unsafe { (handle as *const T).as_ref() }
}

/// # Safety
/// As [`borrow`]; the handle is not used again.
unsafe fn take<T>(handle: jlong) -> Option<Box<T>> {
    (handle != 0).then(|| unsafe { Box::from_raw(handle as *mut T) })
}

/// Feeding (the recorder's thread) and reading words (the same) share the session.
type Live = Mutex<Session>;

macro_rules! native {
    ($name:ident($env:ident, $($arg:ident: $type:ty),*) -> $out:ty $body:block) => {
        #[unsafe(no_mangle)]
        pub extern "system" fn $name<'l>(mut $env: JNIEnv<'l>, _: JClass<'l>, $($arg: $type),*) -> $out {
            // Some bodies only read.
            let $env = &mut $env;
            $body
        }
    };
}

// Validates a configuration file: `[ok, the JSON to store]`, else `[invalid, why]`.
native!(Java_ly_anoma_hex_voicebuddy_CloudNative_parse(env, file: JByteArray<'l>) -> jobjectArray {
    answer(env, |env| match parse(env, &file) {
        Ok(config) => ("ok", identity(&config)),
        Err(problem) => problem,
    })
});

// The voice options a configuration carries, as bits.
native!(Java_ly_anoma_hex_voicebuddy_CloudNative_options(env, file: JByteArray<'l>) -> jint {
    parse(env, &file).map_or(1, |config| bits(config.options()))
});

// Creates and proves this installation's own identity. Reads no hardware identifier.
native!(Java_ly_anoma_hex_voicebuddy_CloudNative_register(env, stop: jlong) -> jobjectArray {
    let stop = unsafe { borrow::<Stop>(stop) };
    answer(env, |_| match voice_buddy::register(stop.map(|s| &s.own)) {
        Ok(config) => ("ok", identity(&config)),
        Err(failure) => failed(&failure, String::new()),
    })
});

// Connects and completes the key exchange without sending audio.
native!(Java_ly_anoma_hex_voicebuddy_CloudNative_check(env, file: JByteArray<'l>) -> jobjectArray {
    answer(env, |env| match parse(env, &file) {
        Err(problem) => problem,
        Ok(config) => match voice_buddy::check(&config) {
            Ok(()) => ("ok", String::new()),
            Err(failure) => failed(&failure, String::new()),
        },
    })
});

// Sends a whole 16 kHz mono clip and waits for its text.
native!(Java_ly_anoma_hex_voicebuddy_CloudNative_transcribe(
    env, file: JByteArray<'l>, choices: jint, pcm: JShortArray<'l>, count: jint, stop: jlong
) -> jobjectArray {
    let stop = unsafe { borrow::<Stop>(stop) };
    answer(env, |env| match parse(env, &file) {
        Err(problem) => problem,
        Ok(config) => {
            let options = options(&config, choices);
            let clip = samples(env, &pcm, 0, count);
            transcript(voice_buddy::transcribe(Arc::new(config), options, &clip, stop.map(|s| &s.own), |_| {}))
        }
    })
});

// Starts streaming a recording as it is heard, or 0. Feeding never waits for the network.
native!(Java_ly_anoma_hex_voicebuddy_CloudNative_start(env, file: JByteArray<'l>, choices: jint) -> jlong {
    let Ok(config) = parse(env, &file) else { return 0 };
    let options = options(&config, choices);
    catch_unwind(AssertUnwindSafe(|| Session::start(Arc::new(config), options)))
        .map_or(0, |session| Box::into_raw(Box::new(Live::new(session))) as jlong)
});

native!(Java_ly_anoma_hex_voicebuddy_CloudNative_feed(
    env, live: jlong, pcm: JShortArray<'l>, from: jint, count: jint
) -> () {
    if let Some(live) = unsafe { borrow::<Live>(live) } {
        let samples = samples(env, &pcm, from, count);
        let _ = catch_unwind(AssertUnwindSafe(|| {
            live.lock().unwrap_or_else(PoisonError::into_inner).feed(&samples);
        }));
    }
});

// The words heard so far when they changed since the last call, else null.
native!(Java_ly_anoma_hex_voicebuddy_CloudNative_words(env, live: jlong) -> jstring {
    unsafe { borrow::<Live>(live) }
        .and_then(|live| live.lock().unwrap_or_else(PoisonError::into_inner).take_update())
        .and_then(|update| env.new_string(update.text.replace('\0', "")).ok())
        .map_or(std::ptr::null_mut(), JString::into_raw)
});

native!(Java_ly_anoma_hex_voicebuddy_CloudNative_failed(_env, live: jlong) -> jboolean {
    unsafe { borrow::<Live>(live) }
        .is_some_and(|live| live.lock().unwrap_or_else(PoisonError::into_inner).failure().is_some())
        .into()
});

// Ends the audio and waits for the final text. The handle is spent.
native!(Java_ly_anoma_hex_voicebuddy_CloudNative_finish(env, live: jlong, stop: jlong) -> jobjectArray {
    let live = unsafe { take::<Live>(live) };
    let stop = unsafe { borrow::<Stop>(stop) };
    answer(env, |_| {
        let Some(live) = live else { return ("service", String::new()) };
        let pending = live.into_inner().unwrap_or_else(PoisonError::into_inner).finish();
        if let Some(stop) = stop {
            stop.follow(pending.canceller());
        }
        transcript(pending.wait(|_| {}))
    })
});

// Ends a session without its final text.
native!(Java_ly_anoma_hex_voicebuddy_CloudNative_free(_env, live: jlong) -> () {
    drop(unsafe { take::<Live>(live) });
});

// A 16 kHz mono clip as Ogg Opus at 24 kbps, the format GPT dictation uploads, or null.
native!(Java_ly_anoma_hex_voicebuddy_CloudNative_oggOpus(env, pcm: JShortArray<'l>, count: jint) -> jbyteArray {
    let clip = samples(env, &pcm, 0, count);
    catch_unwind(|| voice_buddy::ogg::encode(&clip))
        .ok()
        .and_then(Result::ok)
        .and_then(|encoded| env.byte_array_from_slice(&encoded).ok())
        .map_or(std::ptr::null_mut(), JByteArray::into_raw)
});

native!(Java_ly_anoma_hex_voicebuddy_CloudNative_newStop(_env,) -> jlong {
    Box::into_raw(Box::<Stop>::default()) as jlong
});

native!(Java_ly_anoma_hex_voicebuddy_CloudNative_stop(_env, stop: jlong) -> () {
    if let Some(stop) = unsafe { borrow::<Stop>(stop) } {
        stop.cancel();
    }
});

native!(Java_ly_anoma_hex_voicebuddy_CloudNative_freeStop(_env, stop: jlong) -> () {
    drop(unsafe { take::<Stop>(stop) });
});
