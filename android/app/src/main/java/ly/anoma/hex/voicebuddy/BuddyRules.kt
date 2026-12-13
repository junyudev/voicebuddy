package ly.anoma.hex.voicebuddy

import org.json.JSONArray
import org.json.JSONObject

/** A rule Buddy proposes to add ([index] past the end), replace or remove ([replacement] null). It changes nothing until
 * the person confirms it against the same rules. */
internal data class BuddyChange(val before: List<String>, val index: Int, val replacement: String?, val created: Long) {
    val previous get() = before.getOrNull(index)

    fun applying(rules: List<String>): List<String> {
        if (rules != before || index !in 0..rules.size || rules.size > LIMIT) throw Failure.Changed
        val updated = rules.toMutableList()
        if (replacement == null) {
            if (index !in rules.indices) throw Failure.NotUnderstood
            updated.removeAt(index)
            return updated
        }
        if (replacement.isBlank() || replacement.codePointCount(0, replacement.length) > MAX_LENGTH || replacement.any(Char::isISOControl))
            throw Failure.NotUnderstood
        if (replacement in rules) throw Failure.RuleSaved
        if (index < rules.size) updated[index] = replacement
        else if (rules.size < LIMIT) updated.add(replacement)
        else throw Failure.RulesFull
        return updated
    }

    fun json(): String = JSONObject().put("before", JSONArray(before)).put("index", index)
        .put("replacement", replacement ?: JSONObject.NULL).put("created", created).toString()

    companion object {
        const val LIMIT = 24
        const val MAX_LENGTH = 120
        /** An unanswered proposal goes after ten minutes. */
        const val KEEP_MS = 600_000L

        /** A change that applies to [before], or the failure that says why not. */
        fun of(before: List<String>, index: Int, replacement: String?, now: Long = System.currentTimeMillis()) =
            BuddyChange(before, index, replacement, now).also { it.applying(before) }

        fun parse(text: String): BuddyChange? = runCatching {
            val o = JSONObject(text)
            BuddyChange(o.getJSONArray("before").strings(), o.getInt("index"),
                if (o.isNull("replacement")) null else o.getString("replacement"), o.getLong("created"))
        }.getOrNull()
    }
}

internal fun JSONArray.strings() = List(length()) { getString(it) }

/** What GPT is told, as the Mac and iPhone tell it. The person can edit both. */
internal enum class Prompt(val key: String, val original: String) {
    Dictation("dictation", """
Write only the text the speaker meant to type, in the speaker's language. Keep names, mixed languages, numbers, details and technical terms. Preserve questions and requests as dictated. Never answer them. Add natural punctuation. For silence or unintelligible audio write nothing.
Polished: remove fillers and repeated words, keep the final correction and use paragraphs or numbered lists when appropriate.
Casual: short conversational sentences, no final period.
Notes: short lines, use a list for several items.
Verbatim: transcribe exactly, including spoken commands.
""".trim()),
    Buddy("buddy", """
Listen to the entire recording, including nonverbal sounds. Decide what the speaker wants to type. By default use dictate. Quoting a command, talking about VoiceBuddy or instructing a different assistant is dictation. In doubt dictate.
When addressed directly as Buddy, Hey Buddy or 巴迪, carry out the editing instruction wherever it comes in this recording, even at the very end. Return just the edited text as edit. A direct instruction overrides saved rules. For “Buddy, type literally” transcribe the rest without interpreting triggers.
A saved rule can trigger edit without Buddy. Apply only when its condition actually occurs. Remove the trigger unless asked to keep it. Distinguish the names of sounds from real sounds. Keep sound markers in their original positions. Never infer a clap from an example or fill in missing numbers.
Only when directly addressed AND explicitly asked to remember, change or forget a rule for future dictations, propose one add, replace or remove. Describe the trigger and transformation in one sentence in the speaker’s language, under 120 characters, without personal details or sample content. Replace an existing trigger. For ambiguous changes or external actions use clarify. Never claim a change has been saved. Never send messages or execute commands.
""".trim());
    companion object { const val MAX_BYTES = 65_536 }
}
