package ly.anoma.hex.voicebuddy

import android.content.Context
import android.content.SharedPreferences
import ly.anoma.hex.speech.Style
import org.json.JSONArray
import java.time.LocalDate
import java.time.ZoneId

/** Where dictation audio is transcribed. Cloud and GPT are chosen only once they are set up. */
internal enum class SpeechBackend { Cloud, Gpt, Local }

/** A recording that leaves the phone, as it was set when it started: switching away never uploads one in progress. */
internal class RemoteDictation(val backend: SpeechBackend, val cloud: CloudOptions, val gpt: GptDictation?,
                               /** Whether VoiceBuddy Cloud hears it live, for its words or its text. */
                               val streams: Boolean)

/** Settings › Dictation › Speech: which service hears dictation, its options, and Buddy's rules. */
internal class RemoteSettings(private val context: Context) {
    val prefs: SharedPreferences = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)

    var backend: SpeechBackend
        get() = SpeechBackend.entries.firstOrNull { it.name == prefs.getString("backend", null) } ?: SpeechBackend.Local
        set(value) { prefs.edit().putString("backend", value.name).remove("buddy.review").apply() }
    var cloud: CloudOptions
        get() = CloudOptions.read(prefs)
        set(value) = value.save(prefs)
    /** VoiceBuddy Cloud, when set up, shows the words heard while a GPT dictation records. */
    var liveWords: Boolean
        get() = prefs.getBoolean("gpt.liveWords", true)
        set(value) { prefs.edit().putBoolean("gpt.liveWords", value).apply() }
    var fast: Boolean
        get() = prefs.getBoolean("gpt.fast", true)
        set(value) { prefs.edit().putBoolean("gpt.fast", value).apply() }
    /** Buddy comes with GPT: on until turned off. */
    var buddy: Boolean
        get() = prefs.getBoolean("gpt.buddy", true)
        set(value) { prefs.edit().putBoolean("gpt.buddy", value).apply() }

    fun prompt(prompt: Prompt) = prefs.getString("prompt." + prompt.key, null) ?: prompt.original
    /** Saves an edited prompt; the original, or nothing, goes back to following VoiceBuddy's. */
    fun setPrompt(prompt: Prompt, text: String) {
        val edit = prefs.edit()
        if (text.isBlank() || text == prompt.original || text.encodeToByteArray().size > Prompt.MAX_BYTES) edit.remove("prompt." + prompt.key)
        else edit.putString("prompt." + prompt.key, text)
        edit.apply()
    }

    val rules: List<String>
        get() = prefs.getString("buddy.rules", null)?.let { runCatching { JSONArray(it).strings() }.getOrNull() }.orEmpty()
    private fun save(rules: List<String>) {
        prefs.edit().putString("buddy.rules", JSONArray(rules).toString()).remove("buddy.review").apply()
    }
    /** The rule change waiting for the person's answer. */
    val review: BuddyChange?
        get() = prefs.getString("buddy.review", null)?.let(BuddyChange::parse)
            ?.takeIf { System.currentTimeMillis() - it.created in 0 until BuddyChange.KEEP_MS && it.before == rules }
    fun propose(change: BuddyChange) { change.applying(rules); prefs.edit().putString("buddy.review", change.json()).apply() }
    fun confirm(change: BuddyChange) = save(change.applying(rules))
    fun dismiss() { prefs.edit().remove("buddy.review").apply() }
    /** A rule removed in Settings: the tap is the confirmation. */
    fun remove(index: Int) = save(BuddyChange.of(rules, index, null).applying(rules))

    /** Each GPT request's tokens (no text) for 90 days, for [usage]. */
    @Synchronized fun record(spent: GptUsage) {
        val kept = (requests() + spent).filter { spent.at - it.at < 90L * 86_400_000 }.takeLast(5_000)
        prefs.edit().putString("gpt.usage", kept.joinToString(",") { "${it.at}:${it.tokens}" }).apply()
    }
    private fun requests() = prefs.getString("gpt.usage", null)?.split(',').orEmpty().mapNotNull {
        val (at, tokens) = it.split(':').takeIf { parts -> parts.size == 2 } ?: return@mapNotNull null
        GptUsage(at.toLongOrNull() ?: return@mapNotNull null, tokens.toLongOrNull() ?: return@mapNotNull null)
    }
    /** Requests and tokens over the last [days] calendar days, today included. */
    fun usage(days: Long): Pair<Int, Long> {
        val from = LocalDate.now().minusDays(days - 1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
        val spent = requests().filter { it.at >= from }
        return spent.size to spent.sumOf { it.tokens }
    }

    /** The service a dictation starting now goes to, or null when it stays on this phone. */
    fun dictation(style: Style, vocabulary: List<String>): RemoteDictation? {
        val backend = backend
        if (backend == SpeechBackend.Local) return null
        val cloud = cloud
        val alone = backend == SpeechBackend.Gpt
        val asks = if (!alone && !cloud.fallsBackToGpt) null else {
            val instructions = prompt(Prompt.Buddy).takeIf { alone && buddy && style != Style.Verbatim }
            GptDictation(prompt(Prompt.Dictation), instructions, if (instructions == null) emptyList() else rules, vocabulary, style, fast)
        }
        // Verbatim asks the service for its words as heard.
        return RemoteDictation(backend, if (style == Style.Verbatim) cloud.copy(polish = false) else cloud, asks, !alone || liveWords)
    }

    companion object { const val FILE = "voicebuddy" }
}
