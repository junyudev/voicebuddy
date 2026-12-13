package ly.anoma.hex.voicebuddy

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONObject

/** The service's voice options and whether GPT stands in for it. */
internal data class CloudOptions(val polish: Boolean = true, val traditional: Boolean = false, val paragraph: Boolean = false,
                                 val reduceRepetition: Boolean = false, val fallsBackToGpt: Boolean = true) {
    /** As crates/voice-buddy-jni reads them. */
    val bits get() = (if (polish) 1 else 0) or (if (traditional) 2 else 0) or (if (paragraph) 4 else 0) or
        (if (reduceRepetition) 8 else 0)

    fun save(prefs: SharedPreferences) = prefs.edit().putBoolean("cloud.polish", polish)
        .putBoolean("cloud.traditional", traditional).putBoolean("cloud.paragraph", paragraph)
        .putBoolean("cloud.reduceRepetition", reduceRepetition).putBoolean("cloud.gptFallback", fallsBackToGpt).apply()

    companion object {
        fun read(prefs: SharedPreferences) = CloudOptions(prefs.getBoolean("cloud.polish", true),
            prefs.getBoolean("cloud.traditional", false), prefs.getBoolean("cloud.paragraph", false),
            prefs.getBoolean("cloud.reduceRepetition", false), prefs.getBoolean("cloud.gptFallback", true))
        fun of(bits: Int, fallsBackToGpt: Boolean) =
            CloudOptions(bits and 1 != 0, bits and 2 != 0, bits and 4 != 0, bits and 8 != 0, fallsBackToGpt)
    }
}

/** This phone's VoiceBuddy Cloud identity: the configuration a registration or an imported file produced. */
internal class CloudAccount(val configuration: ByteArray) {
    /** Where dictation audio goes, to show the person. */
    val host: String get() = runCatching { JSONObject(configuration.decodeToString()).optString("host") }.getOrDefault("")

    fun save(context: Context) = SecretStore.write(context, NAME, configuration)

    /** Connects and completes the key exchange without sending audio. */
    fun check() { answer(CloudNative.check(configuration)) }

    companion object {
        private const val NAME = "cloud"
        fun load(context: Context) = SecretStore.read(context, NAME)?.let(::CloudAccount)
        fun remove(context: Context) = SecretStore.delete(context, NAME)

        /** Creates and proves a new identity with the service. Reads no hardware identifier. */
        fun register(stop: Stop) = CloudAccount(answer(CloudNative.register(stop.native())).encodeToByteArray())

        /** An imported configuration file: the identity to store and the voice options it carried. */
        fun parse(file: ByteArray, fallsBackToGpt: Boolean): Pair<CloudAccount, CloudOptions> =
            CloudAccount(answer(CloudNative.parse(file)).encodeToByteArray()) to CloudOptions.of(CloudNative.options(file), fallsBackToGpt)

        /** The client's text, or the failure it names. */
        fun answer(reply: Array<String>): String = when (reply[0]) {
            "ok" -> reply[1]
            "connection" -> throw Failure.CloudConnection
            "timeout" -> throw Failure.CloudTimedOut
            "rejected" -> throw Failure.CloudRejected
            "invalid" -> throw Failure.CloudFile
            else -> throw Failure.CloudService
        }
    }
}
