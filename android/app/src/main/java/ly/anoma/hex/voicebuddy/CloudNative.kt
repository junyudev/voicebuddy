package ly.anoma.hex.voicebuddy

/** VoiceBuddy Cloud's Rust client (crates/voice-buddy-jni), the one the Mac, Windows, Linux and iPhone use. Calls that
 * reach the service block their thread; their answer is [status, text]. */
internal object CloudNative {
    init { System.loadLibrary("voicebuddy") }
    external fun parse(file: ByteArray): Array<String>
    external fun options(file: ByteArray): Int
    external fun register(stop: Long): Array<String>
    external fun check(file: ByteArray): Array<String>
    external fun transcribe(file: ByteArray, options: Int, pcm: ShortArray, count: Int, stop: Long): Array<String>
    external fun start(file: ByteArray, options: Int): Long
    external fun feed(live: Long, pcm: ShortArray, from: Int, count: Int)
    external fun words(live: Long): String?
    external fun failed(live: Long): Boolean
    external fun finish(live: Long, stop: Long): Array<String>
    external fun free(live: Long)
    external fun oggOpus(pcm: ShortArray, count: Int): ByteArray?
    external fun newStop(): Long
    external fun stop(stop: Long)
    external fun freeStop(stop: Long)
}

/** One job the person can discard: [cancel], from any thread, ends whatever part of it is running (the service's request,
 * GPT's connection) and keeps the rest from starting. */
internal class Stop : AutoCloseable {
    private var handle = 0L
    private var ending: (() -> Unit)? = null
    @Volatile var cancelled = false
        private set

    /** The native handle, made when the service is first asked. */
    @Synchronized fun native(): Long {
        if (handle == 0L) { handle = CloudNative.newStop(); if (cancelled) CloudNative.stop(handle) }
        return handle
    }
    /** What ends the step running now ([end] at once when the job was already discarded); null once it is over. */
    @Synchronized fun during(end: (() -> Unit)?) { ending = end; if (cancelled) end?.invoke() }
    @Synchronized fun cancel() {
        cancelled = true
        if (handle != 0L) CloudNative.stop(handle)
        ending?.invoke()
    }
    @Synchronized override fun close() { ending = null; if (handle != 0L) CloudNative.freeStop(handle); handle = 0L }
}

/** A recording streamed to VoiceBuddy Cloud as it is heard. The recorder feeds and reads it; the transcription thread, or a
 * discarded dictation, ends it once. */
internal class CloudSession private constructor(private var handle: Long) {
    @Synchronized fun feed(pcm: ShortArray, from: Int, count: Int) { if (handle != 0L) CloudNative.feed(handle, pcm, from, count) }
    /** The words heard so far when they changed since the last call. */
    @Synchronized fun words(): String? = if (handle != 0L) CloudNative.words(handle) else null
    @Synchronized private fun take() = handle.also { handle = 0L }
    /** Ends the audio and waits for the text; null when the session was already over. */
    fun finish(stop: Stop): Array<String>? = take().takeIf { it != 0L }?.let { CloudNative.finish(it, stop.native()) }
    fun close() { take().takeIf { it != 0L }?.let(CloudNative::free) }

    companion object {
        fun start(account: CloudAccount, options: CloudOptions): CloudSession? =
            CloudNative.start(account.configuration, options.bits).takeIf { it != 0L }?.let(::CloudSession)
    }
}
