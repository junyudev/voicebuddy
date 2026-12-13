package ly.anoma.hex.speech

import android.content.Context
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import ly.anoma.hex.BuildConfig

/** Debug builds only, as HEX_AUDIO_FIXTURE is on a computer: a 16 kHz mono 16-bit WAV pushed to the app's own files as
 * audio-fixture.wav (android/docs/voicebuddy.md) is heard in the microphone's place, in real time, from each dictation's start. */
internal class AudioFixture private constructor(private val samples: ShortArray) {
    /** Replaces the [n] samples just recorded at [from]: silence once the file has ended. */
    fun over(pcm: ShortArray, from: Int, n: Int) { for (i in from until from + n) pcm[i] = samples.getOrElse(i) { 0 } }

    companion object {
        private const val HEADER = 44
        fun find(context: Context): AudioFixture? {
            if (!BuildConfig.DEBUG) return null
            val bytes = context.getExternalFilesDir(null)?.let { File(it, "audio-fixture.wav") }?.takeIf { it.isFile }?.readBytes() ?: return null
            val shorts = ByteBuffer.wrap(bytes, HEADER, bytes.size - HEADER).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
            return AudioFixture(ShortArray(shorts.remaining()).also(shorts::get))
        }
    }
}
